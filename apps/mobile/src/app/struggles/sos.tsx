/** SOS envie (MOD-07, local) : « surfer la vague » 10 minutes, actions concrètes, victoire comptée. */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Appear, Button, Card, Icon, PressScale, Ring, Row, Screen, T, TopBar, radius, space } from '../../ui';
import { addWin, toggleProgramTask, useM4 } from '../../features/struggles/store';
import { useTheme } from '../../lib/theme';

const TOTAL = 10 * 60;
const STEPS = ['s1', 's2', 's3', 's4', 's5', 's6'] as const;

export default function Sos() {
  const { t } = useTranslation();
  const th = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const program = useM4((s) => s.programs.find((p) => p.struggle_id === id));
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const [checked, setChecked] = useState<string[]>([]);
  const [won, setWon] = useState(false);

  useEffect(() => {
    if (startedAt === null || won) return;
    const h = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(h);
  }, [startedAt, won]);

  const elapsed = startedAt === null ? 0 : Math.min(TOTAL, Math.floor((Date.now() - startedAt) / 1000));
  void tick;
  const left = TOTAL - elapsed;
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  const win = () => {
    if (id && program) {
      addWin(id);
      if (!program.tasks_done.includes('sos')) toggleProgramTask(id, 'sos');
    }
    setWon(true);
  };

  return (
    <Screen testID="screen-sos" gap={space.xl}>
      <TopBar onBack={() => router.back()} />
      <T v="display">{t('sos.title')}</T>
      <T>{t('sos.lead')}</T>

      <View style={{ alignItems: 'center', paddingVertical: space.m }}>
        <Ring value={elapsed / TOTAL} size={200} stroke={12} color={th.c.primary}>
          <T v="display" center testID="sos-timer" style={{ fontSize: 44 * th.scale, lineHeight: 50 * th.scale }}>{mmss}</T>
          {startedAt !== null && !won ? <T v="small" center>{t('sos.left', { t: mmss })}</T> : null}
        </Ring>
      </View>

      {won ? (
        <Appear>
          <Card tone="prayer" padding={space.xl} testID="sos-won">
            <Icon name="sparkle" size={26} color={th.c.primary} />
            <T v="h1">{t('sos.done')}</T>
            <T>{t('sos.doneMsg')}</T>
          </Card>
        </Appear>
      ) : startedAt === null ? (
        <Button testID="sos-start" icon="play" title={t('sos.start')} onPress={() => setStartedAt(Date.now())} />
      ) : null}

      <View style={{ gap: space.s }}>
        {STEPS.map((k, i) => {
          const on = checked.includes(k);
          return (
            <PressScale key={k} testID={`sos-${k}`} role="checkbox" selected={on} label={t(`sos.${k}`)} onPress={() => setChecked((c) => (on ? c.filter((x) => x !== k) : [...c, k]))}>
              <Row gap={space.m} style={{ backgroundColor: on ? th.c.tintPrayer : th.c.surface, borderRadius: radius.l, padding: space.l }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: on ? th.c.primary : th.c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <Icon name="check" size={18} color={th.c.onPrimary} stroke={2.5} /> : <T v="small" style={{ fontFamily: th.font.bold }}>{String(i + 1)}</T>}
                </View>
                <T style={{ flex: 1, fontFamily: th.font.medium }}>{t(`sos.${k}`)}</T>
              </Row>
            </PressScale>
          );
        })}
      </View>

      {!won ? <Button testID="sos-held" kind={startedAt === null ? 'secondary' : 'primary'} icon="check" title={t('sos.done')} onPress={win} /> : null}
      <Button kind="ghost" icon="lifebuoy" title={t('struggles.needHelp')} onPress={() => router.push('/help')} />
    </Screen>
  );
}
