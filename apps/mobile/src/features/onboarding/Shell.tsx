/** Mise en page commune de l'onboarding : photo d'ambiance, indicateur d'étapes, titre, contenu, actions en bas. */
import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Hero, Row, Screen, T, Wordmark, radius, space, type PhotoKey } from '../../ui';
import { useTheme } from '../../lib/theme';

export function OnboardingShell({ testID, step, photo, title, subtitle, children, footer, height = 230, logo }: {
  logo?: boolean;
  testID: string; step?: 1 | 2 | 3; photo: PhotoKey; title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; height?: number;
}) {
  const { t } = useTranslation();
  const th = useTheme();
  const header = (
    <Hero photo={photo} height={height} top={logo ? <Wordmark size={40} onPhoto /> : undefined}>
      {step ? (
        <View style={{ gap: space.s }}>
          <Row gap={6}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: i <= step ? '#FFFFFF' : 'rgba(255,255,255,0.3)' }} />
            ))}
          </Row>
          <T v="small" onPhoto>{t('onboarding.progress', { current: step, total: 3 })}</T>
        </View>
      ) : null}
      <T v="display" onPhoto style={{ fontSize: 32 * th.scale, lineHeight: 38 * th.scale }}>{title}</T>
      {subtitle ? <T onPhoto v="muted">{subtitle}</T> : null}
    </Hero>
  );
  return (
    <Screen testID={testID} header={header} gap={space.xl}>
      {children}
      {footer ? <View style={{ gap: space.m, marginTop: space.s }}>{footer}</View> : null}
    </Screen>
  );
}
