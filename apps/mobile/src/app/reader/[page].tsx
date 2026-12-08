/** Lecteur du Coran (M6) : texte arabe hors ligne, traduction et audio en ligne (E31 / E33), page lue → objectif. */
import React, { useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { QURAN_PAGES, clampPage } from '@irtiqa/core';
import { Appear, Button, IconButton, Notice, Progress, Row, Screen, Skeleton, T, Toggle, TopBar, radius, space } from '../../ui';
import { readPage, useApp } from '../../state/store';
import { DEFAULT_RECITER, TRANSLATION_BY_LOCALE, pageVerses, suras } from '../../lib/quran';
import { api, ApiError } from '../../lib/api';
import { useTheme } from '../../lib/theme';

const stripHtml = (s: string) => s.replace(/<sup[^>]*>.*?<\/sup>/g, '').replace(/<[^>]+>/g, '');

export default function Reader() {
  const { t } = useTranslation();
  const router = useRouter();
  const th = useTheme();
  const params = useLocalSearchParams<{ page: string }>();
  const page = clampPage(Number(params.page) || 1);
  const verses = useMemo(() => pageVerses(page), [page]);
  const read = useApp((s) => (s.reading?.history ? Object.values(s.reading.history).some((p) => p.includes(page)) : false));
  const [showTr, setShowTr] = useState(false);
  const [tr, setTr] = useState<Record<string, string>>({});
  const [trError, setTrError] = useState<string | null>(null);
  const [goal, setGoal] = useState(false);
  const trId = TRANSLATION_BY_LOCALE[th.locale] ?? null;
  const chapters = useMemo(() => [...new Set(verses.map((v) => v.sura))], [verses]);
  const loadingTr = showTr && !trError && Object.keys(tr).length === 0;

  useEffect(() => {
    if (!showTr || !trId) return;
    let alive = true;
    setTrError(null);
    Promise.all(chapters.map(async (c) => [c, (await api.translation(trId, c)).translations] as const))
      .then((res) => {
        if (!alive) return;
        const m: Record<string, string> = {};
        for (const [c, list] of res) list.forEach((x, i) => (m[`${c}:${i + 1}`] = stripHtml(x.text)));
        setTr(m);
      })
      .catch((e: unknown) => alive && setTrError(e instanceof ApiError && e.code !== 'NETWORK' ? t(`errors.${e.code}`, { defaultValue: t('quran.translationUnavailable') }) : t('quran.translationUnavailable')));
    return () => {
      alive = false;
    };
  }, [showTr, trId, chapters, t]);

  const listen = async () => {
    try {
      const a = await api.audio(DEFAULT_RECITER, chapters[0]!);
      if (a.audio_file?.audio_url) await Linking.openURL(a.audio_file.audio_url);
    } catch {
      setTrError(t('errors.QURAN_UPSTREAM_UNAVAILABLE'));
    }
  };

  const suraTitle = suras()[verses[0]!.sura - 1]!;

  return (
    <Screen testID="screen-reader" gap={space.l}>
      <TopBar
        title={th.locale === 'ar' ? suraTitle.name : suraTitle.tname}
        right={<IconButton icon="play" label={t('quran.audio')} testID="listen" onPress={listen} tone="tint" />}
      />
      <View style={{ gap: space.s }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="small" testID="reader-page" style={{ fontFamily: th.font.bold, color: th.c.text }}>{t('quran.page', { n: page })}</T>
          <T v="small">{t('ui.pageOf', { n: page })}</T>
        </Row>
        <Progress value={page / QURAN_PAGES} height={4} />
      </View>
      {trId ? (
        <View style={{ backgroundColor: th.c.surface, borderRadius: radius.l, paddingHorizontal: space.l, paddingVertical: space.xs, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline }}>
          <Toggle testID="toggle-translation" icon="translate" label={t('quran.translation')} value={showTr} onChange={setShowTr} />
        </View>
      ) : null}
      {trError ? <Notice tone="danger" testID="translation-error" icon="globe">{trError}</Notice> : null}

      {/* page « mushaf » : papier chaud, filet doré discret */}
      <View style={{ backgroundColor: th.dark ? '#18241E' : '#FBF6EA', borderRadius: radius.xl, padding: space.xl, gap: space.l, borderWidth: 1, borderColor: th.dark ? '#2C3B33' : '#E8DCC0' }}>
        {verses.map((v) => (
          <React.Fragment key={`${v.sura}:${v.aya}`}>
            {v.aya === 1 ? (
              <View style={{ alignItems: 'center', paddingVertical: space.m, marginVertical: space.xs, borderTopWidth: 1, borderBottomWidth: 1, borderColor: th.c.gold }}>
                <T v="accent" center style={{ fontFamily: th.font.quran, fontSize: 26 * th.scale, lineHeight: 44 * th.scale }}>{suras()[v.sura - 1]!.name}</T>
              </View>
            ) : null}
            <T testID={`verse-${v.sura}-${v.aya}`} selectable style={{ fontFamily: th.font.quran, fontSize: 26 * th.scale, lineHeight: 52 * th.scale, textAlign: 'right', writingDirection: 'rtl' }}>
              {`${v.text} ﴿${v.aya}﴾`}
            </T>
            {showTr && tr[`${v.sura}:${v.aya}`] ? (
              <Appear>
                <T v="muted" style={{ paddingStart: space.m, borderStartWidth: 2, borderStartColor: th.c.sage }}>{`${v.aya}. ${tr[`${v.sura}:${v.aya}`]}`}</T>
              </Appear>
            ) : null}
            {loadingTr && v.aya <= 2 ? <Skeleton height={14} width="80%" /> : null}
          </React.Fragment>
        ))}
      </View>
      <T v="small" center>{t('quran.source')}</T>

      <Button testID="mark-read" kind={read ? 'soft' : 'primary'} icon="check" title={t('quran.markRead')} onPress={() => setGoal(readPage(page))} />
      {goal ? <Notice tone="success" testID="quran-goal">{t('tasbih.goalReached')}</Notice> : null}
      <Row gap={space.m}>
        <Button small kind="secondary" icon="back" testID="prev-page" title={t('quran.prev')} disabled={page <= 1} onPress={() => router.replace(`/reader/${page - 1}`)} grow />
        <Button small kind="secondary" testID="next-page" title={t('quran.next')} disabled={page >= QURAN_PAGES} onPress={() => router.replace(`/reader/${page + 1}`)} grow />
      </Row>
    </Screen>
  );
}
