/** S16 — check-in du soir : limite respectée, humeur (3 × « très mal » → aide), « j'ai prié malgré la pression ». */
import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TRACKING } from '@irtiqa/core';
import { Button, Card, Chip, Hero, Notice, Row, Screen, T, TopBar, space } from '../../ui';
import { addCheckin, useM4 } from '../../features/struggles/store';

const MOODS = ['very_bad', 'bad', 'ok', 'good', 'very_good'] as const;

export default function Checkin() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useM4((st) => st.struggles.find((x) => x.id === id));
  const [saved, setSaved] = useState<string | null>(null);
  if (!s) return null;
  const mode = TRACKING[s.type];
  const answer = (kind: 'mood' | 'limit_respected' | 'prayed_despite_pressure', value: string) => {
    const r = addCheckin(s.id, kind, value);
    setSaved(value);
    if (r.distress) router.push('/help');
  };
  const header = (
    <Hero photo="isha" height={180} top={<TopBar onPhoto />}>
      <T v="display" onPhoto>{t('struggles.checkin')}</T>
    </Hero>
  );
  return (
    <Screen testID="screen-s16" header={header} gap={space.xl}>
      {mode === 'checkin_streak' ? (
        <Card padding={space.xl}>
          <T v="h2">{t(`struggles.question.${s.type}`, { defaultValue: t('struggles.limitRespected') })}</T>
          <Row>
            <Chip testID="limit-yes" icon="check" label={t('yesno.yes')} selected={saved === 'yes'} onPress={() => answer('limit_respected', 'yes')} />
            <Chip testID="limit-no" label={t('yesno.no')} selected={saved === 'no'} onPress={() => answer('limit_respected', 'no')} />
          </Row>
        </Card>
      ) : null}
      {mode === 'cumulative' ? (
        <Button testID="prayed-despite" icon="prayer" title={t('struggles.prayedDespite')} onPress={() => answer('prayed_despite_pressure', 'yes')} />
      ) : null}
      {mode === 'mood' || mode === 'checkin_streak' ? (
        <Card padding={space.xl}>
          <T v="h2">{t('struggles.mood')}</T>
          <Row wrap>
            {MOODS.map((m) => (
              <Chip key={m} testID={`mood-${m}`} label={t(`mood.${m}`)} selected={saved === m} onPress={() => answer('mood', m)} />
            ))}
          </Row>
        </Card>
      ) : null}
      {saved ? <Notice tone="success" testID="checkin-saved">{t('common.done')}</Notice> : null}
    </Screen>
  );
}
