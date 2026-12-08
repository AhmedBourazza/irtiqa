/** Verrou de « Mes défis » (M4-F5) : PIN 4-6 chiffres avec délai croissant, ou biométrie. Local uniquement. */
import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTranslation } from 'react-i18next';
import { Button, Field, Icon, Screen, T, TopBar, space } from '../../ui';
import { useTheme } from '../../lib/theme';
import { unlockWithBiometrics, unlockWithPin } from './store';

export function LockScreen() {
  const { t } = useTranslation();
  const th = useTheme();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    const r = await unlockWithPin(pin);
    setPin('');
    if (!r.ok) setErr(r.waitMs > 0 ? t('struggles.pinLocked', { s: Math.ceil(r.waitMs / 1000) }) : t('struggles.pinWrong'));
  };
  const bio = async () => {
    if (Platform.OS === 'web') return;
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: t('struggles.unlock') });
    if (r.success) unlockWithBiometrics();
  };
  return (
    <Screen testID="screen-m4-lock" gap={space.xl}>
      <TopBar />
      <View style={{ alignItems: 'center', gap: space.l, paddingVertical: space.x3 }}>
        <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: th.c.deep, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="lock" size={38} color={th.c.onDeep} />
        </View>
        <T v="title" center>{t('struggles.locked')}</T>
        <T v="muted" center>{t('ui.onThisPhone')}</T>
      </View>
      <Field testID="m4-pin" label={t('struggles.pin')} secureTextEntry keyboardType="number-pad" maxLength={6} value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, ''))} error={err} style={{ letterSpacing: 8, textAlign: 'center' }} />
      <Button testID="m4-unlock" icon="lock" title={t('struggles.unlock')} onPress={submit} disabled={pin.length < 4} />
      {Platform.OS !== 'web' ? <Button kind="secondary" icon="shield" title="Face ID / Touch ID" onPress={bio} /> : null}
    </Screen>
  );
}
