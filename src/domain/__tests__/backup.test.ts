import { crc32 } from '../backup/crc32';
import { classifyArchivePath, validateManifest } from '../backup/manifest';
import {
  bytesSource,
  extractEntry,
  readEntryText,
  readZipDirectory,
  textSource,
  writeZip,
  ZipFormatError,
} from '../backup/zip';

const LIMITS = { maxEntries: 10, maxEntryBytes: 10_000_000, maxTotalBytes: 20_000_000 };

async function build(entries: { name: string; bytes: Uint8Array }[]): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  await writeZip(
    entries.map((e) => ({ name: e.name, source: bytesSource(e.bytes) })),
    { write: (b) => parts.push(b.slice()) },
  );
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
});

describe('stored zip', () => {
  it('round-trips multi-chunk entries', async () => {
    const big = new Uint8Array(700_000).map((_, i) => (i * 31) % 251);
    const zip = await build([
      { name: 'manifest.json', bytes: new TextEncoder().encode('{"a":1}') },
      { name: 'rewards/abc/f.mp4', bytes: big },
    ]);
    const src = bytesSource(zip);
    const dir = readZipDirectory(src, LIMITS);
    expect(dir.map((d) => d.name)).toEqual(['manifest.json', 'rewards/abc/f.mp4']);
    expect(await readEntryText(src, dir[0]!)).toBe('{"a":1}');
    const out = new Uint8Array(big.length);
    let pos = 0;
    await extractEntry(src, dir[1]!, {
      write: (b) => {
        out.set(b, pos);
        pos += b.length;
      },
    });
    expect(pos).toBe(big.length);
    expect(Buffer.from(out).equals(Buffer.from(big))).toBe(true);
  });

  it('detects corruption via CRC', async () => {
    const zip = await build([{ name: 'counter.db', bytes: new Uint8Array(1000).fill(7) }]);
    zip[100] = 0;
    const src = bytesSource(zip);
    const dir = readZipDirectory(src, LIMITS);
    await expect(extractEntry(src, dir[0]!, { write: () => {} })).rejects.toThrow(ZipFormatError);
  });

  it('rejects non-zip data, too many entries and oversize totals', async () => {
    expect(() => readZipDirectory(textSource('hello world, not a zip file'), LIMITS)).toThrow(
      ZipFormatError,
    );
    const many = await build(
      Array.from({ length: 11 }, (_, i) => ({ name: `f${i}`, bytes: new Uint8Array(1) })),
    );
    expect(() => readZipDirectory(bytesSource(many), LIMITS)).toThrow(/too many/);
    const large = await build([{ name: 'counter.db', bytes: new Uint8Array(2000) }]);
    expect(() => readZipDirectory(bytesSource(large), { ...LIMITS, maxEntryBytes: 1000 })).toThrow(
      /too large/,
    );
  });
});

describe('archive paths', () => {
  it.each([
    ['manifest.json', 'manifest'],
    ['counter.db', 'database'],
    ['rewards/abc-123/0f1e-22.mp4', 'reward'],
    ['../counter.db', 'invalid'],
    ['/etc/passwd', 'invalid'],
    ['rewards/../../x.mp4', 'invalid'],
    ['rewards/abc/..mp4', 'invalid'],
    ['rewards\\abc\\x.mp4', 'invalid'],
    ['rewards/abc/sub/x.mp4', 'invalid'],
    ['other.txt', 'invalid'],
  ])('%s → %s', (name, kind) => {
    expect(classifyArchivePath(name).kind).toBe(kind);
  });
});

describe('manifest', () => {
  const good = {
    format: 'counter-backup',
    formatVersion: 1,
    createdAt: '2026-10-11T10:00:00.000Z',
    schemaVersion: 4,
    appVersion: '1.0.0',
    includesRewards: true,
    counts: { counters: 1, entries: 2, rewards: 0 },
  };
  it('accepts a valid manifest', () => {
    expect(validateManifest(good, 4).ok).toBe(true);
  });
  it('rejects unsupported future formats and schemas', () => {
    expect(validateManifest({ ...good, formatVersion: 2 }, 4)).toMatchObject({ ok: false });
    expect(validateManifest({ ...good, schemaVersion: 5 }, 4)).toMatchObject({ ok: false });
  });
  it('rejects malformed manifests', () => {
    expect(validateManifest(null, 4).ok).toBe(false);
    expect(validateManifest({ ...good, format: 'zip' }, 4).ok).toBe(false);
    expect(validateManifest({ ...good, counts: undefined }, 4).ok).toBe(false);
  });
});
