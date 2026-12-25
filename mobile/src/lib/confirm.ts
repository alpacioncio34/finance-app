import { Alert, Platform } from 'react-native';

/** Cross-platform "are you sure?" (Alert.alert buttons don't work on web). `action` labels the confirm button, shown in red on the iPhone unless `harmless`. */
export function confirm(title: string, message: string, action = 'Delete', harmless = false): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: harmless ? 'No' : 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: action, style: harmless ? 'default' : 'destructive', onPress: () => resolve(true) },
      ],
      // Android also closes the box when the user taps outside it: that means no
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}
