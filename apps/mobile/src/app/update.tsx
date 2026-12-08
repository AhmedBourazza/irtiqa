/** S31 — mise à jour obligatoire (config distante `min_app_version`). */
import React from 'react';
import { Linking, Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Icon, Screen, T, space } from '../ui';
import { useTheme } from '../lib/theme';

export default function Update() {
  const { t } = useTranslation();
  const th = useTheme();
  const store = Platform.OS === 'ios' ? 'https://apps.apple.com' : 'https://play.google.com/store/apps/details?id=app.irtiqa';
  return (
    <Screen testID="screen-s31" gap={space.xl}>
      <View style={{ alignItems: 'center', gap: space.l, paddingTop: space.x5 }}>
        <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: th.c.chip, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="download" size={36} color={th.c.primary} />
        </View>
        <T v="title" center>{t('update.title')}</T>
        <T v="muted" center>{t('update.body')}</T>
      </View>
      <Button icon="download" title={t('common.open')} onPress={() => void Linking.openURL(store)} />
    </Screen>
  );
}
