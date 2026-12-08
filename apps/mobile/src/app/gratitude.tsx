/** Journal de gratitude (shukr) : 3 choses par jour, streak et historique. Stocké uniquement sur ce téléphone. */
import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { dayKey, gratitudeStreak } from '@irtiqa/core';
import { Button, Card, Field, Hero, Notice, Row, Screen, Section, T, TopBar, radius, space } from '../ui';
import { saveGratitude, useGratitude } from '../features/gratitude/store';
import { useTheme } from '../lib/theme';
import { now } from '../lib/time';

export default function Gratitude() {
  const { t } = useTranslation();
  const th = useTheme();
  const entries = useGratitude((s) => s.entries);
  const today = dayKey(now());
  const mine = entries.find((e) => e.day === today);
  const [items, setItems] = useState<string[]>(mine ? [...mine.items] : ['', '', '']);
  const [msg, setMsg] = useState<'saved' | 'incomplete' | null>(null);
  const streak = gratitudeStreak(entries, today);
  const save = () => setMsg(saveGratitude(items) ? 'saved' : 'incomplete');
  const fmt = (d: string) => new Intl.DateTimeFormat(th.locale === 'ar' ? 'ar-u-nu-latn' : th.locale, { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00`));
  const header = (
    <Hero photo="fajr" height={210} top={<TopBar onPhoto />}>
      <T v="display" onPhoto>{t('gratitude.title')}</T>
      <T onPhoto>{t('gratitude.subtitle')}</T>
    </Hero>
  );
  return (
    <Screen testID="screen-gratitude" header={header} gap={space.xl}>
      {streak > 0 ? (
        <View testID="gratitude-streak" style={{ alignSelf: 'flex-start', backgroundColor: th.c.tintQuran, borderRadius: radius.pill, paddingHorizontal: space.l, paddingVertical: space.s }}>
          <T style={{ fontFamily: th.font.bold }}>{`🤲 ${t('gratitude.streak', { n: streak })}`}</T>
        </View>
      ) : null}
      <Card tone="prayer" padding={space.xl} style={{ gap: space.l }}>
        {[0, 1, 2].map((i) => (
          <Field
            key={i}
            testID={`gratitude-${i + 1}`}
            label={t('gratitude.item', { n: i + 1 })}
            placeholder={t(`gratitude.placeholder${i + 1}`)}
            value={items[i]}
            maxLength={200}
            onChangeText={(v) => {
              setMsg(null);
              setItems((prev) => prev.map((x, j) => (j === i ? v : x)));
            }}
          />
        ))}
        <Button testID="gratitude-save" title={t('gratitude.save')} onPress={save} />
      </Card>
      {msg === 'saved' ? <Notice tone="success" testID="gratitude-saved">{t('gratitude.saved')}</Notice> : null}
      {msg === 'incomplete' ? <Notice tone="gold" testID="gratitude-incomplete">{t('gratitude.incomplete')}</Notice> : null}
      <Notice icon="shield">{t('gratitude.private')}</Notice>
      <Section title={t('gratitude.history')}>
        {entries.length === 0 ? <T color={th.c.textMuted}>{t('gratitude.empty')}</T> : null}
        <View style={{ gap: space.m }} testID="gratitude-history">
          {entries.slice(0, 30).map((e) => (
            <Card key={e.day} style={{ gap: space.xs }}>
              <T v="eyebrow" color={th.c.textMuted}>{fmt(e.day)}</T>
              {e.items.map((it, j) => (
                <Row key={j} gap={space.s} style={{ alignItems: 'flex-start' }}>
                  <T color={th.c.primary}>•</T>
                  <T style={{ flex: 1 }}>{it}</T>
                </Row>
              ))}
            </Card>
          ))}
        </View>
      </Section>
    </Screen>
  );
}
