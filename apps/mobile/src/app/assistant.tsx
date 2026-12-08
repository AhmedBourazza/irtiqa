/**
 * S22 — Assistant de pratique (M8) : compte requis, âge ≥ seuil de consentement, quota d'essai / Premium,
 * réponses sourcées + avertissement systématique ; détresse → écran d'aide. Historique local seulement.
 * Présentation en conversation : bulles, sources en pastilles, avertissement lisible, zone de saisie en bas.
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Appear, Badge, Button, EmptyState, Field, Hero, Icon, Notice, Row, Screen, Skeleton, T, TopBar, radius, space } from '../ui';
import { addAssistantMessage, useApp } from '../state/store';
import { api, ApiError } from '../lib/api';
import { accessToken } from '../lib/auth';
import { useTheme } from '../lib/theme';

type Quota = Awaited<ReturnType<typeof api.quota>>;

export default function Assistant() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const messages = useApp((s) => s.assistant);
  const minor = useApp((s) => s.profile?.accountMode === 'LOCAL_ONLY_MINOR');
  const [hasAccount, setHasAccount] = useState<boolean | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadQuota = () =>
    api.quota().then(setQuota).catch((e: unknown) => setErr(e instanceof ApiError ? t(`errors.${e.code}`, { defaultValue: t('errors.UNKNOWN') }) : t('errors.UNKNOWN')));
  useEffect(() => {
    void accessToken().then((tok) => {
      setHasAccount(!!tok);
      if (tok) void loadQuota();
    });
  }, []);

  const send = async () => {
    const question = q.trim();
    if (question.length < 2) return;
    setBusy(true);
    setErr(null);
    try {
      const events = await api.ask(question, th.locale);
      addAssistantMessage({ role: 'user', text: question });
      setQ('');
      if (events.some((e) => e.event === 'distress')) {
        router.push('/help');
        return;
      }
      const answer = (events.find((e) => e.event === 'answer')?.data as { text: string } | undefined)?.text ?? '';
      const citations = (events.find((e) => e.event === 'citations')?.data as { source: string; ref: string }[] | undefined) ?? [];
      const disclaimer = (events.find((e) => e.event === 'disclaimer')?.data as { text: string } | undefined)?.text;
      addAssistantMessage({ role: 'assistant', text: answer, citations, disclaimer });
      void loadQuota();
    } catch (e) {
      setErr(e instanceof ApiError ? (e.code === 'NETWORK' ? t('assistant.needsInternet') : t(`errors.${e.code}`, { defaultValue: t('errors.UNKNOWN') })) : t('errors.UNKNOWN'));
    } finally {
      setBusy(false);
    }
  };

  const blocked = minor ? t('errors.AI_AGE_RESTRICTED') : hasAccount === false ? t('assistant.needsAccount') : null;
  const header = (
    <Hero photo="domeCeiling" height={190} top={<TopBar onPhoto />} label={t('assistant.title')}>
      <Row gap={space.s}>
        <Icon name="sparkle" size={18} color="#FFFFFF" />
        <T v="eyebrow" onPhoto>{t('ui.assistant')}</T>
      </Row>
      <T v="h1" onPhoto style={{ fontFamily: th.font.display, fontSize: 26 * th.scale, lineHeight: 32 * th.scale }}>{t('assistant.title')}</T>
    </Hero>
  );

  return (
    <Screen testID="screen-s22" header={header} gap={space.l}>
      <Row gap={space.m} style={{ alignItems: 'flex-start' }}>
        <Icon name="shield" size={18} color={th.c.primary} />
        <T v="small" style={{ flex: 1 }}>{t('assistant.intro')}</T>
      </Row>
      {blocked ? (
        <View testID="assistant-blocked" style={{ backgroundColor: th.c.surface, borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
          <EmptyState
            icon={minor ? 'shield' : 'user'}
            title={blocked}
            action={!minor ? <Button testID="assistant-account" icon="user" title={t('profile.account')} onPress={() => router.push('/account')} /> : undefined}
          />
        </View>
      ) : (
        <>
          {quota && !quota.premium ? <Badge testID="assistant-trial" icon="sparkle" tone="gold" label={t('assistant.trialLeft', { n: quota.trialRemaining })} /> : null}
          {messages.length === 0 && !busy ? <EmptyState icon="chat" title={t('ui.emptyAssistantTitle')} body={t('ui.emptyAssistantBody')} /> : null}
          {messages.map((m) => {
            const mine = m.role === 'user';
            return (
              <Appear key={m.id}>
                <View
                  testID={`msg-${m.role}`}
                  style={{
                    alignSelf: mine ? 'flex-end' : 'flex-start',
                    maxWidth: '88%',
                    backgroundColor: mine ? th.c.primary : th.c.surface,
                    borderRadius: radius.l,
                    [mine ? 'borderBottomEndRadius' : 'borderBottomStartRadius']: 6,
                    padding: space.l,
                    gap: space.s,
                    borderWidth: mine ? 0 : StyleSheet.hairlineWidth,
                    borderColor: th.c.hairline,
                  }}
                >
                  <T selectable color={mine ? th.c.onPrimary : th.c.text}>{m.text}</T>
                  {m.citations?.length ? (
                    <View style={{ gap: 6, marginTop: 4 }}>
                      <T v="small" testID="msg-sources">{t('assistant.sources', { list: m.citations.map((c) => `${c.source} ${c.ref}`).join(' · ') })}</T>
                    </View>
                  ) : null}
                  {m.disclaimer ? (
                    <Row gap={6} style={{ alignItems: 'flex-start', paddingTop: space.s, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: th.c.hairline }}>
                      <Icon name="info" size={14} color={th.c.textMuted} />
                      <T v="small" testID="msg-disclaimer" style={{ flex: 1 }}>{m.disclaimer}</T>
                    </Row>
                  ) : null}
                </View>
              </Appear>
            );
          })}
          {busy ? (
            <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, gap: space.s, maxWidth: '80%' }}>
              <T v="small">{t('assistant.thinking')}</T>
              <Skeleton height={12} width="90%" />
              <Skeleton height={12} width="60%" />
            </View>
          ) : null}
          {err ? <Notice tone="danger" testID="assistant-error">{err}</Notice> : null}
          <View style={{ gap: space.m, backgroundColor: th.c.surface, borderRadius: radius.xl, padding: space.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
            <Field testID="assistant-input" label={t('assistant.placeholder')} value={q} onChangeText={setQ} maxLength={1000} multiline />
            <Button testID="assistant-send" icon="arrow" title={t('assistant.send')} onPress={send} loading={busy} disabled={q.trim().length < 2} />
          </View>
        </>
      )}
    </Screen>
  );
}
