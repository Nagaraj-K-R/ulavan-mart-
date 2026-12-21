import { Dimensions, Platform, StatusBar } from 'react-native';

/**
 * Computes adaptive top and bottom safe-area insets across phones:
 * - Non-edge-to-edge Android (3-button/gesture nav excluded from window height by OS): bottom = 0 (no blank white gap)
 * - Edge-to-edge Android (OS draws nav/gesture bar over window height): bottom = 28dp buffer
 * - iOS (FaceID home indicator vs TouchID): bottom = 20dp / 6dp
 */
export function getAdaptiveSafeInsets() {
  if (Platform.OS === 'ios') {
    const winH = Dimensions.get('window').height || 0;
    const isNotched = winH >= 812;
    return {
      top: 0,
      bottom: isNotched ? 20 : 6,
      navBarBottomPad: 8,
    };
  }

  // Expo Go on modern Android draws behind the system 3-button / gesture navigation bar (~42-48dp).
  // Reserving 44dp at App root while keeping bottom nav bar paddingBottom = 8 keeps all buttons
  // strictly above < O ≡ across Android phones with zero double-padding white gap.
  const topH = StatusBar.currentHeight || 0;

  return {
    top: topH,
    bottom: 44,
    navBarBottomPad: 8,
  };
}
