/** Collection de badges : débloqués (date + partage) et à débloquer (objectif affiché). Données locales uniquement. */
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BADGES, type BadgeId } from '@irtiqa/core';
import { Badge, Hero, Notice, PressScale, Row, Screen, T, TopBar, radius, space } from '../ui';
import { useTheme } from '../lib/theme';
import { useBadges } from '../features/badges/store';
import { StoryCard, shareStory } from '../features/badges/Share';

export default function Badges() {
  const { t } = useTranslation();
  const th = useTheme();
  const unlocked = useBadges((s) => s.unlocked);
  const story = useRef<React.ComponentRef<typeof View>>(null);
  const [sharing, setSharing] = useState<BadgeId | null>(null);
  const at = new Map(unlocked.map((u) => [u.id, u.at]));
  const fmt = (iso: string) => new Intl.DateTimeFormat(th.locale === 'ar' ? 'ar-u-nu-latn' : th.locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
  const share = async (id: BadgeId) => {
    setSharing(id);
    await new Promise((r) => setTimeout(r, 50)); // laisse la carte se dessiner avant la capture
    await shareStory(story, t(`badge.${id}.share`));
    setSharing(null);
  };
  const def = sharing ? BADGES.find((b) => b.id === sharing)! : null;
  const header = (
    <Hero photo="suleymaniye" height={200} top={<TopBar onPhoto />}>
      <T v="display" onPhoto>{t('badges.title')}</T>
      <T onPhoto testID="badges-count">{t('badges.subtitle', { n: unlocked.length, total: BADGES.length })}</T>
    </Hero>
  );
  return (
    <Screen testID="screen-badges" header={header} gap={space.l}>
      <Notice icon="shield">{t('badges.private')}</Notice>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>
        {BADGES.map((b) => {
          const when = at.get(b.id);
          const ok = !!when;
          return (
            <PressScale
              key={b.id}
              testID={`badge-${b.id}`}
              disabled={!ok}
              onPress={() => void share(b.id)}
              label={`${t(`badge.${b.id}.name`)} · ${ok ? t('badges.share') : t('badges.locked')}`}
              outerStyle={{ width: '47%', flexGrow: 1 }}
              style={{ backgroundColor: ok ? th.c.tintQuran : th.c.surfaceAlt, borderRadius: radius.l, padding: space.l, gap: space.s, minHeight: 168 }}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <T style={{ fontSize: 34, lineHeight: 42, opacity: ok ? 1 : 0.35 }}>{ok ? b.emoji : '🔒'}</T>
                <Badge tone={b.tier === 'gold' ? 'gold' : 'tint'} label={t(`badges.tier.${b.tier}`)} />
              </Row>
              <T v="h2">{t(`badge.${b.id}.name`)}</T>
              <T v="small" color={th.c.textMuted}>{t(`badge.${b.id}.desc`)}</T>
              <T v="small" style={{ fontFamily: th.font.bold }} color={ok ? th.c.text : th.c.textMuted} testID={`badge-${b.id}-state`}>
                {ok ? `${t('badges.unlockedOn', { date: fmt(when) })} · ${t('badges.share')}` : t('badges.locked')}
              </T>
            </PressScale>
          );
        })}
      </View>
      {def ? (
        <View style={{ position: 'absolute', left: -4000, top: 0 }} pointerEvents="none">
          <StoryCard cardRef={story} emoji={def.emoji} title={t('share.badgeLine', { name: t(`badge.${def.id}.name`) })} line={t(`badge.${def.id}.desc`)} />
        </View>
      ) : null}
    </Screen>
  );
}
