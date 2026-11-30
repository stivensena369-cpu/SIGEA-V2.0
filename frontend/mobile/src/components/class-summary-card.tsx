import { StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { nombreCompleto, type ClaseActiva } from '@/types';
import { formatearFechaClase, formatearRangoClase } from '@/utils/format';

type ResumenTone = 'success' | 'warning' | 'danger';

interface ClassSummaryCardProps {
  clase: ClaseActiva;
  resumenLabel: string;
  resumenDetalle: string;
  porcentaje: number;
  resumenTone?: ResumenTone;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export function ClassSummaryCard({
  clase,
  resumenLabel,
  resumenDetalle,
  porcentaje,
  resumenTone = 'success',
}: ClassSummaryCardProps) {
  const progreso = Math.min(100, Math.max(0, Math.round(porcentaje)));
  const colorResumen = {
    success: '#34D399',
    warning: '#FBBF24',
    danger: '#F87171',
  }[resumenTone];

  return (
    <View style={styles.card}>
      <View style={styles.heroTop}>
        <View style={styles.statusPill}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>{clase.estado}</Text>
        </View>
        <Text style={styles.meta}>Clase #{clase.id_clase}</Text>
      </View>

      <Text style={styles.program}>
        {clase.ficha.programa_formacion?.nombre || 'Programa de formación'}
      </Text>
      <Text style={styles.environment}>
        Ambiente {clase.ambiente.nombre} · Código {clase.ambiente.codigo} ·{' '}
        {clase.ambiente.tiene_torre ? 'Puesto con torre' : 'Puesto sin torre'}
      </Text>

      <View style={styles.infoList}>
        <InfoRow
          label="Ficha"
          value={`${clase.ficha.codigo} · ${clase.ficha.jornada}`}
        />
        <InfoRow label="Instructor" value={nombreCompleto(clase.usuario)} />
        <InfoRow
          label="Horario"
          value={`${formatearFechaClase(clase.fecha)} · ${formatearRangoClase(
            clase.hora_inicio,
            clase.hora_fin,
          )}`}
        />
      </View>

      <View style={styles.summaryBox}>
        <View style={styles.summaryTop}>
          <View style={[styles.summaryDot, { backgroundColor: colorResumen }]} />
          <Text style={styles.summaryLabel}>{resumenLabel}</Text>
        </View>

        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              {
                width: `${progreso}%` as `${number}%`,
                backgroundColor: colorResumen,
              },
            ]}
          />
        </View>

        <Text style={styles.summaryDetail}>{resumenDetalle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0F2B5B',
    borderRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.two,
    overflow: 'hidden',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    backgroundColor: '#059669',
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1FAE5',
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  meta: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    fontWeight: '600',
  },
  program: {
    color: '#FFFFFF',
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    marginTop: Spacing.one,
  },
  environment: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12,
    lineHeight: 18,
  },
  infoList: {
    gap: Spacing.one,
    marginTop: Spacing.two,
    paddingTop: Spacing.three,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    paddingVertical: 2,
  },
  infoLabel: {
    width: 82,
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
    fontWeight: '700',
  },
  infoValue: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  summaryBox: {
    marginTop: Spacing.two,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  summaryDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  summaryLabel: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.28)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  summaryDetail: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
    lineHeight: 16,
  },
});
