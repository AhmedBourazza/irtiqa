/** Logo Irtiqa : trois « i » qui montent comme une barre de niveau ; le dernier point est un croissant (source : assets/brand/logo.svg). */
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Mask, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../lib/theme';

export function LogoMark({ size = 56, plain = false }: { size?: number; plain?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel="Irtiqa">
      <Defs>
        <LinearGradient id="irtiqa-bg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#2BE39A" />
          <Stop offset="0.55" stopColor="#12A06E" />
          <Stop offset="1" stopColor="#0B5C42" />
        </LinearGradient>
        <Mask id="irtiqa-crescent">
          <Rect width="1024" height="1024" fill="#fff" />
          <Circle cx="712" cy="182" r="58" fill="#000" />
        </Mask>
      </Defs>
      {plain ? null : <Rect width="1024" height="1024" rx="232" fill="url(#irtiqa-bg)" />}
      <Rect x="262" y="560" width="128" height="230" rx="64" fill="#FFFFFF" />
      <Circle cx="326" cy="448" r="62" fill="#FFFFFF" />
      <Rect x="448" y="430" width="128" height="360" rx="64" fill="#FFFFFF" />
      <Circle cx="512" cy="318" r="62" fill="#FFFFFF" />
      <Rect x="634" y="300" width="128" height="490" rx="64" fill="#FFFFFF" />
      <Circle cx="698" cy="200" r="68" fill="#FFD166" mask="url(#irtiqa-crescent)" />
    </Svg>
  );
}

/** Marque complète : pictogramme + « irtiqa » en minuscules. */
export function Wordmark({ size = 40, onPhoto = false }: { size?: number; onPhoto?: boolean }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'center', gap: size * 0.28 }}>
      <LogoMark size={size} />
      <Text style={{ fontFamily: th.font.heavy, fontSize: size * 0.72, letterSpacing: -0.5, color: onPhoto ? '#FFFFFF' : th.c.text }}>irtiqa</Text>
    </View>
  );
}
