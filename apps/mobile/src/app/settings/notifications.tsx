/** S26 — notifications (M9) : plafond par niveau, Jumu'ah, dhikr (refusé au-delà du plafond), jeûnes, message du jour. */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { canAddDhikrReminder, dailyCap, type NotificationPrefs } from '@irtiqa/core';
import { Badge, Divider, Notice, Row, Screen, T, Toggle, TopBar, radius, space } from '../../ui';
import { updateSettings, useApp } from '../../state/store';
import { reschedule, scheduledPreview } from '../../lib/notifications';
import { useTheme } from '../../lib/theme';

export default function NotificationSettings() {
  const { t } = useTranslation();
  const th = useTheme();
  const prefs = useApp((s) => s.settings.notificationPrefs);
  const level = useApp((s) => s.practice?.level ?? 'beginner');
  const [refused, setRefused] = useState(false);
  const [planned, setPlanned] = useState(scheduledPreview().length);
  const save = (p: Partial<NotificationPrefs>) => {
    updateSettings({ notificationPrefs: { ...prefs, ...p } });
    void reschedule().then(setPlanned);
  };
  const toggleDhikr = (v: boolean) => {
    if (!v) return save({ dhikrTimes: [] });
    const prayerPerDay = level === 'beginner' ? 3 : 5;
    if (!canAddDhikrReminder(level, prayerPerDay, prefs.dhikrTimes.length)) {
      setRefused(true);
      return;
    }
    setRefused(false);
    save({ dhikrTimes: ['17:30'] });
  };
  return (
    <Screen testID="screen-s26" gap={space.xl}>
      <TopBar />
      <T v="title">{t('settings.notifications')}</T>
      <Row gap={space.s} wrap>
        <Badge icon="bell" label={t('settings.notifCap', { n: dailyCap(level) })} testID="notif-cap" />
        <Badge tone="gold" icon="clock" label={t('settings.planned', { n: planned })} testID="notif-planned" />
      </Row>
      <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, paddingHorizontal: space.l, paddingVertical: space.s, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, gap: space.xs }}>
        <Toggle testID="notif-enabled" icon="bell" label={t('settings.notifEnabled')} value={prefs.enabled} onChange={(v) => save({ enabled: v })} />
        <Divider inset={48} />
        <Toggle testID="notif-jumuah" icon="prayer" label={t('settings.jumuah')} value={prefs.jumuahReminder} onChange={(v) => save({ jumuahReminder: v })} />
        <Divider inset={48} />
        <Toggle testID="notif-dhikr" icon="beads" label={t('settings.dhikrReminder')} value={prefs.dhikrTimes.length > 0} onChange={toggleDhikr} />
        <Divider inset={48} />
        <Toggle testID="notif-fasting" icon="moon" label={t('settings.fasting')} value={prefs.fastingReminders} onChange={(v) => save({ fastingReminders: v })} />
        <Divider inset={48} />
        <Toggle testID="notif-content" icon="sparkle" label={t('settings.content')} value={!!prefs.contentTime} onChange={(v) => save({ contentTime: v ? '08:00' : null })} />
      </View>
      {refused ? <Notice tone="danger" testID="dhikr-refused">{t('settings.dhikrRefused')}</Notice> : null}
      <Notice icon="info">{t('settings.battery')}</Notice>
    </Screen>
  );
}
