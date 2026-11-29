import Svg, { Circle, Line, Path } from 'react-native-svg';

import { color } from '../theme';

export type IconName =
  | 'chevronLeft'
  | 'chevronRight'
  | 'plus'
  | 'minus'
  | 'gear'
  | 'close'
  | 'grip'
  | 'check'
  | 'arrowUp'
  | 'arrowDown'
  | 'history'
  | 'chart'
  | 'bell'
  | 'gift'
  | 'play'
  | 'stop';

/** A small, consistent stroke icon set. Decorative: callers own the a11y label. */
export function Icon({
  name,
  size = 24,
  tint = color.accent,
  strokeWidth = 2.2,
}: {
  name: IconName;
  size?: number;
  tint?: string;
  strokeWidth?: number;
}) {
  const common = {
    stroke: tint,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      {name === 'chevronLeft' && <Path d="M15 4 L7 12 L15 20" {...common} strokeWidth={2.5} />}
      {name === 'chevronRight' && <Path d="M9 5 L16 12 L9 19" {...common} />}
      {name === 'plus' && <Path d="M12 5 V19 M5 12 H19" {...common} strokeWidth={2.5} />}
      {name === 'minus' && <Path d="M5 12 H19" {...common} strokeWidth={2.5} />}
      {name === 'close' && <Path d="M6 6 L18 18 M18 6 L6 18" {...common} />}
      {name === 'check' && <Path d="M5 12.5 L10 17 L19 7" {...common} strokeWidth={2.5} />}
      {name === 'arrowUp' && <Path d="M12 19 V5 M6 11 L12 5 L18 11" {...common} />}
      {name === 'arrowDown' && <Path d="M12 5 V19 M6 13 L12 19 L18 13" {...common} />}
      {name === 'grip' && (
        <>
          <Line x1={5} y1={8} x2={19} y2={8} {...common} />
          <Line x1={5} y1={12} x2={19} y2={12} {...common} />
          <Line x1={5} y1={16} x2={19} y2={16} {...common} />
        </>
      )}
      {name === 'gear' && (
        <>
          <Circle cx={12} cy={12} r={3.2} {...common} />
          <Path
            d="M12 2.8 V5.2 M12 18.8 V21.2 M2.8 12 H5.2 M18.8 12 H21.2 M5.5 5.5 L7.2 7.2 M16.8 16.8 L18.5 18.5 M5.5 18.5 L7.2 16.8 M16.8 7.2 L18.5 5.5"
            {...common}
          />
          <Circle cx={12} cy={12} r={6.6} {...common} />
        </>
      )}
      {name === 'history' && (
        <>
          <Path d="M4 6 H20 M4 12 H20 M4 18 H14" {...common} />
        </>
      )}
      {name === 'chart' && (
        <Path d="M5 19 V12 M10 19 V6 M15 19 V10 M20 19 V4" {...common} strokeWidth={2.6} />
      )}
      {name === 'bell' && (
        <Path
          d="M6 16 V11 A6 6 0 0 1 18 11 V16 L19.5 18 H4.5 Z M10 20.5 A2 2 0 0 0 14 20.5"
          {...common}
        />
      )}
      {name === 'play' && <Path d="M8 5.5 L19 12 L8 18.5 Z" {...common} fill={tint} />}
      {name === 'stop' && <Path d="M7 7 H17 V17 H7 Z" {...common} fill={tint} />}
      {name === 'gift' && (
        <>
          <Path d="M4 10 H20 V13 H4 Z M5.5 13 V20 H18.5 V13 M12 10 V20" {...common} />
          <Path
            d="M12 10 C10.5 6.5 6.5 5.5 6.8 8 C7 9.6 10 10 12 10 C14 10 17 9.6 17.2 8 C17.5 5.5 13.5 6.5 12 10 Z"
            {...common}
          />
        </>
      )}
    </Svg>
  );
}
