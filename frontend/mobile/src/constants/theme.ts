/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0F172A',
    background: '#F1F5F9',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E2E8F0',
    textSecondary: '#64748B',
    border: '#E2E8F0',
    input: '#FFFFFF',
    placeholder: '#94A3B8',
    brand: '#0F2B5B',
    brandText: '#FFFFFF',
    brandSoft: '#E8EEF8',
    success: '#047857',
    successSoft: '#ECFDF5',
    successBorder: '#6EE7B7',
    danger: '#B91C1C',
    dangerSoft: '#FEF2F2',
    dangerBorder: '#FCA5A5',
    warning: '#B45309',
    warningSoft: '#FFFBEB',
    warningBorder: '#FCD34D',
    info: '#1D4ED8',
    infoSoft: '#EFF6FF',
  },
  dark: {
    text: '#F8FAFC',
    background: '#0B0D10',
    backgroundElement: '#16191D',
    backgroundSelected: '#23282F',
    textSecondary: '#A7B0BC',
    border: '#2A3038',
    input: '#101317',
    placeholder: '#6B7280',
    brand: '#1E3A8A',
    brandText: '#FFFFFF',
    brandSoft: '#16233D',
    success: '#34D399',
    successSoft: '#052E22',
    successBorder: '#065F46',
    danger: '#F87171',
    dangerSoft: '#3F1212',
    dangerBorder: '#7F1D1D',
    warning: '#FBBF24',
    warningSoft: '#3B2A08',
    warningBorder: '#92400E',
    info: '#93C5FD',
    infoSoft: '#172554',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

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

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
