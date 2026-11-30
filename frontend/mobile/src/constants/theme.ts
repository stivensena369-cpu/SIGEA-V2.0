/**
 * Paleta oficial de SIGEA replicada desde el panel Web.
 *
 * La aplicación móvil usa modo claro fijo: `dark` apunta a los mismos valores
 * que `light` para que ninguna vista se invierta aunque el sistema operativo
 * esté configurado en modo oscuro.
 */

import '@/global.css';

import { Platform } from 'react-native';

const lightColors = {
  // Base
  background: '#F1F5F9',
  backgroundElement: '#FFFFFF',
  backgroundSelected: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  white: '#FFFFFF',

  // Texto
  text: '#0F172A',
  textSecondary: '#64748B',
  textMuted: '#94A3B8',
  placeholder: '#94A3B8',

  // Bordes e inputs
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  input: '#F8FAFC',
  inputBorder: '#CBD5E1',

  // Azul marino institucional
  brand: '#13223B',
  brandDark: '#0B1627',
  brandSoft: '#163144',
  brandMuted: '#274E5D',
  brandText: '#FFFFFF',

  // Verde teal / esmeralda
  accent: '#0D9488',
  accentDark: '#0F766E',
  accentSoft: '#CCFBF1',
  accentBorder: '#5EEAD4',
  success: '#10B981',
  successDark: '#047857',
  successSoft: '#D1FAE5',
  successBorder: '#6EE7B7',

  // Estados
  danger: '#DC2626',
  dangerDark: '#B91C1C',
  dangerSoft: '#FEE2E2',
  dangerBorder: '#FCA5A5',
  warning: '#B45309',
  warningSoft: '#FFFBEB',
  warningBorder: '#FCD34D',
  info: '#0D9488',
  infoSoft: '#F0FDFA',

  // Escala slate usada por el diseño Web
  slate50: '#F8FAFC',
  slate100: '#F1F5F9',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate600: '#475569',
  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',
} as const;

export const Colors = {
  light: lightColors,
  dark: lightColors,
} as const;

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 720;
