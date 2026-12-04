import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { BrandLogo } from './landing/LandingNavbar';

const SPLASH_HOLD_MS = 2600;
const SPLASH_FADE_MS = 400;

/**
 * 3-second pre-landing splash screen displaying the centered Ulavan Mart
 * animated GIF logo on a clean seamless backdrop before revealing LandingScreen.
 */
export default function LaunchSplash({ onFinish }) {
  const [exiting, setExiting] = useState(false);
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    let cancelled = false;
    let fadeAnim = null;

    const timer = setTimeout(() => {
      if (cancelled) return;
      setExiting(true);
      fadeAnim = Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: SPLASH_FADE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      });
      fadeAnim.start(({ finished }) => {
        if (finished && !cancelled) {
          onFinishRef.current?.();
        }
      });
    }, SPLASH_HOLD_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      fadeAnim?.stop();
    };
  }, [overlayOpacity]);

  return (
    <Animated.View
      pointerEvents={exiting ? 'none' : 'auto'}
      style={[styles.overlay, { opacity: overlayOpacity }]}
    >
      <View collapsable={false} style={styles.logoWrap}>
        <BrandLogo style={styles.logo} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FEFEFE',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    elevation: 999,
  },
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logo: {
    width: 296,
    height: 96,
  },
});