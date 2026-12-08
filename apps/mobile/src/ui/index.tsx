/**
 * Design System Irtiqa v2 (M11-F3 / F4).
 * - Palette AA testée (`@irtiqa/content/palette`), taille du texte 80 à 200 %, RTL, cibles tactiles ≥ 44 px.
 * - Composants variés pour éviter la répétition de cartes : héros photo, sections, groupes de liste, anneaux,
 *   tuiles, bandeaux, états vides / chargement / erreur.
 * - Micro-interactions discrètes : apparition des écrans, pression des boutons, progression animée.
 * Aucune logique métier ici.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ImageStyle,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../lib/theme';
import { Icon, type IconName } from './icons';
import { PHOTOS, PHOTO_RATIO, type PhotoKey } from './media';
import { crossEnd, crossStart, isolateNumbers, rowDir, textStart } from './direction';
import { duration, layout, nativeDriver, radius, shadow, space, type as typeScale } from './tokens';

export { Icon, type IconName } from './icons';
export { PHOTOS, PHOTO_RATIO, photoForPrayer, type PhotoKey } from './media';
export * from './tokens';
export * from './direction';
export { LogoMark, Wordmark } from './Logo';
export { Confetti } from './Confetti';

/* ───────────────────────────── Texte ───────────────────────────── */


type Variant = 'display' | 'title' | 'h1' | 'h2' | 'body' | 'callout' | 'muted' | 'small' | 'eyebrow' | 'accent' | 'danger';

export function T({
  children, v = 'body', style, center, testID, numberOfLines, selectable, color, onPhoto,
}: {
  children: React.ReactNode; v?: Variant; style?: StyleProp<TextStyle>; center?: boolean; testID?: string; numberOfLines?: number;
  selectable?: boolean; color?: string; onPhoto?: boolean;
}) {
  const th = useTheme();
  const key = v === 'muted' ? 'callout' : v === 'accent' ? 'body' : v === 'danger' ? 'callout' : v;
  const ts = typeScale[key];
  const size = ts.size * th.scale;
  const header = v === 'display' || v === 'title' || v === 'h1' || v === 'h2';
  const family =
    v === 'display' || v === 'title' || v === 'h1' ? th.font.display : v === 'h2' || v === 'eyebrow' ? th.font.bold : v === 'accent' ? th.font.medium : th.font.regular;
  const base = onPhoto ? (v === 'muted' || v === 'small' || v === 'eyebrow' ? 'rgba(255,255,255,0.82)' : '#FFFFFF') : undefined;
  const tone =
    color ?? base ?? (v === 'muted' || v === 'small' ? th.c.textMuted : v === 'eyebrow' ? th.c.primary : v === 'accent' ? th.c.accent : v === 'danger' ? th.c.danger : th.c.text);
  const content = typeof children === 'string' ? isolateNumbers(children, th.rtl) : Array.isArray(children) ? children.map((c) => (typeof c === 'string' ? isolateNumbers(c, th.rtl) : c)) : children;
  return (
    <Text
      testID={testID}
      numberOfLines={numberOfLines}
      selectable={selectable}
      accessibilityRole={header ? 'header' : 'text'}
      style={[
        {
          color: tone,
          fontSize: size,
          lineHeight: size * (th.locale === 'ar' ? Math.max(ts.line, 1.5) : ts.line),
          fontFamily: family,
          textAlign: center ? 'center' : textStart(th.rtl),
          writingDirection: th.rtl ? 'rtl' : 'ltr',
        },
        v === 'eyebrow' && th.locale !== 'ar' ? { letterSpacing: 0.2 } : null,
        (v === 'display' || v === 'title') && th.locale !== 'ar' ? { letterSpacing: -0.8 } : null,
        v === 'h1' && th.locale !== 'ar' ? { letterSpacing: -0.4 } : null,
        style,
      ]}
    >
      {content}
    </Text>
  );
}

/* ───────────────────────────── Mise en page ───────────────────────────── */

/** Apparition douce (opacité + léger glissement) à l'arrivée d'un écran ou d'une section. */
export function Appear({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: duration.slow, delay, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start();
  }, [a, delay]);
  return (
    <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>
  );
}

