import ActivityKit
import Foundation

/**
 * A running timer Counter, as the Lock Screen and Dynamic Island show it (D-044).
 *
 * The same file is compiled into the app (modules/live-timer/ios) and the
 * widget extension (targets/live-timer); ActivityKit matches the two by this
 * type, so the copies must stay identical (a unit test checks).
 */
struct CounterTimerAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    /** When this session started; the clock counts up from here on its own. */
    var startedAt: Date
  }

  /** Opens this Counter when the activity is tapped. */
  var counterId: String
  var title: String
}
