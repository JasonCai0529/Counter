import ActivityKit
import SwiftUI
import WidgetKit

/**
 * A running timer, pinned to the Lock Screen and the Dynamic Island while it
 * runs (D-044). The clock is a system timer text: iOS keeps it ticking, so the
 * app never sends updates, and nothing here touches the network.
 */
@main
struct LiveTimerBundle: WidgetBundle {
  var body: some Widget {
    CounterTimerLiveActivity()
  }
}

private enum Palette {
  /** GROUND, INK and SUBTLE from the design system (docs/04). */
  static let ground = Color(red: 0xF4 / 255, green: 0xF6 / 255, blue: 0xF7 / 255)
  static let ink = Color(red: 0x1A / 255, green: 0x5B / 255, blue: 0x3C / 255)
  static let subtle = Color(red: 0x66 / 255, green: 0x71 / 255, blue: 0x6B / 255)
  /** INK lifted for the Dynamic Island's black. */
  static let glow = Color(red: 0x6F / 255, green: 0xD3 / 255, blue: 0x9C / 255)
}

/** Counts up from the session's start, for as long as it runs. */
private func clock(_ startedAt: Date) -> Text {
  Text(timerInterval: startedAt...Date.distantFuture, countsDown: false)
}

private func link(_ attributes: CounterTimerAttributes) -> URL? {
  var allowed = CharacterSet.urlPathAllowed
  allowed.remove(charactersIn: "/")
  let id = attributes.counterId.addingPercentEncoding(withAllowedCharacters: allowed) ?? ""
  return URL(string: "counter://counter/\(id)")
}

struct CounterTimerLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: CounterTimerAttributes.self) { context in
      LockScreenView(title: context.attributes.title, startedAt: context.state.startedAt)
        .activityBackgroundTint(Palette.ground)
        .activitySystemActionForegroundColor(Palette.ink)
        .widgetURL(link(context.attributes))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image(systemName: "stopwatch")
            .font(.system(size: 22, weight: .semibold))
            .foregroundStyle(Palette.glow)
            .padding(.leading, 6)
            .padding(.top, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          clock(context.state.startedAt)
            .font(.system(size: 30, weight: .bold, design: .rounded))
            .monospacedDigit()
            .foregroundStyle(Palette.glow)
            .multilineTextAlignment(.trailing)
            .frame(maxWidth: 150, alignment: .trailing)
            .padding(.trailing, 6)
        }
        DynamicIslandExpandedRegion(.bottom) {
          HStack {
            Text(context.attributes.title)
              .font(.system(size: 16, weight: .semibold))
              .foregroundStyle(.white)
              .lineLimit(1)
            Spacer(minLength: 8)
            (Text("Since ") + Text(context.state.startedAt, style: .time))
              .font(.system(size: 14, weight: .medium))
              .foregroundStyle(.white.opacity(0.6))
          }
          .padding(.horizontal, 6)
        }
      } compactLeading: {
        Image(systemName: "stopwatch")
          .font(.system(size: 14, weight: .semibold))
          .foregroundStyle(Palette.glow)
      } compactTrailing: {
        clock(context.state.startedAt)
          .font(.system(size: 14, weight: .semibold, design: .rounded))
          .monospacedDigit()
          .foregroundStyle(Palette.glow)
          .multilineTextAlignment(.trailing)
          .frame(maxWidth: 56)
      } minimal: {
        Image(systemName: "stopwatch")
          .font(.system(size: 13, weight: .semibold))
          .foregroundStyle(Palette.glow)
      }
      .widgetURL(link(context.attributes))
      .keylineTint(Palette.glow)
    }
  }
}

private struct LockScreenView: View {
  let title: String
  let startedAt: Date

  var body: some View {
    HStack(spacing: 14) {
      ZStack {
        Circle().fill(Palette.ink.opacity(0.12))
        Image(systemName: "stopwatch")
          .font(.system(size: 20, weight: .semibold))
          .foregroundStyle(Palette.ink)
      }
      .frame(width: 44, height: 44)

      VStack(alignment: .leading, spacing: 2) {
        Text(title)
          .font(.system(size: 17, weight: .semibold))
          .foregroundStyle(.black)
          .lineLimit(1)
        (Text("Since ") + Text(startedAt, style: .time))
          .font(.system(size: 14, weight: .medium))
          .foregroundStyle(Palette.subtle)
      }

      Spacer(minLength: 8)

      clock(startedAt)
        .font(.system(size: 34, weight: .bold, design: .rounded))
        .monospacedDigit()
        .foregroundStyle(Palette.ink)
        .multilineTextAlignment(.trailing)
        .frame(maxWidth: 150, alignment: .trailing)
    }
    .padding(.horizontal, 18)
    .padding(.vertical, 16)
    .accessibilityElement(children: .combine)
  }
}
