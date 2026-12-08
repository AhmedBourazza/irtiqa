/** « Questions qu'on ose pas poser » : FAQ embarquée (contenu validé, jamais généré par l'IA), hors ligne. */
import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FAQ } from '@irtiqa/content';
import { Badge, Hero, Icon, LinkRow, ListGroup, PressScale, Row, Screen, T, TopBar, radius, space } from '../ui';
import { useTheme } from '../lib/theme';

export default function Faq() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const header = (
    <Hero photo="interior" height={220} top={<TopBar onPhoto />}>
      <T v="display" onPhoto>{t('faq.title')}</T>
      <T onPhoto>{t('faq.subtitle')}</T>
    </Hero>
  );
  return (
    <Screen testID="screen-faq" header={header} gap={space.m}>
      <Badge icon="info" label={t('common.toValidate')} />
      {FAQ.map((f) => {
        const isOpen = open === f.id;
        return (
          <View key={f.id} style={{ backgroundColor: isOpen ? th.c.tintDhikr : th.c.surface, borderRadius: radius.l, overflow: 'hidden' }}>
            <PressScale testID={`faq-${f.id}`} onPress={() => setOpen(isOpen ? null : f.id)} label={`${f.q[th.locale]} · ${isOpen ? t('faq.closeAnswer') : t('faq.open')}`} style={{ padding: space.l }}>
              <Row gap={space.m}>
                <T v="h2" style={{ flex: 1 }}>{f.q[th.locale]}</T>
                <View style={{ transform: [{ rotate: isOpen ? '90deg' : '0deg' }] }}>
                  <Icon name="chevron" size={18} color={th.c.textMuted} flipRtl />
                </View>
              </Row>
            </PressScale>
            {isOpen ? (
              <View testID={`faq-${f.id}-answer`} style={{ paddingHorizontal: space.l, paddingBottom: space.l, gap: space.s }}>
                <T style={{ lineHeight: 24 * th.scale }}>{f.a[th.locale]}</T>
                {f.sources ? <T v="small" color={th.c.textMuted}>{t('faq.sources', { list: f.sources })}</T> : null}
              </View>
            ) : null}
          </View>
        );
      })}
      <View style={{ marginTop: space.l }}>
        <ListGroup>
          <LinkRow icon="chat" label={t('faq.ask')} onPress={() => router.push('/assistant')} testID="faq-assistant" />
        </ListGroup>
      </View>
    </Screen>
  );
}