/**
 * Écran standard : zone sûre, défilement, largeur de lecture limitée sur tablette.
 * `header` est rendu pleine largeur (héros photo) avant le contenu ; `tabbed` réserve la place de la barre d'onglets.
 */
export function Screen({
  children, scroll = true, testID, padded = true, header, tabbed = false, gap = space.l, edges,
}: {
  children: React.ReactNode; scroll?: boolean; testID?: string; padded?: boolean; header?: React.ReactNode; tabbed?: boolean; gap?: number;
  edges?: ('top' | 'left' | 'right' | 'bottom')[];
}) {
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = (tabbed ? layout.tabBarHeight + layout.tabBarInset * 2 : space.x3) + insets.bottom;
  const inner = (
    <View style={[{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap }, padded && { paddingHorizontal: layout.gutter, paddingTop: header ? space.xl : space.s }]}>
      {children}
    </View>
  );
  const body = (
    <>
      {header}
      <Appear>{inner}</Appear>
    </>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: th.c.background }} edges={edges ?? (header ? ['left', 'right'] : ['top', 'left', 'right'])} testID={testID}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: bottom }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingBottom: bottom }}>{body}</View>
      )}
    </SafeAreaView>
  );
}

/** Barre supérieure des écrans secondaires : retour rond, titre court, action facultative. */
export function TopBar({ title, right, onBack, onPhoto, testID }: { title?: string; right?: React.ReactNode; onBack?: () => void; onPhoto?: boolean; testID?: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between', minHeight: 48 }}>
      <IconButton testID={testID ?? 'back'} icon="back" label={t('common.back')} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} glass={onPhoto} />
      {title ? <T v="h2" numberOfLines={1} onPhoto={onPhoto} style={{ flex: 1, textAlign: 'center' }}>{title}</T> : <View style={{ flex: 1 }} />}
      <View style={{ minWidth: 44, alignItems: crossEnd(th.rtl) }}>{right}</View>
    </Row>
  );
}

/** Photo plein cadre (couvre son conteneur ; fondu à l'apparition). */
/**
 * Photo plein cadre (mode « cover »). `focus` (0 = bord gauche, 1 = bord droit) choisit la partie gardée
 * quand l'image est plus large que le cadre ; par défaut, centrée.
 */
export function Photo({ photo, label, focus }: { photo: PhotoKey; label?: string; focus?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: duration.slow, useNativeDriver: nativeDriver }).start();
  }, [a, photo]);
  let imgStyle: ImageStyle = { width: '100%', height: '100%' };
  if (focus !== undefined && box) {
    const r = PHOTO_RATIO[photo] ?? 1.5;
    const w = Math.max(box.w, box.h * r);
    const h = w / r;
    imgStyle = { position: 'absolute', width: w, height: h, left: -(w - box.w) * focus, top: -(h - box.h) / 2 };
  }
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: a, overflow: 'hidden' }]} onLayout={focus !== undefined ? (e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }) : undefined}>
      <Image
        source={PHOTOS[photo]}
        resizeMode="cover"
        style={imgStyle}
        accessible={!!label}
        accessibilityRole={label ? 'image' : undefined}
        accessibilityLabel={label}
      />
    </Animated.View>
  );
}

/**
 * Héros photographique : image pleine largeur, voile dégradé pour la lisibilité (texte blanc ≥ 4.5:1 sur le bas du voile),
 * coins inférieurs arrondis. Le contenu est posé en bas.
 */
