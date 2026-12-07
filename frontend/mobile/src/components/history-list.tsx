import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { FeedbackBanner } from '@/components/feedback-banner';
import { StatusPill } from '@/components/status-pill';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  etiquetaTipoActivo,
  iniciales,
  nombreCompleto,
  normalizarTipoComponente,
  type RegistroUso,
} from '@/types';
import {
  formatearDuracion,
  formatearFechaClase,
  formatearFechaHora,
} from '@/utils/format';

interface HistoryListProps {
  registros: RegistroUso[];
  cargando: boolean;
  error: string;
  mostrarAprendiz?: boolean;
  mostrarInstructor?: boolean;
}

type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function iconoEquipo(tipo?: string | null): MciName {
  const normalizado = normalizarTipoComponente(tipo);

  if (normalizado === 'teclado') return 'keyboard-outline';
  if (normalizado === 'mouse') return 'mouse';
  if (normalizado === 'torre') return 'desktop-tower-monitor';
  return 'monitor';
}

function DetailRow({
  icono,
  label,
  value,
}: {
  icono: ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}) {
  const theme = useTheme();

  return (
    <View style={styles.detailRow}>
      <Ionicons name={icono} size={13} color={theme.textMuted} />
      <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>
        {label}
      </Text>
      <Text style={[styles.detailValue, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

export function HistoryList({
  registros,
  cargando,
  error,
  mostrarAprendiz = false,
  mostrarInstructor = false,
}: HistoryListProps) {
  const theme = useTheme();

  if (cargando) {
    return (
      <View
        style={[
          styles.stateCard,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        <ActivityIndicator color={theme.brand} />
        <Text style={[styles.stateText, { color: theme.textSecondary }]}>
          Cargando historial...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {error ? <FeedbackBanner tone="error" message={error} /> : null}

      {registros.length === 0 ? (
        <View
          style={[
            styles.stateCard,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <View
            style={[styles.emptyIcon, { backgroundColor: theme.backgroundSelected }]}>
            <Ionicons name="time-outline" size={26} color={theme.textMuted} />
          </View>
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Todavía no hay registros de uso
          </Text>
          <Text style={[styles.stateText, { color: theme.textSecondary }]}>
            Cuando se registre un puesto en una clase activa aparecerá aquí.
          </Text>
        </View>
      ) : (
        registros.map((registro) => {
          const claseRegistro = registro.clase_formacion;
          const finalizado = registro.fecha_hora_fin !== null;

          return (
            <View
              key={registro.id_registro}
              style={[
                styles.card,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderText}>
                  <Text style={[styles.date, { color: theme.text }]}>
                    {formatearFechaClase(claseRegistro.fecha)}
                  </Text>
                  <Text style={[styles.meta, { color: theme.textMuted }]}>
                    Clase #{registro.id_clase} · Registro #{registro.id_registro}
                  </Text>
                </View>
                <StatusPill
                  label={finalizado ? 'Finalizado' : 'En uso'}
                  tone={finalizado ? 'success' : 'info'}
                />
              </View>

              {mostrarAprendiz ? (
                <View
                  style={[
                    styles.aprendizBox,
                    {
                      backgroundColor: theme.backgroundSelected,
                      borderColor: theme.border,
                    },
                  ]}>
                  <View
                    style={[
                      styles.aprendizAvatar,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.borderStrong,
                      },
                    ]}>
                    <Text style={[styles.aprendizAvatarText, { color: theme.brand }]}>
                      {iniciales(registro.usuario)}
                    </Text>
                  </View>
                  <View style={styles.aprendizText}>
                    <Text style={[styles.aprendizName, { color: theme.text }]}>
                      {nombreCompleto(registro.usuario)}
                    </Text>
                    <Text style={[styles.aprendizDoc, { color: theme.textSecondary }]}>
                      Documento {registro.usuario.documento}
                    </Text>
                  </View>
                </View>
              ) : null}

              <View style={[styles.details, { borderColor: theme.border }]}>
                <DetailRow
                  icono="albums-outline"
                  label="Ficha"
                  value={`${claseRegistro.ficha.codigo} · ${
                    claseRegistro.ficha.programa_formacion?.nombre || 'Programa'
                  }`}
                />
                <DetailRow
                  icono="location-outline"
                  label="Ambiente"
                  value={`${claseRegistro.ambiente.nombre} (${claseRegistro.ambiente.codigo})`}
                />
                {mostrarInstructor ? (
                  <DetailRow
                    icono="school-outline"
                    label="Instructor"
                    value={nombreCompleto(claseRegistro.usuario)}
                  />
                ) : null}
              </View>

              <View style={styles.equipmentBlock}>
                <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                  Equipos vinculados
                </Text>
                <View style={styles.chips}>
                  {registro.registro_uso_activo.map((item) => (
                    <View
                      key={`${registro.id_registro}-${item.id_activo}`}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: theme.backgroundSelected,
                          borderColor: theme.border,
                        },
                      ]}>
                      <MaterialCommunityIcons
                        name={iconoEquipo(item.activo.tipo)}
                        size={12}
                        color={theme.brand}
                      />
                      <Text style={[styles.chipText, { color: theme.brand }]}>
                        {etiquetaTipoActivo(item.activo.tipo)}:{' '}
                        {item.activo.codigo_barras}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {registro.novedades_reportadas?.length ? (
                <View style={styles.equipmentBlock}>
                  <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                    Novedades reportadas
                  </Text>
                  {registro.novedades_reportadas.map((novedad) => (
                    <View
                      key={novedad.id_novedad}
                      style={[
                        styles.novedad,
                        {
                          backgroundColor: theme.warningSoft,
                          borderColor: theme.warningBorder,
                        },
                      ]}>
                      <Text style={[styles.novedadTitle, { color: theme.text }]}>
                        {novedad.activo.tipo} · {novedad.activo.codigo_barras}
                        {' · '}
                        {novedad.tipo_novedad ?? 'Novedad'}
                      </Text>
                      <Text style={[styles.novedadDetail, { color: theme.textSecondary }]}>
                        {novedad.severidad ?? 'Sin severidad'} ·{' '}
                        {novedad.estado_novedad ?? 'Estado no definido'}
                      </Text>
                      <Text style={[styles.novedadDetail, { color: theme.textSecondary }]}>
                        {novedad.descripcion}
                      </Text>
                      {novedad.fecha_reporte ? (
                        <Text style={[styles.novedadDate, { color: theme.textMuted }]}>
                          {formatearFechaHora(novedad.fecha_reporte)}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={[styles.footer, { borderColor: theme.border }]}>
                <View style={styles.footerColumn}>
                  <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                    Inicio
                  </Text>
                  <Text style={[styles.footerValue, { color: theme.text }]}>
                    {formatearFechaHora(registro.fecha_hora_registro)}
                  </Text>
                </View>
                <View style={styles.footerColumn}>
                  <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                    Fin
                  </Text>
                  <Text style={[styles.footerValue, { color: theme.text }]}>
                    {registro.fecha_hora_fin
                      ? formatearFechaHora(registro.fecha_hora_fin)
                      : 'En uso'}
                  </Text>
                </View>
                <View style={styles.footerColumn}>
                  <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
                    Duración
                  </Text>
                  <Text style={[styles.footerValue, { color: theme.text }]}>
                    {formatearDuracion(
                      registro.fecha_hora_registro,
                      registro.fecha_hora_fin,
                    )}
                  </Text>
                </View>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.three,
  },
  stateCard: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.five,
    alignItems: 'center',
    gap: Spacing.two,
  },
  stateText: {
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    fontWeight: '500',
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.three,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  cardHeaderText: {
    flex: 1,
    gap: 2,
  },
  date: {
    fontSize: 15,
    fontWeight: '900',
  },
  meta: {
    fontSize: 10,
    fontWeight: '600',
  },
  aprendizBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  aprendizAvatar: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aprendizAvatarText: {
    fontSize: 11,
    fontWeight: '900',
  },
  aprendizText: {
    flex: 1,
    gap: 1,
  },
  aprendizName: {
    fontSize: 12,
    fontWeight: '800',
  },
  aprendizDoc: {
    fontSize: 10,
    fontWeight: '600',
  },
  details: {
    borderTopWidth: 1,
    paddingTop: Spacing.two,
    gap: 5,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingVertical: 1,
  },
  detailLabel: {
    width: 68,
    fontSize: 10,
    fontWeight: '700',
  },
  detailValue: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
  },
  equipmentBlock: {
    gap: 5,
  },
  novedad: {
    borderWidth: 1,
    borderRadius: 9,
    padding: Spacing.two,
    gap: 3,
  },
  novedadTitle: {
    fontSize: 10,
    fontWeight: '800',
  },
  novedadDetail: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '600',
  },
  novedadDate: {
    fontSize: 9,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 9,
    fontWeight: '700',
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: Spacing.two,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  footerColumn: {
    minWidth: 92,
    flexGrow: 1,
    gap: 2,
  },
  footerValue: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '600',
  },
});
