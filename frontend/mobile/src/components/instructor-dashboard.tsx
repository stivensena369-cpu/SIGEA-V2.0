import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps } from 'react';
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

import { AppHeader } from '@/components/app-header';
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
  getNovedadesMobile,
} from '@/services/api';
import {
  etiquetaTipoActivo,
  iniciales,
  nombreCompleto,
  normalizarTipoComponente,
  type ClaseActiva,
  type NovedadActivo,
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
type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface AprendizEstado {
  usuario: Usuario;
  registroAbierto: RegistroUso | null;
}

function iconoEquipo(tipo?: string | null): MciName {
  const normalizado = normalizarTipoComponente(tipo);

  if (normalizado === 'teclado') return 'keyboard-outline';
  if (normalizado === 'mouse') return 'mouse';
  if (normalizado === 'torre') return 'desktop-tower-monitor';
  return 'monitor';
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
  const [novedades, setNovedades] = useState<NovedadActivo[]>([]);
  const [cargandoNovedades, setCargandoNovedades] = useState(true);
  const [errorNovedades, setErrorNovedades] = useState('');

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

  const cargarNovedades = useCallback(async () => {
    setCargandoNovedades(true);
    setErrorNovedades('');
    try {
      const respuesta = await getNovedadesMobile();
      setNovedades(respuesta.data);
    } catch (error) {
      setErrorNovedades(getErrorMessage(error));
    } finally {
      setCargandoNovedades(false);
    }
  }, []);

  useEffect(() => {
    void cargarClase();
    void cargarHistorial();
    void cargarNovedades();
  }, [cargarClase, cargarHistorial, cargarNovedades]);

  const refrescarTodo = useCallback(async () => {
    setRefrescando(true);

    try {
      await Promise.all([cargarClase(true), cargarHistorial(), cargarNovedades()]);
      avisar('success', 'Datos de la clase actualizados correctamente.');
    } finally {
      setRefrescando(false);
    }
  }, [avisar, cargarClase, cargarHistorial, cargarNovedades]);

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

  const etiquetaResumen = `${registrados} de ${aprendices.length}`;
  const detalleResumen =
    pendientes === 0
      ? 'Todos los aprendices registraron su puesto en esta clase.'
      : `${pendientes} aprendiz(ces) aún no registran puesto.`;
  const tonoResumen =
    pendientes === 0 ? 'success' : registrados > 0 ? 'warning' : 'danger';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.brand }]}>
      <StatusBar style="light" />
      <AppHeader usuario={usuario} onLogout={() => void logout()} />

      <ScrollView
        style={{ backgroundColor: theme.background }}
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
              <View style={styles.stateTitleRow}>
                <Ionicons name="calendar-outline" size={20} color={theme.warning} />
                <Text style={[styles.stateTitle, { color: theme.warning }]}>
                  No tienes una clase activa hoy
                </Text>
              </View>
              <Text style={[styles.stateText, { color: theme.slate700 }]}>
                {mensajeClase ||
                  'No tienes ninguna clase de formación activa en este momento.'}
              </Text>
              <Text style={[styles.stateHint, { color: theme.warning }]}>
                Puedes consultar el historial de puestos de las clases que has
                impartido.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPestana('historial')}
                style={[styles.stateButton, { backgroundColor: '#D97706' }]}>
                <Ionicons name="time-outline" size={14} color="#FFFFFF" />
                <Text style={styles.stateButtonText}>Ver historial</Text>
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
              <View style={styles.stateTitleRow}>
                <Ionicons name="wifi-outline" size={20} color={theme.danger} />
                <Text style={[styles.stateTitle, { color: theme.dangerDark }]}>
                  No se pudo consultar la clase activa
                </Text>
              </View>
              <Text style={[styles.stateText, { color: theme.slate700 }]}>
                {mensajeClase}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void cargarClase()}
                style={[styles.stateButton, { backgroundColor: theme.danger }]}>
                <Ionicons name="refresh" size={14} color="#FFFFFF" />
                <Text style={styles.stateButtonText}>Reintentar</Text>
              </Pressable>
            </View>
          ) : null}

          {clase ? (
            <>
              <ClassSummaryCard
                clase={clase}
                resumenTitulo="Aprendices registrados"
                resumenValor={etiquetaResumen}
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
                  <View style={styles.statTop}>
                    <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                      Aprendices en ficha
                    </Text>
                    <View
                      style={[
                        styles.statIcon,
                        { backgroundColor: 'rgba(19,34,59,0.08)' },
                      ]}>
                      <Ionicons name="people-outline" size={15} color={theme.brand} />
                    </View>
                  </View>
                  <Text style={[styles.statValue, { color: theme.brand }]}>
                    {aprendices.length}
                  </Text>
                  <Text style={[styles.statHint, { color: theme.textMuted }]}>
                    Matrícula de la ficha {clase.ficha.codigo}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: '#A7F3D0',
                    },
                  ]}>
                  <View style={styles.statTop}>
                    <Text style={[styles.statLabel, { color: theme.successDark }]}>
                      Con puesto activo
                    </Text>
                    <View
                      style={[styles.statIcon, { backgroundColor: theme.successSoft }]}>
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={15}
                        color={theme.successDark}
                      />
                    </View>
                  </View>
                  <Text style={[styles.statValue, { color: theme.successDark }]}>
                    {registrados}
                  </Text>
                  <Text style={[styles.statHint, { color: '#059669' }]}>
                    Registro abierto en esta clase
                  </Text>
                </View>

                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: '#FECACA',
                    },
                  ]}>
                  <View style={styles.statTop}>
                    <Text style={[styles.statLabel, { color: theme.danger }]}>
                      Pendientes
                    </Text>
                    <View
                      style={[styles.statIcon, { backgroundColor: theme.dangerSoft }]}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={15}
                        color={theme.danger}
                      />
                    </View>
                  </View>
                  <Text style={[styles.statValue, { color: theme.danger }]}>
                    {pendientes}
                  </Text>
                  <Text style={[styles.statHint, { color: '#EF4444' }]}>
                    Sin registrar puesto aún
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
                  <View style={styles.statTop}>
                    <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                      Equipos en uso
                    </Text>
                    <View
                      style={[
                        styles.statIcon,
                        { backgroundColor: theme.backgroundSelected },
                      ]}>
                      <Ionicons
                        name="layers-outline"
                        size={15}
                        color={theme.slate600}
                      />
                    </View>
                  </View>
                  <Text style={[styles.statValue, { color: theme.brand }]}>
                    {totalEquiposEnUso}
                  </Text>
                  <Text style={[styles.statHint, { color: theme.textMuted }]}>
                    Activos vinculados a puestos abiertos
                  </Text>
                </View>
              </View>
            </>
          ) : null}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsContent}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: pestana === 'seguimiento' }}
              onPress={() => setPestana('seguimiento')}
              style={[
                styles.tab,
                {
                  backgroundColor:
                    pestana === 'seguimiento' ? theme.brand : theme.backgroundElement,
                  borderColor:
                    pestana === 'seguimiento' ? theme.brand : theme.border,
                },
              ]}>
              <Ionicons
                name="people-outline"
                size={15}
                color={pestana === 'seguimiento' ? '#34D399' : theme.textSecondary}
              />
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
              <Ionicons
                name="time-outline"
                size={15}
                color={pestana === 'historial' ? '#34D399' : theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      pestana === 'historial' ? theme.brandText : theme.textSecondary,
                  },
                ]}>
                Historial de Puestos
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={refrescando}
              onPress={() => void refrescarTodo()}
              style={[
                styles.tab,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.borderStrong,
                },
                refrescando && styles.disabled,
              ]}>
              {refrescando ? (
                <ActivityIndicator color={theme.brand} size="small" />
              ) : (
                <Ionicons name="refresh" size={14} color={theme.brand} />
              )}
              <Text style={[styles.tabText, { color: theme.slate700 }]}>
                {refrescando ? 'Actualizando...' : 'Actualizar datos'}
              </Text>
            </Pressable>
          </ScrollView>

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
                      En verde si mantienen un puesto registrado en esta clase; en
                      rojo si aún no lo registran.
                    </Text>
                  </View>

                  <View style={styles.searchWrap}>
                    <Ionicons
                      name="search-outline"
                      size={15}
                      color={theme.textMuted}
                      style={styles.searchIcon}
                    />
                    <TextInput
                      value={busqueda}
                      onChangeText={setBusqueda}
                      placeholder="Buscar por nombre, documento o código..."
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
                  </View>

                  {aprendices.length === 0 ? (
                    <View style={styles.emptyRoster}>
                      <Ionicons
                        name="people-outline"
                        size={30}
                        color={theme.slate300}
                      />
                      <Text style={[styles.emptyTitle, { color: theme.text }]}>
                        La ficha no tiene aprendices matriculados.
                      </Text>
                    </View>
                  ) : aprendicesFiltrados.length === 0 ? (
                    <View style={styles.emptyRoster}>
                      <Ionicons
                        name="search-outline"
                        size={30}
                        color={theme.slate300}
                      />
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
                                backgroundColor: registrado ? '#F0FDF4' : '#FEF2F2',
                                borderColor: registrado ? '#BBF7D0' : '#FECACA',
                              },
                            ]}>
                            <View style={styles.aprendizTop}>
                              <View
                                style={[
                                  styles.aprendizAvatar,
                                  {
                                    backgroundColor: registrado
                                      ? theme.successSoft
                                      : theme.dangerSoft,
                                    borderColor: registrado
                                      ? theme.successBorder
                                      : theme.dangerBorder,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.aprendizAvatarText,
                                    {
                                      color: registrado
                                        ? theme.successDark
                                        : theme.danger,
                                    },
                                  ]}>
                                  {iniciales(aprendiz)}
                                </Text>
                              </View>

                              <View style={styles.aprendizText}>
                                <Text
                                  numberOfLines={1}
                                  style={[styles.aprendizName, { color: theme.text }]}>
                                  {nombreCompleto(aprendiz)}
                                </Text>
                                <Text
                                  numberOfLines={1}
                                  style={[
                                    styles.aprendizMeta,
                                    { color: theme.textSecondary },
                                  ]}>
                                  Doc. {aprendiz.documento} · {aprendiz.email}
                                </Text>
                              </View>

                              <StatusPill
                                label={registrado ? 'Puesto registrado' : 'Pendiente'}
                                tone={registrado ? 'success' : 'danger'}
                              />
                            </View>

                            {registroAbierto ? (
                              <View style={styles.registroBlock}>
                                <Text
                                  style={[
                                    styles.blockLabel,
                                    { color: theme.textMuted },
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
                                      <MaterialCommunityIcons
                                        name={iconoEquipo(item.activo.tipo)}
                                        size={12}
                                        color={theme.brand}
                                      />
                                      <Text
                                        style={[
                                          styles.chipText,
                                          { color: theme.brand },
                                        ]}>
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
                                style={[styles.pendingText, { color: theme.danger }]}>
                                Sin equipos vinculados · Aún no registra puesto en
                                esta clase.
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}

                  <View style={[styles.rosterFooter, { borderColor: theme.border }]}>
                    <View style={styles.footerCountRow}>
                      <View style={styles.footerCount}>
                        <View
                          style={[styles.footerDot, { backgroundColor: theme.success }]}
                        />
                        <Text style={[styles.footerCountText, { color: '#047857' }]}>
                          {registrados} registrados
                        </Text>
                      </View>
                      <View style={styles.footerCount}>
                        <View
                          style={[styles.footerDot, { backgroundColor: theme.danger }]}
                        />
                        <Text style={[styles.footerCountText, { color: theme.danger }]}>
                          {pendientes} pendientes
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.footerLive, { color: theme.textMuted }]}>
                      Datos en vivo · clase #{clase.id_clase}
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
                    Historial de Puestos Impartidos
                  </Text>
                  <Text
                    style={[
                      styles.sectionSubtitle,
                      { color: theme.textSecondary },
                    ]}>
                    Registros reales de las clases que has dictado, con aprendiz,
                    ambiente y equipos.
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={cargandoHistorial}
                  onPress={() => void cargarHistorial()}
                  style={[
                    styles.historyRefresh,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                    cargandoHistorial && styles.disabled,
                  ]}>
                  <Ionicons name="refresh" size={13} color={theme.slate700} />
                  <Text
                    style={[styles.historyRefreshText, { color: theme.slate700 }]}>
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

              <View
                style={[
                  styles.novedadesCard,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                ]}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Novedades reportadas en mis clases
                </Text>
                {errorNovedades ? (
                  <FeedbackBanner tone="error" message={errorNovedades} />
                ) : cargandoNovedades ? (
                  <ActivityIndicator color={theme.brand} />
                ) : novedades.length === 0 ? (
                  <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                    No hay novedades reportadas en tus clases.
                  </Text>
                ) : (
                  novedades.map((novedad) => (
                    <View
                      key={novedad.id_novedad}
                      style={[
                        styles.novedadRow,
                        { borderColor: theme.border, backgroundColor: theme.background },
                      ]}>
                      <Text style={[styles.novedadTitle, { color: theme.text }]}>
                        {novedad.activo.codigo_barras} · {novedad.activo.tipo} ·{' '}
                        {novedad.tipo_novedad ?? 'Novedad'}
                      </Text>
                      <Text style={[styles.novedadMeta, { color: theme.textSecondary }]}>
                        {novedad.severidad ?? 'Sin severidad'} ·{' '}
                        {novedad.estado_novedad ?? 'Estado no definido'} ·{' '}
                        {novedad.usuario.nombres} {novedad.usuario.apellidos} (
                        {novedad.rol_reportante ?? 'Sin rol'})
                      </Text>
                      <Text style={[styles.novedadMeta, { color: theme.textSecondary }]}>
                        Ficha {novedad.clase_formacion?.ficha.codigo ?? 'N/D'} ·{' '}
                        {novedad.clase_formacion?.ambiente.nombre ?? 'Ambiente N/D'}
                      </Text>
                      <Text style={[styles.novedadMeta, { color: theme.textSecondary }]}>
                        {novedad.descripcion}
                      </Text>
                      {novedad.fecha_reporte ? (
                        <Text style={[styles.novedadMeta, { color: theme.textMuted }]}>
                          {formatearFechaHora(novedad.fecha_reporte)}
                        </Text>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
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
  stateCard: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  stateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  stateTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '900',
  },
  stateText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  stateHint: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '600',
  },
  stateButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    marginTop: Spacing.one,
  },
  stateButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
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
    borderRadius: 14,
    padding: Spacing.three,
    gap: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 4,
  },
  statLabel: {
    flex: 1,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  statIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 32,
    marginTop: 2,
  },
  statHint: {
    fontSize: 8,
    lineHeight: 12,
    fontWeight: '600',
  },
  tabsContent: {
    gap: Spacing.two,
    paddingBottom: 2,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '800',
  },
  section: {
    gap: Spacing.three,
  },
  novedadesCard: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  novedadRow: {
    borderWidth: 1,
    borderRadius: 10,
    padding: Spacing.two,
    gap: 4,
  },
  novedadTitle: {
    fontSize: 11,
    fontWeight: '800',
  },
  novedadMeta: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '500',
  },
  rosterCard: {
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
  rosterHeader: {
    gap: 3,
  },
  rosterTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  rosterSubtitle: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '500',
  },
  searchWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: 10,
    zIndex: 1,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingLeft: 32,
    paddingRight: 10,
    paddingVertical: 9,
    fontSize: 11,
    fontWeight: '600',
  },
  emptyRoster: {
    paddingVertical: Spacing.five,
    alignItems: 'center',
    gap: Spacing.two,
  },
  emptyTitle: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  rosterList: {
    gap: Spacing.two,
  },
  aprendizCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  aprendizTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  aprendizAvatar: {
    width: 36,
    height: 36,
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
    minWidth: 0,
    gap: 1,
  },
  aprendizName: {
    fontSize: 12,
    fontWeight: '800',
  },
  aprendizMeta: {
    fontSize: 9,
    fontWeight: '600',
  },
  registroBlock: {
    gap: 4,
    paddingTop: 2,
  },
  blockLabel: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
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
  registroMeta: {
    fontSize: 9,
    lineHeight: 14,
    fontWeight: '600',
  },
  pendingText: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '700',
  },
  rosterFooter: {
    borderTopWidth: 1,
    paddingTop: Spacing.two,
    gap: 5,
  },
  footerCountRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  footerCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  footerCountText: {
    fontSize: 9,
    fontWeight: '800',
  },
  footerLive: {
    fontSize: 8,
    fontWeight: '600',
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
    fontSize: 15,
    fontWeight: '900',
  },
  sectionSubtitle: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '500',
  },
  historyRefresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: Spacing.two,
    paddingVertical: 7,
  },
  historyRefreshText: {
    fontSize: 9,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.55,
  },
});