export function Hero({
  photo, height = 300, children, top, testID, label, overlay = 'bottom', rounded = true, overlap = 0, focus,
}: {
  photo: PhotoKey; focus?: number; height?: number; children?: React.ReactNode; top?: React.ReactNode; testID?: string; label?: string; overlay?: 'bottom' | 'full'; rounded?: boolean;
  /** Hauteur recouverte par une carte flottante sous le héros : le texte remonte d'autant. */
  overlap?: number;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const h = height + overlap + insets.top + (width > 700 ? 40 : 0);
  return (
    <View testID={testID} style={{ height: h, borderBottomLeftRadius: rounded ? radius.xl : 0, borderBottomRightRadius: rounded ? radius.xl : 0, overflow: 'hidden', backgroundColor: '#16362A' }}>
      <Photo photo={photo} label={label} focus={focus} />
      <LinearGradient
        colors={overlay === 'full' ? ['rgba(8,20,15,0.55)', 'rgba(8,20,15,0.45)', 'rgba(8,20,15,0.85)'] : ['rgba(8,20,15,0.45)', 'rgba(8,20,15,0.05)', 'rgba(8,20,15,0.88)']}
        locations={[0, 0.38, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={{ flex: 1, paddingTop: insets.top + space.s, paddingHorizontal: layout.gutter, paddingBottom: space.xxl + overlap, justifyContent: 'space-between', width: '100%', maxWidth: layout.maxWidth + layout.gutter * 2, alignSelf: 'center' }}>
        <View>{top}</View>
        <View style={{ gap: space.xs }}>{children}</View>
      </View>
    </View>
  );
}

/** Bandeau photo compact (en-tête d'écran secondaire, tuile d'inspiration). */
export function PhotoBand({ photo, height = 150, children, style, onPress, testID, label, strong }: { photo: PhotoKey; height?: number; children?: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string; label?: string; strong?: boolean }) {
  const th = useTheme();
  const content = (
    <View style={[{ height, borderRadius: radius.l, overflow: 'hidden', backgroundColor: th.c.deep }, shadow(1, th.dark), style]}>
      <Photo photo={photo} />
      <LinearGradient colors={strong ? ['rgba(8,20,15,0.55)', 'rgba(8,20,15,0.92)'] : ['rgba(8,20,15,0.05)', 'rgba(8,20,15,0.82)']} locations={strong ? [0, 0.7] : [0.25, 1]} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1, justifyContent: 'flex-end', padding: space.l, gap: 2 }}>{children}</View>
    </View>
  );
  return onPress ? <PressScale onPress={onPress} testID={testID} label={label}>{content}</PressScale> : <View testID={testID}>{content}</View>;
}

/** Section : titre (sur-titre ou h2) + action facultative, puis contenu. */
export function Section({ title, eyebrow, action, children, testID, style }: { title?: string; eyebrow?: string; action?: { label: string; onPress: () => void; testID?: string }; children: React.ReactNode; testID?: string; style?: StyleProp<ViewStyle> }) {
  const th = useTheme();
  return (
    <View testID={testID} style={[{ gap: space.m }, style]}>
      {title || eyebrow ? (
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View style={{ flex: 1, gap: 2 }}>
            {eyebrow ? <T v="eyebrow">{eyebrow}</T> : null}
            {title ? <T v="h1" style={{ fontFamily: th.font.display }}>{title}</T> : null}
          </View>
          {action ? (
            <Pressable testID={action.testID} onPress={action.onPress} accessibilityRole="button" hitSlop={10} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T v="accent" style={{ fontSize: 14 * th.scale, color: th.c.primary }}>{action.label}</T>
            </Pressable>
          ) : null}
        </Row>
      ) : null}
      {children}
    </View>
  );
}

export function Row({ children, style, wrap, gap = space.s, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; wrap?: boolean; gap?: number; testID?: string }) {
  const th = useTheme();
  return <View testID={testID} style={[{ flexDirection: rowDir(th.rtl), alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

/* ───────────────────────────── Surfaces ───────────────────────────── */

/** Retour tactile commun : légère réduction d'échelle à l'appui. */
export function PressScale({ children, onPress, onLongPress, testID, label, hint, role = 'button', style, disabled, selected, outerStyle }: {
  children: React.ReactNode; onPress?: () => void; onLongPress?: () => void; testID?: string; label?: string; hint?: string;
  role?: 'button' | 'radio' | 'link' | 'checkbox'; style?: StyleProp<ViewStyle>; disabled?: boolean; selected?: boolean; outerStyle?: StyleProp<ViewStyle>;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: nativeDriver, speed: 40, bounciness: 4 }).start();
  return (
    <Pressable
      testID={testID}
      onPress={disabled ? undefined : onPress}
      onLongPress={onLongPress}
      onPressIn={() => to(0.975)}
      onPressOut={() => to(1)}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, selected: role === 'radio' ? !!selected : undefined, checked: role === 'radio' || role === 'checkbox' ? !!selected : undefined }}
      aria-disabled={!!disabled}
      aria-checked={role === 'radio' || role === 'checkbox' ? !!selected : undefined}
      aria-selected={role === 'radio' ? !!selected : undefined}
      style={outerStyle}
    >
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

type CardTone = 'surface' | 'alt' | 'outline' | 'deep' | 'tint' | 'prayer' | 'dhikr' | 'quran' | 'goal';

export function Card({ children, style, testID, onPress, label, tone = 'surface', padding = space.l }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string; onPress?: () => void; label?: string; tone?: CardTone; padding?: number }) {
  const th = useTheme();
  const bg = { surface: th.c.surface, alt: th.c.surfaceAlt, outline: 'transparent', deep: th.c.deep, tint: th.c.chip, prayer: th.c.tintPrayer, dhikr: th.c.tintDhikr, quran: th.c.tintQuran, goal: th.c.tintGoal }[tone];
  const body = (
    <View
      style={[
        { borderRadius: radius.l, padding, gap: space.s, backgroundColor: bg },
        tone === 'outline' ? { borderWidth: 1, borderColor: th.c.hairline } : tone === 'surface' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline } : null,
        tone === 'surface' ? shadow(1, th.dark) : null,
        style,
      ]}
    >
      {children}
    </View>
  );
  if (!onPress) return <View testID={testID}>{body}</View>;
  return <PressScale testID={testID} onPress={onPress} label={label}>{body}</PressScale>;
}

/* ───────────────────────────── Actions ───────────────────────────── */

export function Button({
  title, onPress, kind = 'primary', disabled, testID, small, loading, icon, style, grow,
}: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'soft' | 'light'; disabled?: boolean; testID?: string; small?: boolean; loading?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
  /** Occupe la place disponible dans une rangée. */
  grow?: boolean;
}) {
  const th = useTheme();
  const bg = { primary: th.c.primary, danger: th.c.danger, secondary: 'transparent', ghost: 'transparent', soft: th.c.chip, light: '#FFFFFF' }[kind];
  const fg = { primary: th.c.onPrimary, danger: th.dark ? th.c.background : '#FFFFFF', secondary: th.c.primary, ghost: th.c.primary, soft: th.c.onChip, light: '#16362A' }[kind];
  const border = kind === 'secondary' ? th.c.primary : 'transparent';
  return (
    <PressScale testID={testID} onPress={disabled || loading ? undefined : onPress} label={title} disabled={disabled} outerStyle={grow ? { flex: 1 } : undefined}>
      <View
        style={[
          styles.button,
          small ? { minHeight: 44, paddingVertical: space.s, paddingHorizontal: space.l } : null,
          { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : 1 },
          kind === 'primary' && !disabled ? shadow(1, th.dark) : null,
          style,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <Row gap={space.s} style={{ justifyContent: 'center' }}>
            {icon ? <Icon name={icon} size={small ? 18 : 20} color={fg} flipRtl /> : null}
            <Text style={{ color: fg, fontSize: (small ? 15 : 17) * th.scale, fontFamily: th.font.display, textAlign: 'center' }}>{title}</Text>
          </Row>
        )}
      </View>
    </PressScale>
  );
}

/** Bouton rond à icône (retour, réglages, actions sur photo). `glass` : verre dépoli sur photo. */
export function IconButton({ icon, label, onPress, testID, glass, size = 44, tone = 'surface' }: { icon: IconName; label: string; onPress: () => void; testID?: string; glass?: boolean; size?: number; tone?: 'surface' | 'primary' | 'tint' }) {
  const th = useTheme();
  const bg = glass ? 'rgba(12,20,17,0.42)' : tone === 'primary' ? th.c.primary : tone === 'tint' ? th.c.chip : th.c.surface;
  const fg = glass ? '#FFFFFF' : tone === 'primary' ? th.c.onPrimary : tone === 'tint' ? th.c.onChip : th.c.text;
  return (
    <PressScale testID={testID} onPress={onPress} label={label}>
      <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }, glass ? { borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)' } : tone === 'surface' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline } : null]}>
        <Icon name={icon} size={size * 0.48} color={fg} flipRtl />
      </View>
    </PressScale>
  );
}

