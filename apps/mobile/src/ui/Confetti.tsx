/** Confettis légers (aucune dépendance) : ~40 pièces qui tombent en tournant, puis disparaissent. */
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { nativeDriver } from './tokens';

const COLORS = ['#34D399', '#FFBE2E', '#8B6CFF', '#FF7A59', '#4CC9F0', '#FF5DA2'];

export function Confetti({ count = 40, duration = 2600, testID }: { count?: number; duration?: number; testID?: string }) {
  const { width, height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 120,
        delay: Math.random() * 0.25,
        size: 6 + Math.random() * 7,
        color: COLORS[i % COLORS.length]!,
        spin: (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 3),
        round: Math.random() > 0.6,
      })),
    [count, width],
  );
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }).start();
  }, [t, duration]);
  return (
    <View testID={testID} pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {pieces.map((p, i) => {
        const prog = t.interpolate({ inputRange: [0, p.delay, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              top: -20,
              left: p.x,
              width: p.size,
              height: p.round ? p.size : p.size * 1.8,
              borderRadius: p.round ? p.size : 2,
              backgroundColor: p.color,
              opacity: prog.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: prog.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.9] }) },
                { translateX: prog.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
                { rotate: prog.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin * 180}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
