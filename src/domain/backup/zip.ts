import { crc32Final, crc32Init, crc32Update } from './crc32';

/**
 * Minimal ZIP container, STORED entries only (no compression).
 *
 * Why hand-rolled: a .counterbackup needs to hold an SQLite snapshot and
 * reward clips that are already compressed media. Storing keeps every size
 * explicit (no decompression bombs), lets both directions stream in fixed
 * chunks so media is never held in JS memory whole, and avoids adding a native
 * archive dependency with its own privacy/permission surface. The output is a
 * standard ZIP that any unzip tool can open.
 *
 * No ZIP64: archives and entries are limited to 4 GiB, far above V1 limits.
 */

export const CHUNK_SIZE = 256 * 1024;

export interface ByteSink {
  write(bytes: Uint8Array): void;
}

export interface ByteSource {
  readonly size: number;
  read(offset: number, length: number): Uint8Array;
}

export type ZipInput = { name: string; source: ByteSource };

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;
const UTF8_FLAG = 0x0800;
const MAX_U32 = 0xffffffff;

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

class Writer {
  private buf: Uint8Array;
  private view: DataView;
  private pos = 0;
  constructor(size: number) {
    this.buf = new Uint8Array(size);
    this.view = new DataView(this.buf.buffer);
  }
  u16(v: number) {
    this.view.setUint16(this.pos, v, true);
    this.pos += 2;
  }
  u32(v: number) {
    this.view.setUint32(this.pos, v >>> 0, true);
    this.pos += 4;
  }
  bytes(b: Uint8Array) {
    this.buf.set(b, this.pos);
    this.pos += b.length;
  }
  done(): Uint8Array {
    return this.buf;
  }
}

/** DOS date/time for a fixed epoch; timestamps are not meaningful here. */
const DOS_TIME = 0;
const DOS_DATE = ((2020 - 1980) << 9) | (1 << 5) | 1;

/** Lets the UI breathe between chunks; a no-op by default (tests, Node). */
export type Yield = () => Promise<void>;
const noYield: Yield = async () => undefined;

async function crcOf(source: ByteSource, pause: Yield): Promise<number> {
  let crc = crc32Init();
  for (let off = 0; off < source.size; off += CHUNK_SIZE) {
    crc = crc32Update(crc, source.read(off, Math.min(CHUNK_SIZE, source.size - off)));
    await pause();
  }
  return crc32Final(crc);
}

export async function writeZip(
  entries: readonly ZipInput[],
  sink: ByteSink,
  pause: Yield = noYield,
): Promise<number> {
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const size = entry.source.size;
    if (size >= MAX_U32) throw new Error('Entry too large for archive');
    const crc = await crcOf(entry.source, pause);

    const local = new Writer(30 + name.length);
    local.u32(SIG_LOCAL);
    local.u16(20); // version needed
    local.u16(UTF8_FLAG);
    local.u16(0); // stored
    local.u16(DOS_TIME);
    local.u16(DOS_DATE);
    local.u32(crc);
    local.u32(size);
    local.u32(size);
    local.u16(name.length);
    local.u16(0);
    local.bytes(name);
    sink.write(local.done());

    for (let off = 0; off < size; off += CHUNK_SIZE) {
      sink.write(entry.source.read(off, Math.min(CHUNK_SIZE, size - off)));
      await pause();
    }

    const cd = new Writer(46 + name.length);
    cd.u32(SIG_CENTRAL);
    cd.u16(20); // version made by
    cd.u16(20);
    cd.u16(UTF8_FLAG);
    cd.u16(0);
    cd.u16(DOS_TIME);
    cd.u16(DOS_DATE);
    cd.u32(crc);
    cd.u32(size);
    cd.u32(size);
    cd.u16(name.length);
    cd.u16(0);
    cd.u16(0);
    cd.u16(0);
    cd.u16(0);
    cd.u32(0);
    cd.u32(offset);
    cd.bytes(name);
    central.push(cd.done());

    offset += 30 + name.length + size;
    if (offset >= MAX_U32) throw new Error('Archive too large');
  }
  const cdStart = offset;
  let cdSize = 0;
  for (const c of central) {
    sink.write(c);
    cdSize += c.length;
  }
  const end = new Writer(22);
  end.u32(SIG_END);
  end.u16(0);
  end.u16(0);
  end.u16(central.length);
  end.u16(central.length);
  end.u32(cdSize);
  end.u32(cdStart);
  end.u16(0);
  sink.write(end.done());
  return cdStart + cdSize + 22;
}

export type ZipEntryInfo = {
  name: string;
  size: number;
  crc: number;
  /** Offset of the entry's data (after its local header). */
  dataOffset: number;
};

export class ZipFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ZipFormatError';
  }
}

export type ZipLimits = { maxEntries: number; maxTotalBytes: number; maxEntryBytes: number };

