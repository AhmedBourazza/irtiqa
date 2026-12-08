/** S06 — carte de profil : niveau, objectifs, démarrage en douceur, « Ce n'est pas moi » (M1-F5, M1-F6). */
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LEVELS, defaultMethodFor, evaluateAge, objectivesFor, scoreQuestionnaire, type Level, type QuestionnaireAnswers } from '@irtiqa/core';
import { Appear, Button, Chip, Icon, Notice, Row, Screen, Section, T, Toggle, radius, space, Hero } from '../../ui';
import { clearDraft, useDraft } from '../../features/onboarding/draft';
import { completeOnboarding, updatePrayerSettings } from '../../state/store';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';

export default function ProfileCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const d = useDraft();
  const answers = d.answers as QuestionnaireAnswers;
  const assigned = useMemo(() => scoreQuestionnaire(answers), [answers]);
  const [level, setLevel] = useState<Level>(assigned.level);
  const [choosing, setChoosing] = useState(false);
  const [softStart, setSoftStart] = useState(assigned.softStartProposed && assigned.level === 'beginner');
  const objectives = objectivesFor(level, answers);

  const accept = () => {
    const age = evaluateAge(Number(d.birthYear), d.country, now());
    const minor = age.kind === 'local_only_minor';
    completeOnboarding({
      profile: { locale: d.locale, birthYear: Number(d.birthYear), gender: d.gender, country: d.country, accountMode: minor ? 'LOCAL_ONLY_MINOR' : 'LOCAL' },
      answers,
      level,
      objectives,
      softStart: softStart && level === 'beginner',
      consents: minor ? { sync_religious: false, ai_personalization: false, analytics: false } : d.consents,
    });
    if (d.city) {
      updatePrayerSettings({ cityId: d.city.id, cityName: d.city.name, country: d.city.country, lat: d.city.lat, lon: d.city.lon, timezone: d.city.timezone, method: defaultMethodFor(d.city.country) });
    }
    const struggle = d.struggle;
    clearDraft();
    router.replace('/');
    if (struggle) router.push('/struggles/new');
  };

  const header = (
    <Hero photo="makkahArch" height={300} label={t('profileCard.title', { level: t(`levels.${level}`) })}>
      <Icon name="sparkle" size={24} color={th.c.gold} />
      <T v="display" onPhoto testID="profile-level" style={{ fontSize: 32 * th.scale, lineHeight: 38 * th.scale }}>{t('profileCard.title', { level: t(`levels.${level}`) })}</T>
    </Hero>
  );

  const item = (text: string, testID?: string) => (
    <Row gap={space.m} style={{ alignItems: 'flex-start' }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: th.c.chip, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
        <Icon name="check" size={14} color={th.c.primary} stroke={2.4} />
      </View>
      <T testID={testID} style={{ flex: 1 }}>{text}</T>
    </Row>
  );

  return (
    <Screen testID="screen-s06" header={header} gap={space.xl}>
      <Appear>
        <View style={{ backgroundColor: th.c.surface, borderRadius: radius.xl, padding: space.xl, gap: space.m, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
          <T v="h1" style={{ fontFamily: th.font.display }}>{t('profileCard.objectivesTitle')}</T>
          {item(t(`profileCard.prayer_${objectives.prayer}`), 'obj-prayer')}
          {objectives.noTwoMissedInARow ? item(t('profileCard.noTwoMissed')) : null}
          {item(t('profileCard.istighfar', { count: objectives.istighfarPerDay }), 'obj-istighfar')}
          {objectives.shafWitr ? item(t('profileCard.shafWitr')) : null}
        </View>
      </Appear>
      {level === 'beginner' ? (
        <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
          <Toggle testID="soft-start" icon="leaf" label={t('profileCard.softStart')} value={softStart} onChange={setSoftStart} hint={t('profileCard.softStartHint')} />
          {softStart ? <Notice tone="success">{t('profileCard.softStartChosen')}</Notice> : null}
        </View>
      ) : null}
      {choosing ? (
        <Section eyebrow={t('profileCard.chooseLevel')}>
          <Row wrap>
            {LEVELS.map((l) => (
              <Chip key={l} testID={`level-${l}`} label={t(`levels.${l}`)} selected={level === l} onPress={() => setLevel(l)} />
            ))}
          </Row>
        </Section>
      ) : (
        <Button testID="not-me" kind="ghost" title={t('profileCard.notMe')} onPress={() => setChoosing(true)} />
      )}
      <Button testID="s06-accept" icon="arrow" title={t('profileCard.accept')} onPress={accept} />
    </Screen>
  );
}
