/** S25 — paramètres prière (M2-F2) : ville, méthode de calcul, Asr, décalage du rappel. */
import { useCityName } from '../../features/city/useCityName';
import React from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { REMINDER_OFFSETS, type CalcMethod } from '@irtiqa/core';
import { Chip, ListGroup, LinkRow, Row, Screen, Section, Segmented, T, TopBar, space } from '../../ui';
import { updatePrayerSettings, updateSettings, useApp } from '../../state/store';
import { reschedule } from '../../lib/notifications';

const METHODS: CalcMethod[] = ['MuslimWorldLeague', 'Egyptian', 'Karachi', 'UmmAlQura', 'Dubai', 'MoonsightingCommittee', 'NorthAmerica', 'Kuwait', 'Qatar', 'Singapore', 'Tehran', 'Turkey'];

export default function PrayerSettings() {
  const { t } = useTranslation();
  const router = useRouter();
  const ps = useApp((s) => s.prayerSettings);
  const cityName = useCityName();
  const prefs = useApp((s) => s.settings.notificationPrefs);
  const apply = (fn: () => void) => {
    fn();
    void reschedule();
  };
  return (
    <Screen testID="screen-s25" gap={space.xxl}>
      <TopBar />
      <T v="title">{t('settings.prayer')}</T>
      <ListGroup>
        <LinkRow testID="settings-city" icon="pin" label={t('settings.city', { city: cityName ?? '—' })} onPress={() => router.push('/settings/city')} />
      </ListGroup>
      <Section title={t('settings.method')}>
        <Row wrap>
          {METHODS.map((m) => (
            <Chip key={m} testID={`method-${m}`} label={t(`methods.${m}`)} selected={ps.method === m} onPress={() => apply(() => updatePrayerSettings({ method: m }))} />
          ))}
        </Row>
      </Section>
      <Section title={t('settings.asr')}>
        <Segmented
          testIDPrefix="asr-"
          value={ps.asr}
          onChange={(v) => apply(() => updatePrayerSettings({ asr: v }))}
          options={[{ key: 'shafi', label: t('settings.asrShafi') }, { key: 'hanafi', label: t('settings.asrHanafi') }]}
        />
      </Section>
      <Section title={t('settings.offset')}>
        <Row wrap>
          {REMINDER_OFFSETS.map((o) => (
            <Chip key={o} testID={`offset-min-${o}`} icon="bell" label={t('settings.offsetValue', { n: o })} selected={prefs.offsetMin === o} onPress={() => apply(() => updateSettings({ notificationPrefs: { ...prefs, offsetMin: o } }))} />
          ))}
        </Row>
      </Section>
    </Screen>
  );
}