/** Tuile d'accès rapide : pastille ronde + libellé court (variée des cartes rectangulaires). */
export function ShortcutTile({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const th = useTheme();
  return (
    <PressScale testID={testID} onPress={onPress} label={label} style={{ alignItems: 'center', gap: space.s, width: 76 }}>
      <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: th.c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, ...shadow(1, th.dark) }}>
        <Icon name={icon} size={24} color={th.c.primary} />
      </View>
      <T v="small" center numberOfLines={2} style={{ color: th.c.text }}>{label}</T>
    </PressScale>
  );
}

export function Chip({ label, selected, onPress, testID, icon }: { label: string; selected?: boolean; onPress?: () => void; testID?: string; icon?: IconName }) {
  const th = useTheme();
  return (
    <PressScale testID={testID} onPress={onPress} role="radio" selected={!!selected} label={label}>
      <View style={[styles.chip, { backgroundColor: selected ? th.c.primary : th.c.surfaceAlt, borderColor: selected ? th.c.primary : th.c.surfaceAlt }]}>
        <Row gap={6}>
          {icon ? <Icon name={icon} size={16} color={selected ? th.c.onPrimary : th.c.primary} /> : selected ? <Icon name="check" size={15} color={th.c.onPrimary} stroke={2.2} /> : null}
          <Text style={{ color: selected ? th.c.onPrimary : th.c.text, fontSize: 15 * th.scale, fontFamily: selected ? th.font.bold : th.font.medium }}>{label}</Text>
        </Row>
      </View>
    </PressScale>
  );
}

