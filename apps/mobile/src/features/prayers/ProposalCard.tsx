/** S17 — proposition d'adaptation (L05) : Oui / Non merci / Plus tard. Rien n'est appliqué sans « Oui ». */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Proposal } from '@irtiqa/core';
import { Appear, Button, Icon, Notice, Row, T, radius, shadow, space } from '../../ui';
import { decideProposal } from '../../state/store';
import { proposalText } from '../../lib/aiPack';
import { useTheme } from '../../lib/theme';

export function ProposalCard({ proposal }: { proposal: Proposal }) {
  const { t } = useTranslation();
  const th = useTheme();
  const [done, setDone] = useState<null | 'accepted' | 'refused'>(null);
  const pl = proposal.payload as { to?: string; added?: string };
  const vars: Record<string, string> = {
    level: pl.to ? t(`levels.${pl.to}`) : '',
    prayer: pl.added === 'isha' ? t('prayer.isha') : ['fajr', 'dhuhr', 'asr'].map((n) => t(`prayer.${n}`)).join(', '),
  };
  const txt = proposalText(proposal.kind as 'step_up' | 'level_up' | 'lighten' | 'recovery_plan', vars);
  if (done) {
    return (
      <Appear>
        <Notice tone="success" testID="proposal-done">{t(done === 'accepted' ? 'proposal.accepted' : 'proposal.refused')}</Notice>
      </Appear>
    );
  }
  const choose = (c: 'accepted' | 'refused' | 'later') => {
    decideProposal(proposal.id, c);
    if (c !== 'later') setDone(c);
  };
  return (
    <Appear>
      <View testID="proposal-card" style={{ backgroundColor: th.c.surface, borderRadius: radius.xl, padding: space.xl, gap: space.m, borderWidth: 1, borderColor: th.c.gold, ...shadow(2, th.dark) }}>
        <Row gap={space.s}>
          <Icon name="sparkle" size={18} color={th.c.accent} />
          <T v="eyebrow" color={th.c.accent}>{t('home.proposalTitle')}</T>
        </Row>
        <T v="h1" testID="proposal-title" style={{ fontFamily: th.font.display }}>{txt.title}</T>
        <T v="muted">{txt.body}</T>
        <Row wrap style={{ marginTop: space.xs }}>
          <Button small icon="check" testID="proposal-yes" title={t('proposal.yes')} onPress={() => choose('accepted')} />
          <Button small kind="secondary" testID="proposal-no" title={t('proposal.no')} onPress={() => choose('refused')} />
          <Button small kind="ghost" testID="proposal-later" title={t('proposal.later')} onPress={() => choose('later')} />
        </Row>
      </View>
    </Appear>
  );
}
