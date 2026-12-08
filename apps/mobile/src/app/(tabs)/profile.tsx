/** S23 — Profil : niveau, langue, thème, taille du texte, compte, réglages (M11, M12). */
import { useCityName } from '../../features/city/useCityName';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LEVELS } from '@irtiqa/core';
import { Badge, Chip, Hero, Icon, IconButton, ListGroup, LinkRow, Notice, Row, Screen, Section, Segmented, T, radius, space } from '../../ui';
import { setLevel, setLocale as storeLocale, updateSettings, useApp } from '../../state/store';
import { initI18n } from '../../lib/i18n';
import { useTheme } from '../../lib/theme';
import type { Locale } from '../../state/store';

export default function Profile() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const profile = useApp((s) => s.profile);
  const practice = useApp((s) => s.practice);
  const settings = useApp((s) => s.settings);
  const city = useCityName();
  const [msg, setMsg] = useState<string | null>(null);
  if (!profile || !practice) return null;

  const setLocale = (l: Locale) => {
    storeLocale(l);
    initI18n(l);
    setMsg(null);
  };
  const scale = (d: number) => updateSettings({ textScale: Math.min(2, Math.max(0.8, Math.round((settings.textScale + d) * 10) / 10)) });
  const accountLabel = t(profile.accountMode === 'LOCAL_ONLY_MINOR' ? 'profile.accountMinor' : profile.accountMode === 'ACCOUNT' ? 'profile.accountConnected' : 'profile.accountLocal');

  const header = (
    <Hero photo="archMinaret" height={240} label={t('profile.title')}>
      <Row gap={space.l}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="user" size={30} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="display" onPhoto>{t('profile.title')}</T>
          <Row gap={space.s} wrap>
            <Badge tone="photo" icon="leaf" label={t(`levels.${practice.level}`)} />
            {city ? <Badge tone="photo" icon="pin" label={city} /> : null}
          </Row>
        </View>
      </Row>
    </Hero>
  );

  return (
    <Screen testID="screen-s23" tabbed header={header} gap={space.xxl}>
      {msg ? <Notice tone="success" testID="profile-msg">{msg}</Notice> : null}

      <Section title={t('ui.practice')}>
        <T v="muted">{t('profile.level')}</T>
        <Row wrap>
          {LEVELS.map((l) => (
            <Chip key={l} testID={`profile-level-${l}`} label={t(`levels.${l}`)} selected={practice.level === l} onPress={() => { setLevel(l, 'manual'); setMsg(t('profile.levelChanged', { level: t(`levels.${l}`) })); }} />
          ))}
        </Row>
      </Section>

      <Section title={t('ui.appearance')}>
        <View style={{ gap: space.s }}>
          <Row gap={6}><Icon name="globe" size={16} color={th.c.textMuted} /><T v="muted">{t('profile.language')}</T></Row>
          <Segmented testIDPrefix="profile-lang-" value={profile.locale} onChange={setLocale} options={(['ar', 'fr', 'en'] as const).map((l) => ({ key: l, label: t(`languages.${l}`) }))} />
        </View>
        <View style={{ gap: space.s }}>
          <Row gap={6}><Icon name="palette" size={16} color={th.c.textMuted} /><T v="muted">{t('profile.theme')}</T></Row>
          <Segmented
            testIDPrefix="theme-"
            value={settings.theme}
            onChange={(m) => updateSettings({ theme: m })}
            options={[
              { key: 'light', label: t('profile.themeLight'), icon: 'sun' },
              { key: 'dark', label: t('profile.themeDark'), icon: 'moon' },
              { key: 'auto', label: t('profile.themeAuto') },
            ]}
          />
        </View>
        <View style={{ gap: space.s }}>
          <Row gap={6}><Icon name="type" size={16} color={th.c.textMuted} /><T v="muted">{t('profile.textSize')}</T></Row>
          <Row style={{ justifyContent: 'space-between', backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.s, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
            <IconButton testID="text-smaller" icon="minus" tone="tint" label={`A− ${t('profile.decrease')}`} onPress={() => scale(-0.1)} />
            <View style={{ alignItems: 'center' }}>
              <T v="h2" testID="text-scale">{t('profile.textSizeValue', { percent: Math.round(settings.textScale * 100) })}</T>
              <T v="small" style={{ fontSize: 13 * settings.textScale }}>Aa · أ ب ت</T>
            </View>
            <IconButton testID="text-bigger" icon="plus" tone="tint" label={`A+ ${t('profile.increase')}`} onPress={() => scale(0.1)} />
          </Row>
        </View>
      </Section>

      <Section title={t('ui.settings')}>
        <ListGroup>
          <LinkRow testID="link-account" icon="user" label={t('profile.account')} value={accountLabel} onPress={() => router.push('/account')} />
          <LinkRow testID="link-prayer-settings" icon="prayer" label={t('profile.prayerSettings')} onPress={() => router.push('/settings/prayer')} />
          <LinkRow testID="link-notifications" icon="bell" label={t('profile.notifications')} onPress={() => router.push('/settings/notifications')} />
          <LinkRow testID="link-ai" icon="shield" label={t('profile.aiSettings')} onPress={() => router.push('/settings/ai')} />
          <LinkRow testID="link-data" icon="download" label={t('profile.myData')} onPress={() => router.push('/settings/data')} />
        </ListGroup>
      </Section>

      <Section title={t('ui.support')}>
        <ListGroup>
          <LinkRow testID="link-assistant" icon="chat" label={t('profile.assistant')} onPress={() => router.push('/assistant')} />
          <LinkRow testID="link-help" icon="lifebuoy" label={t('profile.help')} onPress={() => router.push('/help')} />
          <LinkRow testID="link-about" icon="info" label={t('profile.about')} onPress={() => router.push('/about')} />
        </ListGroup>
      </Section>
    </Screen>
  );
}
