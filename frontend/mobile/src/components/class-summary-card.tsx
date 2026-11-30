import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { nombreCompleto, type ClaseActiva } from '@/types';
import { formatearFechaClase, formatearRangoClase } from '@/utils/format';

type ResumenTone = 'success' | 'warning' | 'danger';
type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface ClassSummaryCardProps {
  clase: ClaseActiva;
  resumenTitulo: string;
  resumenValor: string;
  resumenDetalle: string;
  porcentaje: number;
  resumenTone?: ResumenTone;
}

interface InfoItemProps {
  icono: IoniconName;
  value: string;
}

function InfoItem({ icono, value }: InfoItemProps) {
  return (
    <View style={styles.infoItem}>
      <Ionicons name={icono} size={14} color="#34D399" />
      <Text style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

export function ClassSummaryCard({
  clase,
  resumenTitulo,
  resumenValor,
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
      <View style={styles.decorative} pointerEvents="none" />

      <View style={styles.metaRow}>
        <View style={styles.statusPill}>
          <Text style={styles.statusText}>{clase.estado || 'En Curso'}</Text>
        </View>
        <Text style={styles.metaText}>Clase #{clase.id_clase}</Text>
        <Text style={styles.metaDot}>•</Text>
        <Text style={styles.metaText}>Ficha {clase.ficha.codigo}</Text>
        <Text style={styles.metaDot}>•</Text>
        <Text style={styles.metaText}>{clase.ficha.jornada}</Text>
      </View>

      <View style={styles.programBlock}>
        <Text style={styles.program}>
          {clase.ficha.programa_formacion?.nombre || 'Programa de formación'}
        </Text>
        <Text style={styles.environment}>
          Ambiente {clase.ambiente.nombre} · Código {clase.ambiente.codigo} ·{' '}
          {clase.ambiente.tiene_torre ? 'Puesto con torre' : 'Puesto sin torre'}
        </Text>
      </View>

      <View style={styles.infoGrid}>
        <InfoItem
          icono="location-outline"
          value={`Ambiente ${clase.ambiente.nombre}`}
        />
        <InfoItem
          icono="time-outline"
          value={formatearRangoClase(clase.hora_inicio, clase.hora_fin)}
        />
        <InfoItem
          icono="calendar-outline"
          value={formatearFechaClase(clase.fecha)}
        />
        <InfoItem
          icono="school-outline"
          value={`Instructor: ${nombreCompleto(clase.usuario)}`}
        />
      </View>

      <View style={styles.summaryBox}>
        <Text style={styles.summaryTitle}>{resumenTitulo}</Text>

        <View style={styles.summaryTop}>
          <View style={[styles.summaryDot, { backgroundColor: colorResumen }]} />
          <Text style={styles.summaryValue}>{resumenValor}</Text>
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
    backgroundColor: '#13223B',
    borderWidth: 1,
    borderColor: '#274E5D',
    borderRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.three,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 5,
  },
  decorative: {
    position: 'absolute',
    right: -70,
    top: -70,
    width: 200,
    height: 380,
    backgroundColor: 'rgba(255,255,255,0.045)',
    transform: [{ rotate: '16deg' }],
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  statusPill: {
    backgroundColor: '#10B981',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  metaText: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: 10,
    fontWeight: '600',
  },
  metaDot: {
    color: 'rgba(255,255,255,0.38)',
    fontSize: 10,
  },
  programBlock: {
    gap: 3,
  },
  program: {
    color: '#FFFFFF',
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  environment: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoItem: {
    width: '47%',
    flexGrow: 1,
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  infoValue: {
    flex: 1,
    color: 'rgba(255,255,255,0.82)',
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '600',
  },
  summaryBox: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 14,
    padding: Spacing.three,
    gap: 7,
  },
  summaryTitle: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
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
  summaryValue: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.30)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  summaryDetail: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '500',
  },
});