/**
 * Reads the central directory and validates every entry before anything is
 * extracted. Treats the archive as untrusted input.
 */
export function readZipDirectory(source: ByteSource, limits: ZipLimits): ZipEntryInfo[] {
  const size = source.size;
  if (size < 22) throw new ZipFormatError('File is too small to be a backup.');
  const tailLen = Math.min(size, 22 + 0xffff);
  const tail = source.read(size - tailLen, tailLen);
  const tailView = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  let endPos = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tailView.getUint32(i, true) === SIG_END) {
      endPos = i;
      break;
    }
  }
  if (endPos < 0) throw new ZipFormatError('Not a Counter backup (no archive directory).');
  const count = tailView.getUint16(endPos + 10, true);
  const cdSize = tailView.getUint32(endPos + 12, true);
  const cdOffset = tailView.getUint32(endPos + 16, true);
  if (tailView.getUint16(endPos + 4, true) !== 0 || tailView.getUint16(endPos + 6, true) !== 0) {
    throw new ZipFormatError('Multi-part archives are not supported.');
  }
  if (count > limits.maxEntries) throw new ZipFormatError('Backup contains too many files.');
  if (cdOffset + cdSize > size) throw new ZipFormatError('Backup directory is damaged.');

  const cd = source.read(cdOffset, cdSize);
  const view = new DataView(cd.buffer, cd.byteOffset, cd.byteLength);
  const out: ZipEntryInfo[] = [];
  const seen = new Set<string>();
  let pos = 0;
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > cd.length || view.getUint32(pos, true) !== SIG_CENTRAL) {
      throw new ZipFormatError('Backup directory is damaged.');
    }
    const flags = view.getUint16(pos + 8, true);
    const method = view.getUint16(pos + 10, true);
    const crc = view.getUint32(pos + 16, true);
    const compressed = view.getUint32(pos + 20, true);
    const uncompressed = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    if (pos + 46 + nameLen > cd.length) throw new ZipFormatError('Backup directory is damaged.');
    let name: string;
    try {
      name = decoder.decode(cd.subarray(pos + 46, pos + 46 + nameLen));
    } catch {
      throw new ZipFormatError('Backup contains an unreadable file name.');
    }
    if (flags & 0x0001) throw new ZipFormatError('Encrypted backups are not supported.');
    if (method !== 0 || compressed !== uncompressed) {
      throw new ZipFormatError('Backup uses an unsupported format.');
    }
    if (compressed === MAX_U32) throw new ZipFormatError('Backup uses an unsupported format.');
    if (uncompressed > limits.maxEntryBytes)
      throw new ZipFormatError('A file in the backup is too large.');
    total += uncompressed;
    if (total > limits.maxTotalBytes) throw new ZipFormatError('Backup is larger than allowed.');
    if (seen.has(name)) throw new ZipFormatError('Backup contains duplicate files.');
    seen.add(name);

    // Local header lengths can differ from the central copy; read them.
    if (localOffset + 30 > size) throw new ZipFormatError('Backup is damaged.');
    const lh = source.read(localOffset, 30);
    const lv = new DataView(lh.buffer, lh.byteOffset, lh.byteLength);
    if (lv.getUint32(0, true) !== SIG_LOCAL) throw new ZipFormatError('Backup is damaged.');
    const dataOffset = localOffset + 30 + lv.getUint16(26, true) + lv.getUint16(28, true);
    if (dataOffset + uncompressed > cdOffset) throw new ZipFormatError('Backup is damaged.');

    out.push({ name, size: uncompressed, crc, dataOffset });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

/** Streams one entry to `sink` in chunks, verifying its CRC at the end. */
export async function extractEntry(
  source: ByteSource,
  entry: ZipEntryInfo,
  sink: ByteSink,
  pause: Yield = noYield,
): Promise<void> {
  let crc = crc32Init();
  for (let off = 0; off < entry.size; off += CHUNK_SIZE) {
    const chunk = source.read(entry.dataOffset + off, Math.min(CHUNK_SIZE, entry.size - off));
    crc = crc32Update(crc, chunk);
    sink.write(chunk);
    await pause();
  }
  if (crc32Final(crc) !== entry.crc)
    throw new ZipFormatError(`Backup file ${entry.name} is corrupt.`);
}

export async function readEntryText(source: ByteSource, entry: ZipEntryInfo): Promise<string> {
  const parts: Uint8Array[] = [];
  await extractEntry(source, entry, { write: (b) => parts.push(b.slice()) });
  const all = new Uint8Array(entry.size);
  let pos = 0;
  for (const p of parts) {
    all.set(p, pos);
    pos += p.length;
  }
  return decoder.decode(all);
}

export function bytesSource(bytes: Uint8Array): ByteSource {
  return {
    size: bytes.length,
    read: (offset, length) => bytes.subarray(offset, offset + length),
  };
}

export function textSource(text: string): ByteSource {
  return bytesSource(encoder.encode(text));
}
