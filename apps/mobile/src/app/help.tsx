/** S20 — « J'ai besoin d'aide » : ligne d'écoute du pays, urgence, annuaire. Hors ligne (numéros embarqués). */
import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { helpFor } from '@irtiqa/content';
import { Button, Hero, Icon, Row, Screen, T, TopBar, radius, shadow, space } from '../ui';
import { useApp } from '../state/store';
import { useTheme } from '../lib/theme';

export default function Help() {
  const { t } = useTranslation();
  const th = useTheme();
  const country = useApp((s) => s.profile?.country ?? null);
  const h = helpFor(country);
  const call = (n: string) => void Linking.openURL(`tel:${n.replace(/\s/g, '')}`);
  const header = (
    <Hero photo="mistyPines" height={230} top={<TopBar onPhoto />} label={t('help.title')}>
      <Icon name="heart" size={26} color="#FFFFFF" />
      <T v="display" onPhoto>{t('help.title')}</T>
    </Hero>
  );
  return (
    <Screen testID="screen-s20" header={header} gap={space.xl}>
      <T style={{ fontSize: 17 * th.scale, lineHeight: 26 * th.scale }}>{t('help.body')}</T>
      {h.helpline ? (
        <View testID="helpline" style={{ backgroundColor: th.c.surface, borderRadius: radius.xl, padding: space.xl, gap: space.m, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, ...shadow(2, th.dark) }}>
          <Row gap={space.m}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: th.c.chip, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="phone" size={22} color={th.c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="h2">{h.helpline.label?.[th.locale] ?? h.helpline.name}</T>
              <T v="small">{h.helpline.hours[th.locale]}</T>
            </View>
          </Row>
          <Button testID="call-helpline" icon="phone" title={t('help.call', { number: h.helpline.number })} onPress={() => call(h.helpline!.number)} />
        </View>
      ) : null}
      <Button kind="danger" icon="phone" testID="call-emergency" title={t('help.emergency', { number: h.emergency })} onPress={() => call(h.emergency)} />
      <Button kind="secondary" icon="globe" testID="help-directory" title={t('help.directory')} onPress={() => void Linking.openURL(h.directory)} />
    </Screen>
  );
}
