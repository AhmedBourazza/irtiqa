/** S03 — question confidentielle, autorisations, consentements (M1-F3, M1-F4, M12). */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { evaluateAge } from '@irtiqa/core';
import { Button, Chip, Divider, Icon, IconBadge, Notice, Row, Section, T, Toggle, radius, space } from '../../ui';
import { patchDraft, useDraft } from '../../features/onboarding/draft';
import { OnboardingShell } from '../../features/onboarding/Shell';
import { approximatePosition } from '../../lib/location';
import { nearestCity } from '../../lib/cities';
import { requestNotificationPermission } from '../../lib/notifications';
import { cityLabel } from '../../features/city/CityPicker';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';

export default function Choices() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const d = useDraft();
  const [loc, setLoc] = useState<'idle' | 'granted' | 'denied'>(d.city ? 'granted' : 'idle');
  const minor = evaluateAge(Number(d.birthYear), d.country, now()).kind === 'local_only_minor';

  const askLocation = async () => {
    const p = await approximatePosition();
    const c = p ? nearestCity(p.lat, p.lon) : null;
    if (c) {
      patchDraft({ city: c });
      setLoc('granted');
    } else setLoc('denied');
  };
  const askNotif = async () => patchDraft({ notifications: await requestNotificationPermission() });
  const consent = (k: keyof typeof d.consents, v: boolean) => patchDraft({ consents: { ...d.consents, [k]: v } });
  const panel = { backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, gap: space.m, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline } as const;

  return (
    <OnboardingShell
      testID="screen-s03"
      step={3}
      photo="maghrib"
      title={t('onboarding.step3.title')}
      footer={
        <Row gap={space.m}>
          <Button kind="secondary" icon="back" title={t('common.back')} onPress={() => router.back()} grow />
          <Button testID="s03-finish" title={t('onboarding.step3.finish')} onPress={() => router.push('/onboarding/profile-card')} grow />
        </Row>
      }
    >
      <View style={[panel, { backgroundColor: th.c.deep, borderWidth: 0 }]}>
        <Row gap={space.s}><Icon name="lock" size={18} color={th.c.gold} /><T v="h2" color={th.c.onDeep} style={{ flex: 1 }}>{t('onboarding.step3.struggleQuestion')}</T></Row>
        <Row wrap>
          <Chip testID="struggle-yes" label={t('yesno.yes')} selected={d.struggle === true} onPress={() => patchDraft({ struggle: true })} />
          <Chip testID="struggle-no" label={t('yesno.no')} selected={d.struggle === false} onPress={() => patchDraft({ struggle: false })} />
          <Chip testID="struggle-skip" label={t('common.preferNotToSay')} selected={d.struggle === null} onPress={() => patchDraft({ struggle: null })} />
        </Row>
        <T v="small" color={th.c.onDeep} style={{ opacity: 0.8 }}>{t('onboarding.step3.struggleNote')}</T>
      </View>

      <Section title={t('onboarding.step3.permissionsTitle')}>
        <View style={panel}>
          <Row gap={space.m}>
            <IconBadge icon="pin" />
            <View style={{ flex: 1 }}>
              {loc === 'granted' && d.city ? <T testID="city-chosen">{t('onboarding.step3.cityChosen', { city: cityLabel(d.city, d.locale) })}</T> : <T v="small">{loc === 'denied' ? t('onboarding.step3.locationDenied') : t('onboarding.step3.locationHint')}</T>}
            </View>
          </Row>
          {loc !== 'granted' || !d.city ? <Button testID="ask-location" kind="soft" icon="pin" title={t('onboarding.step3.locationButton')} onPress={askLocation} /> : null}
          <Button testID="choose-city" kind="ghost" icon="search" title={d.city ? t('onboarding.step3.cityChosen', { city: cityLabel(d.city, d.locale) }) : t('onboarding.step3.chooseCity')} onPress={() => router.push('/onboarding/city')} />
          <Divider />
          <Row gap={space.m}>
            <IconBadge icon="bell" />
            <View style={{ flex: 1 }}>
              {d.notifications === true ? <T>{t('onboarding.step3.notificationsGranted')}</T> : <T v="small">{d.notifications === false ? t('onboarding.step3.notificationsDenied') : t('onboarding.step3.notificationsHint')}</T>}
            </View>
          </Row>
          {d.notifications !== true ? <Button testID="ask-notifications" kind="soft" icon="bell" title={t('onboarding.step3.notificationsButton')} onPress={askNotif} /> : null}
        </View>
      </Section>

      <Section title={t('onboarding.step3.consentsTitle')}>
        {minor ? (
          <Notice testID="minor-notice" icon="shield">{t('onboarding.step3.minorNotice')}</Notice>
        ) : (
          <View style={panel}>
            <T v="small">{t('onboarding.step3.consentsIntro')}</T>
            <Toggle testID="consent-sync" icon="layers" label={t('onboarding.step3.consentSync')} value={d.consents.sync_religious} onChange={(v) => consent('sync_religious', v)} />
            <Toggle testID="consent-ai" icon="sparkle" label={t('onboarding.step3.consentAi')} value={d.consents.ai_personalization} onChange={(v) => consent('ai_personalization', v)} />
            <Toggle testID="consent-analytics" icon="chart" label={t('onboarding.step3.consentAnalytics')} value={d.consents.analytics} onChange={(v) => consent('analytics', v)} />
          </View>
        )}
      </Section>
    </OnboardingShell>
  );
}
