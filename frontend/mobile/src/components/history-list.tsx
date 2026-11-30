import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { FeedbackBanner } from '@/components/feedback-banner';
import { StatusPill } from '@/components/status-pill';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  etiquetaTipoActivo,
  nombreCompleto,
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

function DetailRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();

  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, { color: theme.textSecondary }]}>{label}</Text>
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
                  <Text style={[styles.meta, { color: theme.textSecondary }]}>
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
                  <Text style={[styles.aprendizName, { color: theme.text }]}>
                    {nombreCompleto(registro.usuario)}
                  </Text>
                  <Text style={[styles.aprendizDoc, { color: theme.textSecondary }]}>
                    Documento {registro.usuario.documento}
                  </Text>
                </View>
              ) : null}

              <View style={[styles.details, { borderColor: theme.border }]}>
                <DetailRow
                  label="Ficha"
                  value={`${claseRegistro.ficha.codigo} · ${claseRegistro.ficha.programa_formacion?.nombre || 'Programa'}`}
                />
                <DetailRow
                  label="Ambiente"
                  value={`${claseRegistro.ambiente.nombre} (${claseRegistro.ambiente.codigo})`}
                />
                {mostrarInstructor ? (
                  <DetailRow
                    label="Instructor"
                    value={nombreCompleto(claseRegistro.usuario)}
                  />
                ) : null}
              </View>

              <View style={styles.equipmentBlock}>
                <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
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
                      <Text style={[styles.chipText, { color: theme.text }]}>
                        {etiquetaTipoActivo(item.activo.tipo)}: {item.activo.codigo_barras}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={[styles.footer, { borderColor: theme.border }]}>
                <View style={styles.footerColumn}>
                  <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                    Inicio
                  </Text>
                  <Text style={[styles.footerValue, { color: theme.text }]}>
                    {formatearFechaHora(registro.fecha_hora_registro)}
                  </Text>
                </View>
                <View style={styles.footerColumn}>
                  <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                    Fin
                  </Text>
                  <Text style={[styles.footerValue, { color: theme.text }]}>
                    {registro.fecha_hora_fin
                      ? formatearFechaHora(registro.fecha_hora_fin)
                      : 'En uso'}
                  </Text>
                </View>
                <View style={styles.footerColumn}>
                  <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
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
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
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
    fontWeight: '800',
  },
  meta: {
    fontSize: 11,
    fontWeight: '600',
  },
  aprendizBox: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: 2,
  },
  aprendizName: {
    fontSize: 13,
    fontWeight: '800',
  },
  aprendizDoc: {
    fontSize: 11,
    fontWeight: '600',
  },
  details: {
    borderTopWidth: 1,
    paddingTop: Spacing.two,
    gap: Spacing.one,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    paddingVertical: 1,
  },
  detailLabel: {
    width: 76,
    fontSize: 11,
    fontWeight: '700',
  },
  detailValue: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  equipmentBlock: {
    gap: Spacing.one,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 10,
    fontWeight: '700',
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: Spacing.two,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  footerColumn: {
    minWidth: 96,
    flexGrow: 1,
    gap: 2,
  },
  footerValue: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
  },
});
