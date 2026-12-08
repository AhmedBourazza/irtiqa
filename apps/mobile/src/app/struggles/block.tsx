/** Guide « Bloquer les sites 18+ » (MOD-07, local) : iPhone (Temps d'écran), Android (DNS privé filtrant), réseaux et Google. */
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, Card, Icon, Notice, Row, Screen, Segmented, T, TopBar, radius, space } from '../../ui';
import { toggleProgramTask, useM4 } from '../../features/struggles/store';
import { useTheme } from '../../lib/theme';

/** Filtre familial Cloudflare (malveillance + contenus adultes), DNS-over-TLS. */
const FAMILY_DNS = 'family.cloudflare-dns.com';
type Tab = 'ios' | 'android' | 'social';
const STEPS: Record<Tab, string[]> = { ios: ['ios1', 'ios2', 'ios3', 'ios4'], android: ['android1', 'android2', 'android3', 'android4'], social: ['social1', 'social2', 'social3'] };

export default function BlockGuide() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const program = useM4((s) => s.programs.find((p) => p.struggle_id === id));
  const [tab, setTab] = useState<Tab>('ios');
  const markDone = () => {
    if (id && program) {
      const task = tab === 'social' ? 'feed' : 'block';
      if (!program.tasks_done.includes(task)) toggleProgramTask(id, task);
    }
    router.back();
  };
  return (
    <Screen testID="screen-block" gap={space.xl}>
      <TopBar onBack={() => router.back()} />
      <T v="display">{t('block.title')}</T>
      <T>{t('block.lead')}</T>
      <Segmented
        testIDPrefix="block-tab-"
        value={tab}
        onChange={setTab}
        options={[{ key: 'ios', label: t('block.ios') }, { key: 'android', label: t('block.android') }, { key: 'social', label: t('block.social') }]}
      />
      <Card padding={space.xl} testID={`block-${tab}`}>
        <View style={{ gap: space.l }}>
          {STEPS[tab].map((k, i) => (
            <Row key={k} gap={space.m} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: th.c.primary, alignItems: 'center', justifyContent: 'center' }}>
                <T v="small" color={th.c.onPrimary} style={{ fontFamily: th.font.bold }}>{String(i + 1)}</T>
              </View>
              <View style={{ flex: 1, gap: space.s }}>
                <T>{t(`block.${k}`)}</T>
                {k === 'android2' ? (
                  <View style={{ backgroundColor: th.c.surfaceAlt, borderRadius: radius.s, padding: space.m }}>
                    <Text selectable testID="block-dns" style={{ color: th.c.text, fontFamily: th.font.bold, fontSize: 16 * th.scale, writingDirection: 'ltr', textAlign: 'left' }}>{FAMILY_DNS}</Text>
                  </View>
                ) : null}
              </View>
            </Row>
          ))}
        </View>
      </Card>
      <Notice icon="info">{t('block.honest')}</Notice>
      <Row gap={space.s} style={{ alignItems: 'flex-start' }}>
        <Icon name="shield" size={16} color={th.c.textMuted} />
        <T v="small" style={{ flex: 1 }}>{t('program.task.code.body')}</T>
      </Row>
      <Button testID="block-done" icon="check" title={t('block.done')} onPress={markDone} />
    </Screen>
  );
}
