import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type FeedbackTone = 'success' | 'error' | 'warning' | 'info';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface FeedbackBannerProps {
  tone: FeedbackTone;
  message: string;
  onClose?: () => void;
}

const iconos: Record<FeedbackTone, IoniconName> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  warning: 'warning',
  info: 'information-circle',
};

export function FeedbackBanner({ tone, message, onClose }: FeedbackBannerProps) {
  const theme = useTheme();

  const colores = {
    success: {
      background: '#ECFDF5',
      border: theme.successBorder,
      text: theme.successDark,
      icon: theme.success,
    },
    error: {
      background: '#FEF2F2',
      border: theme.dangerBorder,
      text: theme.dangerDark,
      icon: theme.danger,
    },
    warning: {
      background: theme.warningSoft,
      border: theme.warningBorder,
      text: theme.warning,
      icon: '#D97706',
    },
    info: {
      background: theme.infoSoft,
      border: theme.accentBorder,
      text: theme.accentDark,
      icon: theme.accent,
    },
  }[tone];

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colores.background, borderColor: colores.border },
      ]}>
      <Ionicons name={iconos[tone]} size={18} color={colores.icon} />
      <Text style={[styles.message, { color: colores.text }]}>{message}</Text>
      {onClose ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar mensaje"
          onPress={onClose}
          hitSlop={8}
          style={styles.close}>
          <Ionicons name="close" size={16} color={colores.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
  },
  message: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  close: {
    padding: 2,
  },
});
