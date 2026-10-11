import { Alert } from 'react-native';

/**
 * ConfirmationSheet: native iOS alert for deliberate decisions. Destructive
 * confirmations put the destructive button second so the safe choice is the
 * natural tap target.
 */
export function confirm(options: {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  cancelLabel?: string;
}): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      options.title,
      options.message,
      [
        { text: options.cancelLabel ?? 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        {
          text: options.confirmLabel,
          style: options.destructive ? 'destructive' : 'default',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function notify(title: string, message?: string): void {
  Alert.alert(title, message);
}
