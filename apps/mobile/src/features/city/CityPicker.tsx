/** S04 — recherche de ville hors ligne (GeoNames, M2-F1). Partagé entre l'onboarding et les paramètres prière. */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { City } from '@irtiqa/content';
import { EmptyState, Field, Icon, Row, T, TopBar, radius, space } from '../../ui';
import { searchCities } from '../../lib/cities';
import { useTheme } from '../../lib/theme';

export function CityPicker({ onPick }: { onPick: (c: City) => void }) {
  const { t } = useTranslation();
  const th = useTheme();
  const [q, setQ] = useState('');
  const results = useMemo(() => searchCities(q, 25), [q]);
  return (
    <>
      <TopBar />
      <T v="title">{t('onboarding.city.title')}</T>
      <Field testID="city-search" icon="search" label={t('onboarding.city.search')} value={q} onChangeText={setQ} autoFocus autoCorrect={false} />
      <T v="small">{t('onboarding.city.hint')}</T>
      {q.trim().length >= 2 && results.length === 0 ? <EmptyState icon="pin" title={t('onboarding.city.noResult')} /> : null}
      {results.length ? (
        <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, overflow: 'hidden' }}>
          {results.map((c, i) => (
            <Pressable key={c.id} testID={`city-${c.id}`} onPress={() => onPick(c)} accessibilityRole="button" accessibilityLabel={c.name} style={({ pressed }) => ({ backgroundColor: pressed ? th.c.surfaceAlt : 'transparent' })}>
              <Row gap={space.m} style={{ paddingHorizontal: space.l, paddingVertical: space.m, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: th.c.hairline }}>
                <Icon name="pin" size={18} color={th.c.primary} />
                <View style={{ flex: 1 }}>
                  <T>{th.locale === 'ar' && c.arabicName ? c.arabicName : c.name}</T>
                  <T v="small">{`${c.country} · ${c.timezone}`}</T>
                </View>
                <Icon name="chevron" size={16} color={th.c.textMuted} flipRtl />
              </Row>
            </Pressable>
          ))}
        </View>
      ) : null}
    </>
  );
}

export const cityLabel = (c: { name: string; arabicName: string | null }, locale: string): string => (locale === 'ar' && c.arabicName ? c.arabicName : c.name);
