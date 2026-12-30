import DateTimePicker from '@react-native-community/datetimepicker';
import { View } from 'react-native';
import { Text } from './Text';

import { type CalendarDate, localDateOf, parseYMD } from '../../domain/period/calendarDate';
import { createStyles, space, useTheme } from '../theme';

/** Local noon: a day picked here can never slip across midnight. */
const noonOf = (date: CalendarDate) => {
  const { y, m, d } = parseYMD(date);
  return new Date(y, m - 1, d, 12);
};

/**
 * A label and the native compact date button: tapping it opens the iOS
 * calendar, bounded to the days that make sense for the caller.
 */
export function DayField({
  label,
  value,
  min,
  max,
  onChange,
  testID,
}: {
  label: string;
  value: CalendarDate;
  min: CalendarDate;
  max: CalendarDate;
  onChange: (day: CalendarDate) => void;
  testID?: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <DateTimePicker
        testID={testID}
        value={noonOf(value)}
        mode="date"
        display="compact"
        minimumDate={noonOf(min)}
        maximumDate={noonOf(max)}
        accentColor={color.accent}
        onValueChange={(_, d) => onChange(localDateOf(d.getTime()))}
      />
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    minHeight: 44,
  },
  label: { ...type.caption, color: color.textPrimary, fontSize: 15 },
}));