/** Choix exclusif sur une piste (2 à 4 options courtes). */
export function Segmented<K extends string>({ options, value, onChange, testIDPrefix }: { options: { key: K; label: string; icon?: IconName }[]; value: K; onChange: (k: K) => void; testIDPrefix: string }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: rowDir(th.rtl), backgroundColor: th.c.surfaceAlt, borderRadius: radius.pill, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const sel = o.key === value;
        return (
          <Pressable key={o.key} testID={`${testIDPrefix}${o.key}`} onPress={() => onChange(o.key)} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ selected: sel, checked: sel }} style={{ flex: 1 }}>
            <View style={[{ minHeight: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s, flexDirection: rowDir(th.rtl), gap: 6 }, sel ? { backgroundColor: th.c.surface, ...shadow(1, th.dark) } : null]}>
              {o.icon ? <Icon name={o.icon} size={16} color={sel ? th.c.primary : th.c.textMuted} /> : null}
              <Text numberOfLines={1} style={{ color: sel ? th.c.text : th.c.textMuted, fontFamily: sel ? th.font.bold : th.font.regular, fontSize: 14 * th.scale }}>{o.label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ───────────────────────────── Formulaires ───────────────────────────── */

export function Field(props: TextInputProps & { label: string; testID?: string; error?: string | null; icon?: IconName }) {
  const th = useTheme();
  const { label, error, style, icon, ...rest } = props;
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T v="small" style={{ color: th.c.textMuted, fontFamily: th.font.medium }}>{label}</T>
      <View style={[styles.input, { borderColor: error ? th.c.danger : focus ? th.c.primary : th.c.border, backgroundColor: th.c.surface, flexDirection: rowDir(th.rtl) }]}>
        {icon ? <Icon name={icon} size={18} color={th.c.textMuted} /> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={th.c.textMuted}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          {...rest}
          style={[{ flex: 1, minHeight: 48, color: th.c.text, fontSize: 16 * th.scale, textAlign: textStart(th.rtl), fontFamily: th.font.regular, outlineStyle: 'none' } as unknown as TextStyle, style]}
        />
      </View>
      {error ? (
        <Row gap={6}>
          <Icon name="info" size={16} color={th.c.danger} />
          <T v="danger" style={{ flex: 1 }}>{error}</T>
        </Row>
      ) : null}
    </View>
  );
}

export function Toggle({ label, value, onChange, hint, testID, disabled, icon }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string; testID?: string; disabled?: boolean; icon?: IconName }) {
  const th = useTheme();
  return (
    <View style={{ gap: 4, paddingVertical: space.xs, opacity: disabled ? 0.55 : 1 }}>
      <Row gap={space.m} style={{ justifyContent: 'space-between' }}>
        {icon ? <IconBadge icon={icon} /> : null}
        <View style={{ flex: 1 }}>
          <T>{label}</T>
        </View>
        <Switch testID={testID} accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: th.c.primary, false: th.c.hairline }} thumbColor={th.dark ? '#F1EBDD' : '#FFFFFF'} {...({ activeThumbColor: '#FFFFFF' } as object)} />
      </Row>
      {hint ? <T v="small" style={icon ? { paddingStart: 48 } : undefined}>{hint}</T> : null}
    </View>
  );
}

