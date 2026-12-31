import { StatTile } from '../../shared/components';
import { formatValue } from '../../shared/formatting/numbers';
import { useCountUp } from '../../shared/hooks/useCountUp';

/**
 * A tile for what is happening now: its number is coloured and counts up
 * when it appears. Only the current figures use it, so colour means "this
 * is still moving"; with nothing recorded yet it stays plain.
 */
export function LiveStatTile({
  label,
  value,
  format = formatValue,
  tint,
  unit,
  caption,
}: {
  label: string;
  value: number;
  format?: (n: number) => string;
  tint: string;
  unit?: string;
  caption?: string;
}) {
  const shown = useCountUp(value);
  return (
    <StatTile
      label={label}
      value={format(shown)}
      spokenValue={format(value)}
      tint={value > 0 ? tint : undefined}
      unit={unit}
      caption={caption}
    />
  );
}
