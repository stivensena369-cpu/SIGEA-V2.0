import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ClassSummaryCard } from '@/components/class-summary-card';
import { FeedbackBanner, type FeedbackTone } from '@/components/feedback-banner';
import { HistoryList } from '@/components/history-list';
import { StatusPill } from '@/components/status-pill';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import {
  ApiError,
  getClaseActivaMobile,
  getHistorialMobile,
} from '@/services/api';
import {
  etiquetaTipoActivo,
  iniciales,
  nombreCompleto,
  type ClaseActiva,
  type RegistroUso,
  type Usuario,
} from '@/types';
import {
  formatearDuracion,
  formatearFechaHora,
  getErrorMessage,
} from '@/utils/format';

type EstadoCarga = 'cargando' | 'listo' | 'sin-clase' | 'error';
type Pestana = 'seguimiento' | 'historial';
type Banner = { tone: FeedbackTone; message: string } | null;

interface AprendizEstado {
  usuario: Usuario;
  registroAbierto: RegistroUso | null;
}

export function InstructorDashboard() {
  const theme = useTheme();
  const { usuario, logout } = useAuth();

  const [pestana, setPestana] = useState<Pestana>('seguimiento');
  const [clase, setClase] = useState<ClaseActiva | null>(null);
  const [estadoClase, setEstadoClase] = useState<EstadoCarga>('cargando');
  const [mensajeClase, setMensajeClase] = useState('');

  const [historial, setHistorial] = useState<RegistroUso[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [errorHistorial, setErrorHistorial] = useState('');

  const [busqueda, setBusqueda] = useState('');
  const [refrescando, setRefrescando] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);

  const avisar = useCallback((tone: FeedbackTone, message: string) => {
    setBanner({ tone, message });
  }, []);

  useEffect(() => {
    if (!banner) return;
    const temporizador = setTimeout(() => setBanner(null), 6000);
    return () => clearTimeout(temporizador);
  }, [banner]);

  const cargarClase = useCallback(async (silencioso = false) => {
    if (!silencioso) setEstadoClase('cargando');
    setMensajeClase('');

    try {
      const respuesta = await getClaseActivaMobile();
      setClase(respuesta.data);
      setEstadoClase('listo');
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setClase(null);
        setEstadoClase('sin-clase');
        setMensajeClase(error.message);
        return;
      }

      setClase(null);
      setEstadoClase('error');
      setMensajeClase(getErrorMessage(error));
    }
  }, []);

  const cargarHistorial = useCallback(async () => {
    setCargandoHistorial(true);
    setErrorHistorial('');

    try {
      const respuesta = await getHistorialMobile();
      setHistorial(respuesta.data);
    } catch (error) {
      setErrorHistorial(getErrorMessage(error));
    } finally {
      setCargandoHistorial(false);
    }
  }, []);

  useEffect(() => {
    void cargarClase();
    void cargarHistorial();
  }, [cargarClase, cargarHistorial]);

  const refrescarTodo = useCallback(async () => {
    setRefrescando(true);

    try {
      await Promise.all([cargarClase(true), cargarHistorial()]);
      avisar('success', 'Datos de la clase actualizados correctamente.');
    } finally {
      setRefrescando(false);
    }
  }, [avisar, cargarClase, cargarHistorial]);

  const aprendices = useMemo<AprendizEstado[]>(() => {
    if (!clase) return [];

    const abiertosPorUsuario = new Map<number, RegistroUso>();
    clase.registro_uso
      .filter((registro) => registro.fecha_hora_fin === null)
      .forEach((registro) => abiertosPorUsuario.set(registro.id_usuario, registro));

    return (clase.ficha.usuario_ficha ?? []).map((matricula) => ({
      usuario: matricula.usuario,
      registroAbierto: abiertosPorUsuario.get(matricula.usuario.id_usuario) ?? null,
    }));
  }, [clase]);

  const aprendicesFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return aprendices;

    return aprendices.filter(({ usuario: aprendiz, registroAbierto }) => {
      const equipos =
        registroAbierto?.registro_uso_activo
          .map(
            (item) =>
              `${etiquetaTipoActivo(item.activo.tipo)} ${item.activo.codigo_barras}`,
          )
          .join(' ') ?? '';

      return [
        nombreCompleto(aprendiz),
        aprendiz.documento,
        aprendiz.email,
        equipos,
      ]
        .join(' ')
        .toLowerCase()
        .includes(termino);
    });
  }, [aprendices, busqueda]);

  const registrados = aprendices.filter((item) => item.registroAbierto !== null).length;
  const pendientes = aprendices.length - registrados;
  const totalEquiposEnUso = aprendices.reduce(
    (total, item) => total + (item.registroAbierto?.registro_uso_activo.length ?? 0),
    0,
  );

  const porcentaje =
    aprendices.length === 0 ? 0 : Math.round((registrados / aprendices.length) * 100);

  const etiquetaResumen = `${registrados} de ${aprendices.length} aprendices`;
  const detalleResumen =
    pendientes === 0
      ? 'Todos los aprendices registraron su puesto en esta clase.'
      : `${pendientes} aprendiz(ces) aún no registran puesto.`;
  const tonoResumen =
    pendientes === 0 ? 'success' : registrados > 0 ? 'warning' : 'danger';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => void refrescarTodo()}
            tintColor={theme.brand}
            colors={[theme.brand]}
          />
        }>
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={[styles.avatar, { backgroundColor: theme.brandSoft }]}>
              <Text style={[styles.avatarText, { color: theme.info }]}>
                {iniciales(usuario)}
              </Text>
            </View>
            <View style={styles.headerText}>
              <Text style={[styles.eyebrow, { color: theme.textSecondary }]}>
                SIGEA · INSTRUCTOR
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.userName, { color: theme.text }]}>
                {nombreCompleto(usuario)}
              </Text>
              <Text style={[styles.userMeta, { color: theme.textSecondary }]}>
                Documento {usuario?.documento ?? '—'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => void logout()}
              style={[
                styles.logoutButton,
                {
                  backgroundColor: theme.dangerSoft,
                  borderColor: theme.dangerBorder,
                },
              ]}>
              <Text style={[styles.logoutText, { color: theme.danger }]}>
                Cerrar Sesión
              </Text>
            </Pressable>
          </View>

          {banner ? (
            <FeedbackBanner
              tone={banner.tone}
              message={banner.message}
              onClose={() => setBanner(null)}
            />
          ) : null}

          {estadoClase === 'cargando' ? (
            <View
              style={[
                styles.stateCard,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              <ActivityIndicator color={theme.brand} />
              <Text style={[styles.stateText, { color: theme.textSecondary }]}>
                Consultando tu clase activa...
              </Text>
            </View>
          ) : null}

          {estadoClase === 'sin-clase' ? (
            <View
              style={[
                styles.stateCard,
                {
                  backgroundColor: theme.warningSoft,
                  borderColor: theme.warningBorder,
                },
              ]}>
              <Text style={[styles.stateTitle, { color: theme.warning }]}>
                No tienes una clase activa hoy
              </Text>
              <Text style={[styles.stateText, { color: theme.text }]}>
                {mensajeClase ||
                  'No tienes ninguna clase de formación activa en este momento.'}
              </Text>
              <Text style={[styles.stateHint, { color: theme.textSecondary }]}>
                Puedes consultar el historial de puestos de las clases que has
                impartido.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPestana('historial')}
                style={[styles.stateButton, { backgroundColor: theme.brand }]}>
                <Text style={[styles.stateButtonText, { color: theme.brandText }]}>
                  Ver historial
                </Text>
              </Pressable>
            </View>
          ) : null}

          {estadoClase === 'error' ? (
            <View
              style={[
                styles.stateCard,
                {
                  backgroundColor: theme.dangerSoft,
                  borderColor: theme.dangerBorder,
                },
              ]}>
              <Text style={[styles.stateTitle, { color: theme.danger }]}>
                No se pudo consultar la clase activa
              </Text>
              <Text style={[styles.stateText, { color: theme.text }]}>
                {mensajeClase}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void cargarClase()}
                style={[styles.stateButton, { backgroundColor: theme.brand }]}>
                <Text style={[styles.stateButtonText, { color: theme.brandText }]}>
                  Reintentar
                </Text>
              </Pressable>
            </View>
          ) : null}

          {clase ? (
            <>
              <ClassSummaryCard
                clase={clase}
                resumenLabel={etiquetaResumen}
                resumenDetalle={detalleResumen}
                porcentaje={porcentaje}
                resumenTone={tonoResumen}
              />

              <View style={styles.statsGrid}>
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}>
                  <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                    Aprendices en ficha
                  </Text>
                  <Text style={[styles.statValue, { color: theme.info }]}>
                    {aprendices.length}
                  </Text>
                  <Text style={[styles.statHint, { color: theme.textSecondary }]}>
                    Ficha {clase.ficha.codigo}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: theme.successSoft,
                      borderColor: theme.successBorder,
                    },
                  ]}>
                  <Text style={[styles.statLabel, { color: theme.success }]}>
                    Con puesto activo
                  </Text>
                  <Text style={[styles.statValue, { color: theme.success }]}>
                    {registrados}
                  </Text>
                  <Text style={[styles.statHint, { color: theme.textSecondary }]}>
                    Registro abierto
                  </Text>
                </View>

                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: theme.dangerSoft,
                      borderColor: theme.dangerBorder,
                    },
                  ]}>
                  <Text style={[styles.statLabel, { color: theme.danger }]}>
                    Pendientes
                  </Text>
                  <Text style={[styles.statValue, { color: theme.danger }]}>
                    {pendientes}
                  </Text>
                  <Text style={[styles.statHint, { color: theme.textSecondary }]}>
                    Sin registrar puesto
                  </Text>
                </View>

                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}>
                  <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                    Equipos en uso
                  </Text>
                  <Text style={[styles.statValue, { color: theme.info }]}>
                    {totalEquiposEnUso}
                  </Text>
                  <Text style={[styles.statHint, { color: theme.textSecondary }]}>
                    Activos vinculados
                  </Text>
                </View>
              </View>
            </>
          ) : null}

          <View style={styles.tabs}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: pestana === 'seguimiento' }}
              onPress={() => setPestana('seguimiento')}
              style={[
                styles.tab,
                {
                  backgroundColor:
                    pestana === 'seguimiento'
                      ? theme.brand
                      : theme.backgroundElement,
                  borderColor:
                    pestana === 'seguimiento' ? theme.brand : theme.border,
                },
              ]}>
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      pestana === 'seguimiento'
                        ? theme.brandText
                        : theme.textSecondary,
                  },
                ]}>
                Seguimiento en vivo
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: pestana === 'historial' }}
              onPress={() => setPestana('historial')}
              style={[
                styles.tab,
                {
                  backgroundColor:
                    pestana === 'historial' ? theme.brand : theme.backgroundElement,
                  borderColor:
                    pestana === 'historial' ? theme.brand : theme.border,
                },
              ]}>
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      pestana === 'historial'
                        ? theme.brandText
                        : theme.textSecondary,
                  },
                ]}>
                Historial
              </Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={refrescando}
            onPress={() => void refrescarTodo()}
            style={[
              styles.refreshButton,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.border,
              },
              refrescando && styles.disabled,
            ]}>
            {refrescando ? (
              <ActivityIndicator color={theme.brand} size="small" />
            ) : (
              <Text style={[styles.refreshIcon, { color: theme.info }]}>↻</Text>
            )}
            <Text style={[styles.refreshText, { color: theme.textSecondary }]}>
              {refrescando ? 'Actualizando...' : 'Actualizar'}
            </Text>
          </Pressable>

          {pestana === 'seguimiento' ? (
            <View style={styles.section}>
              {clase ? (
                <View
                  style={[
                    styles.rosterCard,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}>
                  <View style={styles.rosterHeader}>
                    <Text style={[styles.rosterTitle, { color: theme.text }]}>
                      Aprendices de la ficha {clase.ficha.codigo}
                    </Text>
                    <Text
                      style={[
                        styles.rosterSubtitle,
                        { color: theme.textSecondary },
                      ]}>
                      En verde si mantienen un puesto registrado; en rojo si aún
                      no lo registran.
                    </Text>
                  </View>

                  <TextInput
                    value={busqueda}
                    onChangeText={setBusqueda}
                    placeholder="Buscar por nombre, documento o equipo"
                    placeholderTextColor={theme.placeholder}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.searchInput,
                      {
                        backgroundColor: theme.input,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />

                  {aprendices.length === 0 ? (
                    <View style={styles.emptyRoster}>
                      <Text style={[styles.emptyTitle, { color: theme.text }]}>
                        La ficha no tiene aprendices matriculados.
                      </Text>
                    </View>
                  ) : aprendicesFiltrados.length === 0 ? (
                    <View style={styles.emptyRoster}>
                      <Text style={[styles.emptyTitle, { color: theme.text }]}>
                        No hay aprendices que coincidan con la búsqueda.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.rosterList}>
                      {aprendicesFiltrados.map(({ usuario: aprendiz, registroAbierto }) => {
                        const registrado = registroAbierto !== null;

                        return (
                          <View
                            key={aprendiz.id_usuario}
                            style={[
                              styles.aprendizCard,
                              {
                                backgroundColor: registrado
                                  ? theme.successSoft
                                  : theme.dangerSoft,
                                borderColor: registrado
                                  ? theme.successBorder
                                  : theme.dangerBorder,
                                borderLeftColor: registrado
                                  ? theme.success
                                  : theme.danger,
                              },
                            ]}>
                            <View style={styles.aprendizTop}>
                              <View
                                style={[
                                  styles.aprendizAvatar,
                                  {
                                    backgroundColor: theme.backgroundElement,
                                    borderColor: registrado
                                      ? theme.success
                                      : theme.danger,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.aprendizAvatarText,
                                    {
                                      color: registrado
                                        ? theme.success
                                        : theme.danger,
                                    },
                                  ]}>
                                  {iniciales(aprendiz)}
                                </Text>
                              </View>

                              <View style={styles.aprendizText}>
                                <Text
                                  style={[
                                    styles.aprendizName,
                                    { color: theme.text },
                                  ]}>
                                  {nombreCompleto(aprendiz)}
                                </Text>
                                <Text
                                  style={[
                                    styles.aprendizMeta,
                                    { color: theme.textSecondary },
                                  ]}>
                                  Doc. {aprendiz.documento}
                                </Text>
                              </View>

                              <StatusPill
                                label={registrado ? 'Registrado' : 'Pendiente'}
                                tone={registrado ? 'success' : 'danger'}
                              />
                            </View>

                            {registroAbierto ? (
                              <View style={styles.registroBlock}>
                                <Text
                                  style={[
                                    styles.blockLabel,
                                    { color: theme.textSecondary },
                                  ]}>
                                  Equipos vinculados
                                </Text>
                                <View style={styles.chips}>
                                  {registroAbierto.registro_uso_activo.map((item) => (
                                    <View
                                      key={`${registroAbierto.id_registro}-${item.id_activo}`}
                                      style={[
                                        styles.chip,
                                        {
                                          backgroundColor: theme.backgroundElement,
                                          borderColor: theme.successBorder,
                                        },
                                      ]}>
                                      <Text
                                        style={[
                                          styles.chipText,
                                          { color: theme.text },
                                        ]}>
                                        {etiquetaTipoActivo(item.activo.tipo)}:{' '}
                                        {item.activo.codigo_barras}
                                      </Text>
                                    </View>
                                  ))}
                                </View>
                                <Text
                                  style={[
                                    styles.registroMeta,
                                    { color: theme.textSecondary },
                                  ]}>
                                  Registro #{registroAbierto.id_registro} ·{' '}
                                  {formatearFechaHora(
                                    registroAbierto.fecha_hora_registro,
                                  )}{' '}
                                  ·{' '}
                                  {formatearDuracion(
                                    registroAbierto.fecha_hora_registro,
                                    null,
                                  )}
                                </Text>
                              </View>
                            ) : (
                              <Text
                                style={[
                                  styles.pendingText,
                                  { color: theme.danger },
                                ]}>
                                Aún no registra puesto en esta clase.
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}

                  <View style={[styles.rosterFooter, { borderColor: theme.border }]}>
                    <Text style={[styles.footerCount, { color: theme.success }]}>
                      ● {registrados} registrados
                    </Text>
                    <Text style={[styles.footerCount, { color: theme.danger }]}>
                      ● {pendientes} pendientes
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionHeaderText}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Historial de puestos impartidos
                  </Text>
                  <Text
                    style={[
                      styles.sectionSubtitle,
                      { color: theme.textSecondary },
                    ]}>
                    Registros reales de tus clases, con aprendiz, ambiente y equipos.
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={cargandoHistorial}
                  onPress={() => void cargarHistorial()}
                  style={[
                    styles.historyRefresh,
                    {
                      backgroundColor: theme.backgroundSelected,
                      borderColor: theme.border,
                    },
                    cargandoHistorial && styles.disabled,
                  ]}>
                  <Text style={[styles.historyRefreshText, { color: theme.info }]}>
                    {cargandoHistorial ? 'Cargando...' : 'Actualizar'}
                  </Text>
                </Pressable>
              </View>

              <HistoryList
                registros={historial}
                cargando={cargandoHistorial}
                error={errorHistorial}
                mostrarAprendiz
              />
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.six,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '900',
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  userName: {
    fontSize: 16,
    fontWeight: '900',
  },
  userMeta: {
    fontSize: 10,
    fontWeight: '600',
  },
  logoutButton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: 7,
  },
  logoutText: {
    fontSize: 10,
    fontWeight: '800',
  },
  stateCard: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  stateText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  stateHint: {
    fontSize: 11,
    lineHeight: 16,
  },
  stateButton: {
    alignSelf: 'flex-start',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    marginTop: Spacing.one,
  },
  stateButtonText: {
    fontSize: 12,
    fontWeight: '800',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  statCard: {
    width: '48%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: 2,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 32,
  },
  statHint: {
    fontSize: 9,
    fontWeight: '600',
  },
  tabs: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  tab: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two + 2,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '800',
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
  },
  refreshIcon: {
    fontSize: 15,
    fontWeight: '900',
  },
  refreshText: {
    fontSize: 11,
    fontWeight: '700',
  },
  section: {
    gap: Spacing.three,
  },
  rosterCard: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  rosterHeader: {
    gap: 2,
  },
  rosterTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  rosterSubtitle: {
    fontSize: 11,
    lineHeight: 16,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyRoster: {
    paddingVertical: Spacing.five,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  rosterList: {
    gap: Spacing.two,
  },
  aprendizCard: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: Spacing.three,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  aprendizTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  aprendizAvatar: {
    width: 38,
    height: 38,
    borderRadius: Spacing.two,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aprendizAvatarText: {
    fontSize: 12,
    fontWeight: '900',
  },
  aprendizText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  aprendizName: {
    fontSize: 13,
    fontWeight: '800',
  },
  aprendizMeta: {
    fontSize: 10,
    fontWeight: '600',
  },
  registroBlock: {
    gap: Spacing.one,
    paddingTop: Spacing.one,
  },
  blockLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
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
  registroMeta: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '600',
  },
  pendingText: {
    fontSize: 11,
    fontWeight: '700',
  },
  rosterFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
    borderTopWidth: 1,
    paddingTop: Spacing.two,
  },
  footerCount: {
    fontSize: 10,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  sectionHeaderText: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  sectionSubtitle: {
    fontSize: 11,
    lineHeight: 16,
  },
  historyRefresh: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
  },
  historyRefreshText: {
    fontSize: 10,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.55,
  },
});
