import { StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type PillTone = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

interface StatusPillProps {
  label: string;
  tone?: PillTone;
}

const tonos: PillTone[] = ['success', 'danger', 'warning', 'info', 'neutral'];

export function StatusPill({ label, tone = 'neutral' }: StatusPillProps) {
  const theme = useTheme();
  const tono = tonos.includes(tone) ? tone : 'neutral';

  const colores = {
    success: {
      background: theme.successSoft,
      border: theme.successBorder,
      text: theme.success,
    },
    danger: {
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
    neutral: {
      background: theme.backgroundSelected,
      border: theme.border,
      text: theme.textSecondary,
    },
  }[tono];

  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: colores.background, borderColor: colores.border },
      ]}>
      <View style={[styles.dot, { backgroundColor: colores.text }]} />
      <Text style={[styles.label, { color: colores.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
