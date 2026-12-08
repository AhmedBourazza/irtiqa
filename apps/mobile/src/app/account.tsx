/** S24 — compte facultatif (M11-F1) : OTP e-mail, Google, Apple ; consentement de synchronisation (C2). */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Field, Icon, Notice, Row, Screen, T, Toggle, TopBar, radius, space } from '../ui';
import { setConsent, useApp } from '../state/store';
import { currentEmail, sendOtp, signOut, supabase, verifyOtp } from '../lib/auth';
import { syncNow } from '../lib/sync';
import { formatDate } from '../lib/time';
import { useTheme } from '../lib/theme';

export default function Account() {
  const { t } = useTranslation();
  const th = useTheme();
  const profile = useApp((s) => s.profile);
  const consents = useApp((s) => s.consents);
  const outbox = useApp((s) => s.outbox.length);
  const lastSync = useApp((s) => s.lastSyncAt);
  const [email, setEmail] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const available = !!supabase();
  useEffect(() => void currentEmail().then(setEmail), []);
  if (!profile) return null;

  const minor = profile.accountMode === 'LOCAL_ONLY_MINOR';
  const send = async () => {
    setErr(null);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input)) return setErr(t('errors.EMAIL_INVALID'));
    const r = await sendOtp(input.trim());
    if (r.ok) setSent(true);
    else setErr(t(r.code === 'UNAVAILABLE' ? 'account.notConfigured' : `errors.${r.code}`));
  };
  const verify = async () => {
    const r = await verifyOtp(input.trim(), code);
    if (!r.ok) return setErr(t('errors.OTP_INVALID'));
    useApp.setState({ profile: { ...profile, accountMode: 'ACCOUNT' } });
    setEmail(input.trim());
    void syncNow();
  };
  const panel = { backgroundColor: th.c.surface, borderRadius: radius.xl, padding: space.xl, gap: space.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline } as const;

  return (
    <Screen testID="screen-s24" gap={space.xl}>
      <TopBar />
      <View style={{ gap: space.s }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: th.c.chip, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="user" size={26} color={th.c.primary} />
        </View>
        <T v="title">{t('account.title')}</T>
      </View>
      {minor ? (
        <Notice testID="account-minor" icon="shield">{t('account.minorUnavailable')}</Notice>
      ) : email ? (
        <View style={panel}>
          <Row gap={space.s}><Icon name="mail" size={18} color={th.c.primary} /><T testID="account-email" style={{ flex: 1 }}>{t('account.signedInAs', { email })}</T></Row>
          <Toggle testID="account-sync" icon="layers" label={t('account.syncConsent')} hint={t('account.syncConsentHint')} value={consents.sync_religious} onChange={(v) => setConsent('sync_religious', v)} />
          <T v="small">{lastSync ? t('account.syncStatus', { when: formatDate(new Date(lastSync), th.locale) }) : t('account.syncNever')}</T>
          {outbox ? <Badge testID="account-pending" tone="gold" label={t('account.syncPending', { count: outbox })} /> : null}
          <Button kind="secondary" testID="account-signout" title={t('account.signOut')} onPress={async () => { await signOut(); setEmail(null); useApp.setState({ profile: { ...profile, accountMode: 'LOCAL' } }); }} />
        </View>
      ) : (
        <View style={panel}>
          <T v="muted">{t('account.intro')}</T>
          <Field testID="account-email-input" icon="mail" label={t('account.email')} placeholder={t('account.emailPlaceholder')} keyboardType="email-address" autoCapitalize="none" value={input} onChangeText={setInput} />
          {sent ? (
            <>
              <T v="small">{t('account.codeSent', { email: input })}</T>
              <Field testID="account-code" icon="lock" label={t('account.code')} keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
              <Button testID="account-verify" title={t('account.verify')} onPress={verify} disabled={code.length !== 6} />
            </>
          ) : (
            <Button testID="account-send" icon="mail" title={t('account.sendCode')} onPress={send} disabled={!available} />
          )}
          <Button kind="secondary" title={t('account.google')} onPress={() => void supabase()?.auth.signInWithOAuth({ provider: 'google' })} disabled={!available} />
          <Button kind="secondary" title={t('account.apple')} onPress={() => void supabase()?.auth.signInWithOAuth({ provider: 'apple' })} disabled={!available} />
          {!available ? <Notice testID="account-unavailable" icon="info">{t('account.notConfigured')}</Notice> : null}
          {err ? <Notice tone="danger">{err}</Notice> : null}
        </View>
      )}
    </Screen>
  );
}
