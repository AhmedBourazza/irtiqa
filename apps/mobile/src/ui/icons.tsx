/**
 * Jeu d'icônes Irtiqa : traits 1,75 px sur grille 24 × 24, extrémités arrondies, sans remplissage.
 * Dessinées pour l'app (pas d'emoji, pas de dépendance à une police d'icônes).
 * Les icônes directionnelles se retournent en RTL (`flipRtl`).
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTheme } from '../lib/theme';

export type IconName =
  | 'home' | 'prayer' | 'book' | 'target' | 'user' | 'compass' | 'calendar' | 'beads' | 'chat' | 'lock'
  | 'lifebuoy' | 'chevron' | 'back' | 'check' | 'plus' | 'minus' | 'settings' | 'bell' | 'globe' | 'moon'
  | 'sun' | 'sunrise' | 'sunset' | 'pin' | 'chart' | 'flame' | 'leaf' | 'undo' | 'play' | 'search'
  | 'translate' | 'close' | 'info' | 'shield' | 'download' | 'trash' | 'sparkle' | 'quote' | 'arrow'
  | 'type' | 'palette' | 'heart' | 'phone' | 'clock' | 'bookmark' | 'mail' | 'star' | 'layers' | 'pause' | 'plane';

const FLIP: ReadonlySet<IconName> = new Set(['chevron', 'back', 'arrow', 'undo']);

export function Icon({ name, size = 22, color, stroke = 1.75, flipRtl = false }: { name: IconName; size?: number; color: string; stroke?: number; flipRtl?: boolean }) {
  const p = { stroke: color, strokeWidth: stroke, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const rtl = useTheme().rtl;
  const flip = flipRtl && rtl && FLIP.has(name);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {glyph(name, p)}
      </Svg>
    </View>
  );
}

type P = { stroke: string; strokeWidth: number; fill: string; strokeLinecap: 'round'; strokeLinejoin: 'round' };

function glyph(n: IconName, p: P): React.ReactNode {
  switch (n) {
    case 'home':
      return <><Path {...p} d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5h-6v5.5H5.5A1.5 1.5 0 0 1 4 19z" /></>;
    case 'prayer': // arche + lumière : le temps de la prière
      return <><Path {...p} d="M5 20.5V11a7 7 0 0 1 14 0v9.5" /><Path {...p} d="M3.5 20.5h17" /><Path {...p} d="M12 8.5v3.5l2 1.5" /></>;
    case 'book':
      return <><Path {...p} d="M12 6.5C10 5 7.5 4.5 4 4.5v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-14c-3.5 0-6 .5-8 2z" /><Path {...p} d="M12 6.5v14" /></>;
    case 'target':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Circle {...p} cx={12} cy={12} r={4.5} /><Circle cx={12} cy={12} r={1.4} fill={p.stroke} /></>;
    case 'user':
      return <><Circle {...p} cx={12} cy={8.5} r={3.75} /><Path {...p} d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5" /></>;
    case 'compass':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Path {...p} d="m15.5 8.5-2 5-5 2 2-5z" /></>;
    case 'calendar':
      return <><Rect {...p} x={4} y={5.5} width={16} height={14.5} rx={2.5} /><Path {...p} d="M4 10h16M8.5 3.5v3.5M15.5 3.5v3.5" /></>;
    case 'beads':
      return <><Circle {...p} cx={12} cy={5} r={1.8} /><Circle {...p} cx={17.2} cy={7.6} r={1.8} /><Circle {...p} cx={18.6} cy={13.2} r={1.8} /><Circle {...p} cx={6.8} cy={7.6} r={1.8} /><Circle {...p} cx={5.4} cy={13.2} r={1.8} /><Path {...p} d="M7.5 17.5C9 19 10.4 19.6 12 19.6s3-.6 4.5-2.1M12 19.6V22" /></>;
    case 'chat':
      return <><Path {...p} d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4.5 20l1.3-4.2A7.5 7.5 0 1 1 20 12z" /></>;
    case 'lock':
      return <><Rect {...p} x={5} y={10.5} width={14} height={10} rx={2.5} /><Path {...p} d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /><Path {...p} d="M12 14.5v2" /></>;
    case 'lifebuoy':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Circle {...p} cx={12} cy={12} r={3.5} /><Path {...p} d="m6 6 3.5 3.5M14.5 14.5 18 18M18 6l-3.5 3.5M9.5 14.5 6 18" /></>;
    case 'chevron':
      return <Path {...p} d="m9.5 5.5 6.5 6.5-6.5 6.5" />;
    case 'back':
      return <Path {...p} d="M15 5.5 8.5 12l6.5 6.5" />;
    case 'arrow':
      return <><Path {...p} d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" /></>;
    case 'check':
      return <Path {...p} d="m5 12.5 4.5 4.5L19 7.5" />;
    case 'plus':
      return <Path {...p} d="M12 5v14M5 12h14" />;
    case 'minus':
      return <Path {...p} d="M5 12h14" />;
    case 'close':
      return <Path {...p} d="m6.5 6.5 11 11M17.5 6.5l-11 11" />;
    case 'settings':
      return <><Path {...p} d="M4 7h9M17 7h3M4 17h3M11 17h9" /><Circle {...p} cx={15} cy={7} r={2} /><Circle {...p} cx={9} cy={17} r={2} /></>;
    case 'bell':
      return <><Path {...p} d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" /><Path {...p} d="M10 20.5a2.2 2.2 0 0 0 4 0" /></>;
    case 'globe':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Path {...p} d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5z" /></>;
    case 'moon':
      return <Path {...p} d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" />;
    case 'sun':
      return <><Circle {...p} cx={12} cy={12} r={4} /><Path {...p} d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>;
    case 'sunrise':
      return <><Path {...p} d="M7 16a5 5 0 0 1 10 0M3 19.5h18M12 4v5M9.5 6.5 12 4l2.5 2.5M4.5 12l1.4 1.2M19.5 12l-1.4 1.2" /></>;
    case 'sunset':
      return <><Path {...p} d="M7 16a5 5 0 0 1 10 0M3 19.5h18M12 9V4M9.5 6.5 12 9l2.5-2.5M4.5 12l1.4 1.2M19.5 12l-1.4 1.2" /></>;
    case 'pin':
      return <><Path {...p} d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><Circle {...p} cx={12} cy={10} r={2.3} /></>;
    case 'chart':
      return <><Path {...p} d="M4 20h16" /><Path {...p} d="M7 16.5V12M12 16.5V7M17 16.5v-6" /></>;
    case 'flame':
      return <Path {...p} d="M12 21c3.6 0 6-2.4 6-5.8 0-3.6-2.6-5.4-3.6-8.7-.3 1.7-1.2 3-2.4 3.6.2-2.8-1-5.4-3.3-7.1.3 3-1.5 5-2.8 6.8A7.6 7.6 0 0 0 6 15.2C6 18.6 8.4 21 12 21z" />;
    case 'leaf':
      return <><Path {...p} d="M5 19c0-8 5-13.5 14.5-14-.5 9.5-6 14.5-14 14.5z" /><Path {...p} d="M5 19.5 12.5 12" /></>;
    case 'undo':
      return <><Path {...p} d="M9 7.5 4.5 12 9 16.5" /><Path {...p} d="M4.5 12H15a4.5 4.5 0 0 1 0 9h-2" /></>;
    case 'play':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Path {...p} d="m10.2 8.8 5 3.2-5 3.2z" /></>;
    case 'pause':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Path {...p} d="M10 9v6M14 9v6" /></>;
    case 'search':
      return <><Circle {...p} cx={11} cy={11} r={6.5} /><Path {...p} d="m16 16 4 4" /></>;
    case 'translate':
      return <><Path {...p} d="M4 6h9M8.5 4v2M6 6c.8 3.4 3 6 6 7.5M11 6c-.8 3.4-3 6-6 7.5" /><Path {...p} d="m12.5 20 3.5-8 3.5 8M13.7 17.3h4.6" /></>;
    case 'info':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Path {...p} d="M12 11v5.5M12 7.8v.2" /></>;
    case 'shield':
      return <><Path {...p} d="M12 3.5 19 6v5.5c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6z" /><Path {...p} d="m9 12 2.2 2.2L15.5 10" /></>;
    case 'download':
      return <><Path {...p} d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" /></>;
    case 'trash':
      return <><Path {...p} d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></>;
    case 'sparkle':
      return <><Path {...p} d="M12 4c.6 4 2 5.4 6 6-4 .6-5.4 2-6 6-.6-4-2-5.4-6-6 4-.6 5.4-2 6-6z" /><Path {...p} d="M18.5 15.5c.2 1.4.7 1.9 2 2-1.3.2-1.8.7-2 2-.2-1.3-.7-1.8-2-2 1.3-.1 1.8-.6 2-2z" /></>;
    case 'quote':
      return <><Path {...p} d="M5 17.5c2.5-.6 4-2.4 4-5.5V7H5v5h4M15 17.5c2.5-.6 4-2.4 4-5.5V7h-4v5h4" /></>;
    case 'type':
      return <><Path {...p} d="M4 7V5h11v2M9.5 5v14M7.5 19h4M14 12v-1.5h6V12M17 10.5V19M15.8 19h2.4" /></>;
    case 'palette':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Path {...p} d="M12 3.5v17" /><Path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill={p.stroke} opacity={0.35} /></>;
    case 'heart':
      return <Path {...p} d="M12 19.5s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z" />;
    case 'phone':
      return <Path {...p} d="M6.5 4h3l1.5 4-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2 4 1.5v3A2 2 0 0 1 18 19.5 14.5 14.5 0 0 1 4.5 6 2 2 0 0 1 6.5 4z" />;
    case 'clock':
      return <><Circle {...p} cx={12} cy={12} r={8.5} /><Path {...p} d="M12 7.5V12l3 2" /></>;
    case 'bookmark':
      return <Path {...p} d="M7 4h10v16l-5-3.5L7 20z" />;
    case 'mail':
      return <><Rect {...p} x={3.5} y={5.5} width={17} height={13} rx={2.5} /><Path {...p} d="m4 7 8 6 8-6" /></>;
    case 'star':
      return <Path {...p} d="m12 4 2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.7 5.4-.7z" />;
    case 'layers':
      return <><Path {...p} d="m12 4 8.5 4.5L12 13 3.5 8.5z" /><Path {...p} d="m3.5 12.5 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5" /></>;
    case 'plane':
      return <Path {...p} d="M10.5 13.5 4 11.5l1.5-1.5 6 .5 4.5-5a1.8 1.8 0 0 1 2.5 2.5l-5 4.5.5 6-1.5 1.5-2-6.5L8 17.5v2.5l-1 1-1-3-3-1 1-1h2.5z" />;
  }
}
