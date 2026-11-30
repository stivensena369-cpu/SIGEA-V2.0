import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type FeedbackTone = 'success' | 'error' | 'warning' | 'info';

interface FeedbackBannerProps {
  tone: FeedbackTone;
  message: string;
  onClose?: () => void;
}

export function FeedbackBanner({ tone, message, onClose }: FeedbackBannerProps) {
  const theme = useTheme();

  const colores = {
    success: {
      background: theme.successSoft,
      border: theme.successBorder,
      text: theme.success,
    },
    error: {
      background: theme.dangerSoft,
      border: theme.dangerBorder,
      text: theme.danger,
    },
    warning: {
      background: theme.warningSoft,
      border: theme.warningBorder,
      text: theme.warning,
    },
    info: {
      background: theme.infoSoft,
      border: theme.info,
      text: theme.info,
    },
  }[tone];

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colores.background, borderColor: colores.border },
      ]}>
      <View style={[styles.dot, { backgroundColor: colores.text }]} />
      <Text style={[styles.message, { color: colores.text }]}>{message}</Text>
      {onClose ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar mensaje"
          onPress={onClose}
          hitSlop={8}
          style={styles.close}>
          <Text style={[styles.closeText, { color: colores.text }]}>✕</Text>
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
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  message: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  close: {
    padding: 2,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