/* ───────────────────────────── Progression ───────────────────────────── */

export function Progress({ value, testID, color, height = 8, onPhoto }: { value: number; testID?: string; color?: string; height?: number; onPhoto?: boolean }) {
  const th = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: pct, duration: duration.ring, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [a, pct]);
  return (
    <View testID={testID} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }} style={{ height, borderRadius: height / 2, backgroundColor: onPhoto ? 'rgba(255,255,255,0.22)' : th.c.surfaceAlt, overflow: 'hidden' }}>
      <Animated.View style={{ width: a.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), height: '100%', borderRadius: height / 2, backgroundColor: color ?? (onPhoto ? '#FFFFFF' : th.c.primary) }} />
    </View>
  );
}

/** Anneau de progression animé (objectifs du jour). Le contenu central est libre. */
export function Ring({ value, size = 76, stroke = 9, color, track, children, testID, label }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode; testID?: string; label?: string }) {
  const th = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  // animation pilotée en JS (un Circle animé n'est pas pris en charge proprement sur le web)
  const a = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = a.addListener(({ value: v }) => setShown(v));
    Animated.timing(a, { toValue: pct, duration: duration.ring, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => a.removeListener(id);
  }, [a, pct]);
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? th.c.surfaceAlt} strokeWidth={stroke} fill="none" />
        {shown > 0.001 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color ?? th.c.primary}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - shown)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

/**
 * Tuile pastel « univers » (prière, dhikr, Coran, objectif) : icône, gros chiffre, libellé, mini-barre.
 * Remplace les anneaux fins par des blocs colorés plus ludiques.
 */
