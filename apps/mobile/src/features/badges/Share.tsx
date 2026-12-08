/**
 * Partage d'une réussite : image format story (9:16) générée sur le téléphone, puis feuille de partage du système.
 * L'image ne mentionne JAMAIS le type ni le nom d'un défi : seulement un emoji, un titre et une phrase neutres.
 */
import React from 'react';
import { Platform, Share, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { LogoMark, T, Wordmark, space } from '../../ui';

export interface StoryContent {
  emoji: string;
  title: string;
  line: string;
}

/** Carte 270 × 480 (rendue en 1080 × 1920 à la capture). */
export type ViewRef = React.RefObject<React.ComponentRef<typeof View> | null>;

export function StoryCard({ emoji, title, line, testID, cardRef }: StoryContent & { testID?: string; cardRef: ViewRef }) {
  return (
    <View ref={cardRef} collapsable={false} testID={testID} style={{ width: 270, height: 480, borderRadius: 24, overflow: 'hidden' }}>
      <LinearGradient colors={['#12A06E', '#0B5C42', '#1B1446']} locations={[0, 0.55, 1]} style={{ flex: 1, padding: space.xxl, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, direction: 'ltr' }}>
          <LogoMark size={30} plain />
          <Wordmark size={20} onPhoto />
        </View>
        <View style={{ alignItems: 'center', gap: space.m }}>
          <T style={{ fontSize: 84, lineHeight: 100 }}>{emoji}</T>
          <T v="h1" onPhoto center style={{ color: '#FFFFFF' }}>{title}</T>
          <T onPhoto center style={{ color: '#F2FBF6' }}>{line}</T>
        </View>
        <T v="small" onPhoto center style={{ color: '#FFD166' }}>#Irtiqa</T>
      </LinearGradient>
    </View>
  );
}

/** Capture la carte et ouvre le partage ; sur le web (ou en cas d'échec), partage le texte seul. */
export async function shareStory(ref: ViewRef, text: string): Promise<'image' | 'text' | 'none'> {
  if (Platform.OS !== 'web' && ref.current) {
    try {
      const uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080, height: 1920 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: text, UTI: 'public.png' });
        return 'image';
      }
    } catch {
      // repli texte ci-dessous
    }
  }
  try {
    await Share.share({ message: text });
    return 'text';
  } catch {
    return 'none';
  }
}
