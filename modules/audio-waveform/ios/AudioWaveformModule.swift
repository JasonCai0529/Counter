import AVFoundation
import ExpoModulesCore

struct WaveformFailed: Error, CustomStringConvertible {
  let description: String
}

/**
 * Decodes a sound into its loudness over time, for the reward trim screen
 * (D-057). The file is read at a low sample rate in mono, which is plenty
 * for drawing and keeps a ten-minute sound to a moment's work.
 */
public class AudioWaveformModule: Module {
  /** Samples per second to read at: enough detail for bars a quarter second apart. */
  private static let sampleRate = 8_000
  private static let maxCount = 10_000

  public func definition() -> ModuleDefinition {
    Name("CounterAudioWaveform")

    AsyncFunction("peaks") { (uri: URL, count: Int) async throws -> [Double] in
      try await AudioWaveformModule.peaks(url: uri, count: max(1, min(count, AudioWaveformModule.maxCount)))
    }
  }

  private static func peaks(url: URL, count: Int) async throws -> [Double] {
    let asset = AVURLAsset(url: url)
    guard let track = try await asset.loadTracks(withMediaType: .audio).first else {
      throw WaveformFailed(description: "no audio track")
    }
    let seconds = CMTimeGetSeconds(try await asset.load(.duration))
    guard seconds.isFinite, seconds > 0 else { throw WaveformFailed(description: "no duration") }

    let reader = try AVAssetReader(asset: asset)
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
      AVFormatIDKey: kAudioFormatLinearPCM,
      AVLinearPCMBitDepthKey: 16,
      AVLinearPCMIsFloatKey: false,
      AVLinearPCMIsBigEndianKey: false,
      AVLinearPCMIsNonInterleaved: false,
      AVNumberOfChannelsKey: 1,
      AVSampleRateKey: sampleRate,
    ])
    output.alwaysCopiesSampleData = false
    reader.add(output)
    guard reader.startReading() else {
      throw reader.error ?? WaveformFailed(description: "could not start reading")
    }

    // Root-mean-square loudness of each slice.
    let perSlice = max(1.0, seconds * Double(sampleRate) / Double(count))
    var slices: [Double] = []
    slices.reserveCapacity(count + 1)
    var sum = 0.0
    var n = 0.0
    while let buffer = output.copyNextSampleBuffer() {
      defer { CMSampleBufferInvalidate(buffer) }
      guard let block = CMSampleBufferGetDataBuffer(buffer) else { continue }
      let length = CMBlockBufferGetDataLength(block)
      var samples = [Int16](repeating: 0, count: length / 2)
      let status = samples.withUnsafeMutableBytes { raw in
        CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: length, destination: raw.baseAddress!)
      }
      guard status == kCMBlockBufferNoErr else { continue }
      for s in samples {
        let v = Double(s) / 32_768.0
        sum += v * v
        n += 1
        if n >= perSlice {
          slices.append((sum / n).squareRoot())
          sum = 0
          n = 0
        }
      }
    }
    if reader.status == .failed {
      throw reader.error ?? WaveformFailed(description: "reading failed")
    }
    if n > 0 { slices.append((sum / n).squareRoot()) }
    guard !slices.isEmpty else { throw WaveformFailed(description: "no samples") }

    // Exactly `count` slices, the loudest at 1.
    let fitted = (0..<count).map { i in slices[min(slices.count - 1, i * slices.count / count)] }
    let loudest = fitted.max() ?? 0
    return loudest > 0 ? fitted.map { $0 / loudest } : fitted
  }
}
