/** S28 — mes données (M12) : export JSON, suppression du compte (E35), effacement local complet (incl. Mes défis). */
import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, Icon, IconBadge, Notice, Row, Screen, T, TopBar, radius, space } from '../../ui';
import { useApp, wipeAll } from '../../state/store';
import { wipeM4 } from '../../features/struggles/store';
import { wipeGratitude } from '../../features/gratitude/store';
import { wipeBadges } from '../../features/badges/store';
import { api, ApiError } from '../../lib/api';
import { accessToken, signOut } from '../../lib/auth';
import { now } from '../../lib/time';
import { useTheme } from '../../lib/theme';

export default function DataSettings() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | 'delete' | 'wipe'>(null);

  const exportData = async () => {
    const s = useApp.getState();
    let server: unknown = null;
    if (await accessToken()) server = await api.exportAccount().catch(() => null);
    const json = JSON.stringify({ exported_at: now().toISOString(), local: { profile: s.profile, practice: s.practice, settings: s.settings, prayerSettings: s.prayerSettings, consents: s.consents, prayerDays: s.prayerDays, dhikrDays: s.dhikrDays, goals: s.goals, proposals: s.proposals, reading: s.reading, fasting: s.fasting }, server }, null, 2);
    const name = `irtiqa-export-${now().toISOString().slice(0, 10)}.json`;
    if (Platform.OS === 'web') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = name;
      a.click();
    } else {
      const f = new File(Paths.cache, name);
      f.write(json);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: 'application/json' });
    }
    setMsg(t('data.exportDone', { file: name }));
  };

  const deleteAccount = async () => {
    try {
      await api.deleteAccount();
      await signOut();
      const p = useApp.getState().profile;
      if (p) useApp.setState({ profile: { ...p, accountMode: 'LOCAL' } });
      setMsg(t('data.deleteAccountDone'));
    } catch (e) {
      setMsg(e instanceof ApiError && e.code === 'UNAUTHORIZED' ? t('data.noAccount') : t('errors.UNKNOWN'));
    }
    setConfirm(null);
  };
  const wipe = () => {
    wipeM4();
    wipeGratitude();
    wipeBadges();
    wipeAll();
    router.replace('/onboarding');
  };
  const panel = { backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, gap: space.m, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline } as const;

  return (
    <Screen testID="screen-s28" gap={space.xl}>
      <TopBar />
      <T v="title">{t('data.title')}</T>
      <View style={panel}>
        <Row gap={space.m}><IconBadge icon="download" /><T v="h2" style={{ flex: 1 }}>{t('data.export')}</T></Row>
        <Button testID="data-export" icon="download" title={t('data.export')} onPress={exportData} />
      </View>
      {msg ? (
        <Notice tone="success">
          <T testID="data-msg" color={th.c.success}>{msg}</T>
        </Notice>
      ) : null}

      <View style={panel}>
        <Row gap={space.m}><IconBadge icon="user" tone="danger" /><T v="h2" style={{ flex: 1 }}>{t('data.deleteAccount')}</T></Row>
        {confirm === 'delete' ? (
          <>
            <T>{t('data.deleteAccountConfirm')}</T>
            <Button kind="danger" testID="data-delete-confirm" title={t('common.confirm')} onPress={deleteAccount} />
            <Button kind="ghost" title={t('common.cancel')} onPress={() => setConfirm(null)} />
          </>
        ) : (
          <Button kind="secondary" testID="data-delete" title={t('data.deleteAccount')} onPress={() => setConfirm('delete')} />
        )}
      </View>

      <View style={[panel, { borderColor: th.c.danger }]}>
        <Row gap={space.m}><IconBadge icon="trash" tone="danger" /><T v="h2" style={{ flex: 1 }}>{t('data.wipe')}</T></Row>
        {confirm === 'wipe' ? (
          <>
            <Row gap={space.s} style={{ alignItems: 'flex-start' }}><Icon name="info" size={18} color={th.c.danger} /><T style={{ flex: 1 }}>{t('data.wipeConfirm')}</T></Row>
            <Button kind="danger" icon="trash" testID="data-wipe-confirm" title={t('common.confirm')} onPress={wipe} />
            <Button kind="ghost" title={t('common.cancel')} onPress={() => setConfirm(null)} />
          </>
        ) : (
          <Button kind="danger" testID="data-wipe" title={t('data.wipe')} onPress={() => setConfirm('wipe')} />
        )}
      </View>
    </Screen>
  );
}
