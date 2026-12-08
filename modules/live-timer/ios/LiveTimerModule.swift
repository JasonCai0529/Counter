import ActivityKit
import ExpoModulesCore

/** One running timer, as the database has it. */
struct RunningTimer: Record {
  @Field var counterId: String = ""
  @Field var title: String = ""
  /** Milliseconds since the epoch. */
  @Field var startedAt: Double = 0
}

struct LiveTimerSyncFailed: Error, CustomStringConvertible {
  let messages: [String]
  var description: String { "Live Activity: \(messages.joined(separator: "; "))" }
}

/**
 * Keeps the Live Activities (D-044) equal to the running timers it is given:
 * ends any whose timer stopped, starts any that are missing, and moves a
 * session's start when it changed (Undo of a Stop resumes the session).
 * Local only: `pushType: nil`, so no push token is ever requested.
 */
public class LiveTimerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CounterLiveTimer")

    /** False when the user turned Live Activities off for Counter in Settings. */
    Function("isEnabled") { () -> Bool in
      ActivityAuthorizationInfo().areActivitiesEnabled
    }

    /** Resolves with how many activities are showing afterwards. */
    AsyncFunction("sync") { (timers: [RunningTimer]) async throws -> Int in
      try await LiveTimerModule.sync(timers)
    }
  }

  private static func sync(_ timers: [RunningTimer]) async throws -> Int {
    var wanted: [String: RunningTimer] = [:]
    for t in timers where wanted[t.counterId] == nil { wanted[t.counterId] = t }

    var showing = Set<String>()
    for activity in Activity<CounterTimerAttributes>.activities {
      let id = activity.attributes.counterId
      let live = activity.activityState == .active || activity.activityState == .stale
      guard live, let want = wanted[id], !showing.contains(id), activity.attributes.title == want.title
      else {
        await activity.end(nil, dismissalPolicy: .immediate)
        continue
      }
      showing.insert(id)
      let startedAt = Date(timeIntervalSince1970: want.startedAt / 1000)
      if activity.content.state.startedAt != startedAt {
        await activity.update(ActivityContent(state: .init(startedAt: startedAt), staleDate: nil))
      }
    }

    // Turned off in Settings: nothing new may start, and that is not an error.
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return showing.count }

    var failures: [String] = []
    for t in timers where !showing.contains(t.counterId) {
      let startedAt = Date(timeIntervalSince1970: t.startedAt / 1000)
      do {
        _ = try Activity.request(
          attributes: CounterTimerAttributes(counterId: t.counterId, title: t.title),
          content: ActivityContent(state: .init(startedAt: startedAt), staleDate: nil),
          pushType: nil
        )
        showing.insert(t.counterId)
      } catch {
        failures.append(String(describing: error))
      }
    }
    if !failures.isEmpty { throw LiveTimerSyncFailed(messages: failures) }
    return showing.count
  }
}