export function Tile({ tone, icon, value, label, progress, onPress, testID, a11y }: { tone: 'prayer' | 'dhikr' | 'quran' | 'goal'; icon: IconName; value: string; label: string; progress: number; onPress?: () => void; testID?: string; a11y?: string }) {
  const th = useTheme();
  const bg = { prayer: th.c.tintPrayer, dhikr: th.c.tintDhikr, quran: th.c.tintQuran, goal: th.c.tintGoal }[tone];
  const ink = th.dark ? { prayer: '#4CF0A8', dhikr: '#B9A8FF', quran: '#FFCB5C', goal: '#FF9F7A' }[tone] : { prayer: '#0A7350', dhikr: '#5B45C2', quran: '#8A5300', goal: '#9E3A12' }[tone];
  const body = (
    <View style={{ backgroundColor: bg, borderRadius: radius.l, padding: space.l, gap: space.s, minHeight: 128 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: th.dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={19} color={ink} stroke={2} />
        </View>
        {progress >= 1 ? <Icon name="check" size={20} color={ink} stroke={2.6} /> : null}
      </Row>
      <T style={{ fontFamily: th.font.heavy, fontSize: 26 * th.scale, lineHeight: 30 * th.scale }}>{value}</T>
      <T v="small" style={{ color: th.c.text, fontFamily: th.font.medium }}>{label}</T>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: th.dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.8)', overflow: 'hidden' }}>
        <View style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`, height: '100%', borderRadius: 3, backgroundColor: ink }} />
      </View>
    </View>
  );
  return onPress ? <PressScale testID={testID} onPress={onPress} label={a11y ?? `${label} ${value}`} outerStyle={{ flex: 1 }}>{body}</PressScale> : <View testID={testID} style={{ flex: 1 }}>{body}</View>;
}

/* ───────────────────────────── Listes ───────────────────────────── */

export function Divider({ inset = 0 }: { inset?: number }) {
  const th = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: th.c.hairline, marginStart: inset }} />;
}

/** Pastille d'icône teintée (listes, réglages). */
export function IconBadge({ icon, tone = 'tint', size = 36 }: { icon: IconName; tone?: 'tint' | 'danger' | 'gold' | 'deep'; size?: number }) {
  const th = useTheme();
  const bg = { tint: th.c.chip, danger: th.c.dangerSoft, gold: th.dark ? '#3A3220' : '#F3EAD4', deep: th.c.deep }[tone];
  const fg = { tint: th.c.primary, danger: th.c.danger, gold: th.c.accent, deep: th.c.onDeep }[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.52} color={fg} />
    </View>
  );
}

/** Groupe de lignes sur une même surface (style réglages), séparateurs fins. */
export function ListGroup({ children, testID }: { children: React.ReactNode; testID?: string }) {
  const th = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View testID={testID} style={{ backgroundColor: th.c.surface, borderRadius: radius.l, borderWidth: StyleSheet.hairlineWidth, borderColor: th.c.hairline, paddingHorizontal: space.l, ...shadow(1, th.dark) }}>
      {items.map((child, i) => (
        <React.Fragment key={i}>
          {i > 0 ? <Divider inset={48} /> : null}
          {child}
        </React.Fragment>
      ))}
    </View>
  );
}

export function LinkRow({ label, onPress, testID, danger, icon, value, hint }: { label: string; onPress: () => void; testID?: string; danger?: boolean; icon?: IconName; value?: string; hint?: string }) {
  const th = useTheme();
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label} style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.6 : 1, flexDirection: rowDir(th.rtl) }]}>
      {icon ? <IconBadge icon={icon} tone={danger ? 'danger' : 'tint'} /> : null}
      <View style={{ flex: 1, gap: 1 }}>
        <T v={danger ? 'danger' : 'body'} style={danger ? { fontSize: 16 * th.scale } : undefined}>{label}</T>
        {hint ? <T v="small">{hint}</T> : null}
      </View>
      {value ? <T v="muted" numberOfLines={1} style={{ maxWidth: '45%' }}>{value}</T> : null}
      <Icon name="chevron" size={18} color={th.c.textMuted} flipRtl />
    </Pressable>
  );
}

/* ───────────────────────────── États ───────────────────────────── */

export function Badge({ label, tone = 'tint', testID, icon }: { label: string; tone?: 'tint' | 'gold' | 'danger' | 'photo'; testID?: string; icon?: IconName }) {
  const th = useTheme();
  const bg = { tint: th.c.chip, gold: th.dark ? '#3A3220' : '#F3EAD4', danger: th.c.dangerSoft, photo: 'rgba(255,255,255,0.18)' }[tone];
  const fg = { tint: th.c.onChip, gold: th.c.accent, danger: th.c.danger, photo: '#FFFFFF' }[tone];
  return (
    <View testID={testID} style={{ alignSelf: crossStart(th.rtl), flexDirection: rowDir(th.rtl), alignItems: 'center', gap: 4, backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
      {icon ? <Icon name={icon} size={13} color={fg} stroke={2} /> : null}
      <Text style={{ color: fg, fontSize: 12.5 * th.scale, fontFamily: th.font.medium }}>{label}</Text>
    </View>
  );
}

/** Bandeau de message : information, succès, avertissement ou erreur — icône + texte, jamais de couleur seule. */
export function Notice({ children, tone = 'info', testID, icon }: { children: React.ReactNode; tone?: 'info' | 'success' | 'danger' | 'gold'; testID?: string; icon?: IconName }) {
  const th = useTheme();
  const bg = { info: th.c.chip, success: th.c.chip, danger: th.c.dangerSoft, gold: th.dark ? '#2E281A' : '#F5EDDA' }[tone];
  const fg = { info: th.c.onChip, success: th.c.success, danger: th.c.danger, gold: th.c.accent }[tone];
  const ic: IconName = icon ?? { info: 'info', success: 'check', danger: 'info', gold: 'sparkle' }[tone] as IconName;
  return (
    <View testID={testID} style={{ flexDirection: rowDir(th.rtl), gap: space.m, backgroundColor: bg, borderRadius: radius.m, padding: space.l, alignItems: 'flex-start' }}>
      <Icon name={ic} size={20} color={fg} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <T color={tone === 'info' ? th.c.onChip : fg}>{children}</T> : children}</View>
    </View>
  );
}

export function EmptyState({ icon, title, body, action, testID }: { icon: IconName; title: string; body?: string; action?: React.ReactNode; testID?: string }) {
  const th = useTheme();
  return (
    <View testID={testID} style={{ alignItems: 'center', gap: space.m, paddingVertical: space.x3, paddingHorizontal: space.l }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: th.c.chip, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={32} color={th.c.primary} />
      </View>
      <T v="h2" center>{title}</T>
      {body ? <T v="muted" center>{body}</T> : null}
      {action}
    </View>
  );
}

/** Bloc de chargement (squelette pulsé). */
export function Skeleton({ height = 16, width = '100%', radius: r = radius.s, style }: { height?: number; width?: number | `${number}%`; radius?: number; style?: StyleProp<ViewStyle> }) {
  const th = useTheme();
  const a = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 700, useNativeDriver: nativeDriver }),
      Animated.timing(a, { toValue: 0.45, duration: 700, useNativeDriver: nativeDriver }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return <Animated.View accessibilityLabel="…" style={[{ height, width, borderRadius: r, backgroundColor: th.c.surfaceAlt, opacity: a }, style]} />;
}

/** Statistique compacte : grand chiffre + libellé. */
export function Stat({ value, label, testID, icon }: { value: string; label: string; testID?: string; icon?: IconName }) {
  const th = useTheme();
  return (
    <View style={{ flex: 1, gap: 4, minWidth: 90 }}>
      {icon ? <Icon name={icon} size={18} color={th.c.accent} /> : null}
      <T v="title" testID={testID} style={{ fontSize: 28 * th.scale, fontFamily: th.font.heavy }}>{value}</T>
      <T v="small">{label}</T>
    </View>
  );
}

/** Mini-histogramme 7 jours (dhikr, statistiques). */
export function WeekBars({ values, labels, color, testID }: { values: number[]; labels?: string[]; color?: string; testID?: string }) {
  const th = useTheme();
  const max = Math.max(1, ...values);
  return (
    <View testID={testID} style={{ flexDirection: rowDir(th.rtl), alignItems: 'flex-end', height: 120, gap: space.s }}>
      {values.map((v, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <T v="small" style={{ fontSize: 11 * th.scale }}>{String(v)}</T>
          <View style={{ width: '70%', maxWidth: 26, height: Math.max(4, (v / max) * 70), backgroundColor: i === values.length - 1 ? (color ?? th.c.primary) : th.c.sage, borderRadius: 8, opacity: v === 0 ? 0.35 : 1 }} />
          {labels ? <T v="small" style={{ fontSize: 11 * th.scale }}>{labels[i]}</T> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: radius.pill, paddingVertical: space.m, paddingHorizontal: space.xl, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, paddingHorizontal: space.l, paddingVertical: 10, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center' },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.m, paddingHorizontal: space.m, alignItems: 'center', gap: space.s },
  linkRow: { minHeight: 56, alignItems: 'center', paddingVertical: space.s, gap: space.m },
});
