/** S33 — à propos et licences (attributions obligatoires : GeoNames CC BY, Tanzil, polices OFL, adhan MIT, photos Unsplash). */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Hero, Icon, Row, Screen, Section, T, TopBar, Wordmark, space } from '../ui';
import { APP_VERSION } from '../lib/config';
import { useTheme } from '../lib/theme';

export default function About() {
  const { t } = useTranslation();
  const th = useTheme();
  const header = (
    <Hero photo="interior" height={200} top={<TopBar onPhoto />} label={t('about.title')}>
      <Wordmark size={48} onPhoto />
      <T onPhoto v="small" testID="about-version">{t('about.version', { version: APP_VERSION })}</T>
    </Hero>
  );
  return (
    <Screen testID="screen-s33" header={header} gap={space.xl}>
      <Card tone="alt" padding={space.xl}>
        <Icon name="leaf" size={22} color={th.c.primary} />
        <T style={{ fontFamily: th.font.displayItalic, fontSize: 17 * th.scale, lineHeight: 26 * th.scale }}>{t('about.charter')}</T>
      </Card>
      <Section title={t('about.title')}>
        <Card padding={space.xl}>
          {(['geonames', 'tanzil', 'adhan', 'quranApi', 'fonts'] as const).map((k) => (
            <Row key={k} gap={space.s} style={{ alignItems: 'flex-start' }}>
              <Icon name="check" size={14} color={th.c.sage} />
              <T v="small" testID={`about-${k}`} style={{ flex: 1 }}>{t(`about.${k}`)}</T>
            </Row>
          ))}
          <Row gap={space.s} style={{ alignItems: 'flex-start' }}>
            <Icon name="check" size={14} color={th.c.sage} />
            <T v="small" testID="about-photos" style={{ flex: 1 }}>{t('ui.photoCredit')}</T>
          </Row>
        </Card>
      </Section>
    </Screen>
  );
}
