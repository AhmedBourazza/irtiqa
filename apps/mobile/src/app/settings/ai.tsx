/** S27 — IA et confidentialité (M12, M14) : personnalisation par groupe, statistiques anonymes, cache. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Icon, Notice, Row, Screen, T, Toggle, TopBar, radius, space } from '../../ui';
import { setConsent, useApp } from '../../state/store';
import { refreshPack } from '../../lib/aiPack';
import { useTheme } from '../../lib/theme';

export default function AiSettings() {
  const { t } = useTranslation();
  const th = useTheme();
  const consents = useApp((s) => s.consents);
  const minor = useApp((s) => s.profile?.accountMode === 'LOCAL_ONLY_MINOR');
  const panel = { backgroundColor: th.c.surface, borderRadius: radius.l, padding: space.l, gap: space.m, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline } as const;
  return (
    <Screen testID="screen-s27" gap={space.xl}>
      <TopBar />
      <T v="title">{t('ai.title')}</T>
      {minor ? <Notice testID="ai-minor" icon="shield">{t('ai.minorUnavailable')}</Notice> : null}
      <View style={panel}>
        <Toggle testID="ai-personalization" icon="sparkle" disabled={minor} label={t('ai.personalization')} hint={t('ai.personalizationHint')} value={consents.ai_personalization} onChange={(v) => { setConsent('ai_personalization', v); if (v) void refreshPack(); }} />
        <Row gap={space.s} style={{ alignItems: 'flex-start' }}><Icon name="arrow" size={14} color={th.c.sage} flipRtl /><T v="small" style={{ flex: 1 }}>{t('ai.sent')}</T></Row>
        <Row gap={space.s} style={{ alignItems: 'flex-start' }}><Icon name="shield" size={14} color={th.c.sage} /><T v="small" style={{ flex: 1 }}>{t('ai.never')}</T></Row>
      </View>
      <View style={panel}>
        <Toggle testID="ai-analytics" icon="chart" disabled={minor} label={t('ai.analytics')} hint={t('ai.analyticsHint')} value={consents.analytics} onChange={(v) => setConsent('analytics', v)} />
      </View>
      <Button kind="secondary" icon="trash" testID="ai-clear-cache" title={t('ai.clearCache')} onPress={() => useApp.setState({ aiPack: null })} />
    </Screen>
  );
}
