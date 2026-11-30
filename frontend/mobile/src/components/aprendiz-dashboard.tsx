import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { ScannerModal } from '@/components/scanner-modal';
import { StatusPill } from '@/components/status-pill';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import {
  ApiError,
  finalizarPuestoMobile,
  getClaseActivaMobile,
  getHistorialMobile,
  registrarPuestoMobile,
} from '@/services/api';
import {
  normalizarTipoComponente,
  obtenerRegistroAbierto,
  type Activo,
  type ClaseActiva,
  type ComponentePuesto,
  type RegistroUso,
  type TipoComponente,
} from '@/types';
import { formatearFechaHora, getErrorMessage } from '@/utils/format';

type EstadoCarga = 'cargando' | 'listo' | 'sin-clase' | 'error';
type Pestana = 'registro' | 'historial';
type Banner = { tone: FeedbackTone; message: string } | null;
type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const SLOTS_BASE: ComponentePuesto[] = [
  { tipo: 'monitor', etiqueta: 'Monitor Principal', descripcion: 'Pantalla asignada al puesto' },
  { tipo: 'teclado', etiqueta: 'Teclado', descripcion: 'Teclado USB del puesto' },
  { tipo: 'mouse', etiqueta: 'Mouse', descripcion: 'Ratón óptico del puesto' },
];

const SLOT_TORRE: ComponentePuesto = {
  tipo: 'torre',
  etiqueta: 'Torre CPU',
  descripcion: 'Unidad central del computador',
};

function iconoComponente(tipo: TipoComponente): MciName {
  if (tipo === 'teclado') return 'keyboard-outline';
  if (tipo === 'mouse') return 'mouse';
  if (tipo === 'torre') return 'desktop-tower-monitor';
  return 'monitor';
}

export function AprendizDashboard() {
  const theme = useTheme();
  const { usuario, logout } = useAuth();

  const [pestana, setPestana] = useState<Pestana>('registro');
  const [clase, setClase] = useState<ClaseActiva | null>(null);
  const [estadoClase, setEstadoClase] = useState<EstadoCarga>('cargando');
  const [mensajeClase, setMensajeClase] = useState('');

  const [historial, setHistorial] = useState<RegistroUso[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [errorHistorial, setErrorHistorial] = useState('');

  const [codigos, setCodigos] = useState<Partial<Record<TipoComponente, string>>>({});
  const [borradores, setBorradores] = useState<Partial<Record<TipoComponente, string>>>({});
  const [erroresSlot, setErroresSlot] = useState<
    Partial<Record<TipoComponente, string | undefined>>
  >({});
  const [escaneando, setEscaneando] = useState<TipoComponente | null>(null);

  const [registrando, setRegistrando] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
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

  const recargar = useCallback(async () => {
    setRefrescando(true);
    try {
      await Promise.all([cargarClase(true), cargarHistorial()]);
    } finally {
      setRefrescando(false);
    }
  }, [cargarClase, cargarHistorial]);

  const registroActivo = useMemo(
    () => obtenerRegistroAbierto(clase?.registro_uso),
    [clase],
  );

  const slots = useMemo<ComponentePuesto[]>(
    () => (clase?.ambiente.tiene_torre ? [...SLOTS_BASE, SLOT_TORRE] : SLOTS_BASE),
    [clase?.ambiente.tiene_torre],
  );

  const activosVinculados = useMemo<Partial<Record<TipoComponente, Activo>>>(() => {
    const mapa: Partial<Record<TipoComponente, Activo>> = {};

    registroActivo?.registro_uso_activo.forEach((item) => {
      const tipo = normalizarTipoComponente(item.activo.tipo);
      if (tipo) mapa[tipo] = item.activo;
    });

    return mapa;
  }, [registroActivo]);

  const listos = useMemo(
    () =>
      slots.filter((slot) =>
        Boolean(
          registroActivo ? activosVinculados[slot.tipo] : codigos[slot.tipo],
        ),
      ).length,
    [activosVinculados, codigos, registroActivo, slots],
  );

  const totalSlots = slots.length;
  const progreso = totalSlots === 0 ? 0 : Math.round((listos / totalSlots) * 100);
  const puestoCompleto = totalSlots > 0 && listos === totalSlots;
  const estaEnUso = registroActivo !== null;

  const etiquetaResumen = estaEnUso
    ? 'Puesto activo'
    : puestoCompleto
      ? 'Listo para confirmar'
      : `${listos} de ${totalSlots} componentes`;

  const detalleResumen = estaEnUso
    ? `Registro #${registroActivo?.id_registro} iniciado. Los equipos están vinculados a tu nombre.`
    : puestoCompleto
      ? 'Todos los componentes obligatorios están vinculados. Confirma para registrar el puesto.'
      : `Faltan ${totalSlots - listos} componentes por vincular.`;

  const tonoResumen = estaEnUso || puestoCompleto
    ? 'success'
    : listos > 0
      ? 'warning'
      : 'danger';

  const vincularCodigo = (tipo: TipoComponente, codigo: string) => {
    const limpio = codigo.trim();
    const etiqueta = slots.find((slot) => slot.tipo === tipo)?.etiqueta ?? 'componente';

    if (!limpio) {
      setErroresSlot((prev) => ({ ...prev, [tipo]: 'Ingresa un código de barras.' }));
      return;
    }

    setEscaneando(null);

    const usadoEnOtroSlot = slots.some(
      (slot) =>
        slot.tipo !== tipo &&
        Boolean(codigos[slot.tipo]) &&
        codigos[slot.tipo] === limpio,
    );

    if (usadoEnOtroSlot) {
      setErroresSlot((prev) => ({
        ...prev,
        [tipo]: 'Ese código ya está vinculado a otro componente.',
      }));
      return;
    }

    setCodigos((prev) => ({ ...prev, [tipo]: limpio }));
    setBorradores((prev) => ({ ...prev, [tipo]: '' }));
    setErroresSlot((prev) => ({ ...prev, [tipo]: undefined }));
    avisar('success', `Código ${limpio} vinculado a ${etiqueta}.`);
  };

  const quitarCodigo = (tipo: TipoComponente) => {
    setCodigos((prev) => {
      const siguiente = { ...prev };
      delete siguiente[tipo];
      return siguiente;
    });
  };

  const confirmarPuesto = async () => {
    if (!puestoCompleto) {
      avisar('error', 'Debes vincular todos los componentes obligatorios antes de confirmar.');
      return;
    }

    const codigosEnviar = slots
      .map((slot) => codigos[slot.tipo] ?? '')
      .filter((codigo): codigo is string => Boolean(codigo));

    if (new Set(codigosEnviar).size !== codigosEnviar.length) {
      avisar('error', 'No se permiten códigos duplicados en el mismo puesto.');
      return;
    }

    setRegistrando(true);

    try {
      const respuesta = await registrarPuestoMobile(codigosEnviar);
      setCodigos({});
      setBorradores({});
      setErroresSlot({});
      avisar('success', respuesta.message || 'Puesto de trabajo registrado exitosamente.');
      await Promise.all([cargarClase(true), cargarHistorial()]);
    } catch (error) {
      avisar('error', getErrorMessage(error));

      if (error instanceof ApiError && error.status === 409) {
        await cargarClase(true);
      }
    } finally {
      setRegistrando(false);
    }
  };

  const ejecutarFinalizacion = async () => {
    setFinalizando(true);

    try {
      const respuesta = await finalizarPuestoMobile();
      avisar('success', respuesta.message || 'Puesto de trabajo finalizado correctamente.');
      await Promise.all([cargarClase(true), cargarHistorial()]);
    } catch (error) {
      avisar('error', getErrorMessage(error));
      await cargarClase(true);
    } finally {
      setFinalizando(false);
    }
  };

  const confirmarFinalizacion = () => {
    if (!registroActivo) return;

    Alert.alert(
      'Finalizar y entregar puesto',
      `Se cerrará el registro #${registroActivo.id_registro} y los ${registroActivo.registro_uso_activo.length} equipos volverán a estar disponibles.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, entregar',
          style: 'destructive',
          onPress: () => void ejecutarFinalizacion(),
        },
      ],
    );
  };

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
            onRefresh={() => void recargar()}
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
                Puedes consultar tu historial de puestos y activos registrados.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPestana('historial')}
                style={[styles.stateButton, { backgroundColor: '#D97706' }]}>
                <Ionicons name="time-outline" size={14} color="#FFFFFF" />
                <Text style={styles.stateButtonText}>Ver mi historial</Text>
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
            <ClassSummaryCard
              clase={clase}
              resumenTitulo="Estado del puesto"
              resumenValor={etiquetaResumen}
              resumenDetalle={detalleResumen}
              porcentaje={progreso}
              resumenTone={tonoResumen}
            />
          ) : null}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsContent}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: pestana === 'registro' }}
              onPress={() => setPestana('registro')}
              style={[
                styles.tab,
                {
                  backgroundColor:
                    pestana === 'registro' ? theme.brand : theme.backgroundElement,
                  borderColor:
                    pestana === 'registro' ? theme.brand : theme.border,
                },
              ]}>
              <Ionicons
                name="checkbox-outline"
                size={15}
                color={pestana === 'registro' ? '#34D399' : theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      pestana === 'registro' ? theme.brandText : theme.textSecondary,
                  },
                ]}>
                Registro de Puesto Actual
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
                Mi Historial de Puestos
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={refrescando}
              onPress={() => void recargar()}
              style={[
                styles.tab,
                styles.refreshTab,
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

          {pestana === 'registro' ? (
            <View style={styles.section}>
              {clase && estadoClase === 'listo' ? (
                <>
                  <View
                    style={[
                      styles.instructions,
                      {
                        backgroundColor: 'rgba(19,34,59,0.05)',
                        borderColor: 'rgba(19,34,59,0.22)',
                      },
                    ]}>
                    <View style={styles.instructionsTextRow}>
                      <Ionicons name="qr-code-outline" size={18} color={theme.brand} />
                      <Text style={[styles.instructionsText, { color: theme.brand }]}>
                        <Text style={styles.instructionsStrong}>Instrucciones: </Text>
                        vincula el monitor, teclado, mouse
                        {clase.ambiente.tiene_torre ? ' y torre' : ''} de tu puesto.
                        Puedes digitar el código de barras o escanearlo con la cámara.
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.counterBadge,
                        {
                          backgroundColor: theme.backgroundElement,
                          borderColor: 'rgba(19,34,59,0.22)',
                        },
                      ]}>
                      <Text style={[styles.counterText, { color: theme.brand }]}>
                        {listos} / {totalSlots}
                      </Text>
                    </View>
                  </View>

                  {estaEnUso && registroActivo ? (
                    <View
                      style={[
                        styles.activeBanner,
                        {
                          backgroundColor: '#ECFDF5',
                          borderColor: theme.successBorder,
                        },
                      ]}>
                      <Ionicons
                        name="shield-checkmark"
                        size={22}
                        color={theme.successDark}
                      />
                      <View style={styles.activeBannerText}>
                        <Text style={[styles.activeTitle, { color: theme.successDark }]}>
                          Puesto de trabajo activo
                        </Text>
                        <Text style={[styles.activeDetail, { color: theme.slate700 }]}>
                          Registro #{registroActivo.id_registro} iniciado el{' '}
                          {formatearFechaHora(registroActivo.fecha_hora_registro)}. Los
                          equipos ya están vinculados a tu nombre.
                        </Text>
                      </View>
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>En uso</Text>
                      </View>
                    </View>
                  ) : null}

                  {slots.map((slot) => {
                    const activoVinculado = activosVinculados[slot.tipo];
                    const codigoLocal = codigos[slot.tipo];
                    const errorSlot = erroresSlot[slot.tipo];
                    const estaListo = Boolean(activoVinculado || codigoLocal);

                    return (
                      <View
                        key={slot.tipo}
                        style={[
                          styles.slotCard,
                          {
                            backgroundColor: theme.backgroundElement,
                            borderColor: estaListo ? theme.successBorder : theme.border,
                          },
                        ]}>
                        <View style={styles.slotTop}>
                          <StatusPill
                            label={estaListo ? 'Vinculado' : 'Pendiente'}
                            tone={estaListo ? 'success' : 'danger'}
                          />
                          <Text style={[styles.slotType, { color: theme.textMuted }]}>
                            {slot.tipo.toUpperCase()}
                          </Text>
                        </View>

                        <View style={styles.slotMain}>
                          <View
                            style={[
                              styles.slotIconBox,
                              {
                                backgroundColor: estaListo
                                  ? '#ECFDF5'
                                  : theme.backgroundSelected,
                              },
                            ]}>
                            <MaterialCommunityIcons
                              name={iconoComponente(slot.tipo)}
                              size={26}
                              color={estaListo ? theme.successDark : theme.slate600}
                            />
                          </View>
                          <View style={styles.slotTitleBlock}>
                            <Text style={[styles.slotTitle, { color: theme.text }]}>
                              {slot.etiqueta}
                            </Text>
                            <Text
                              style={[
                                styles.slotDescription,
                                { color: theme.textSecondary },
                              ]}>
                              {slot.descripcion}
                            </Text>
                          </View>
                        </View>

                        <View style={[styles.slotDivider, { borderColor: theme.border }]}>
                          {activoVinculado ? (
                            <View style={styles.assetBlock}>
                              <View style={styles.assetRow}>
                                <Text
                                  style={[
                                    styles.assetLabel,
                                    { color: theme.textSecondary },
                                  ]}>
                                  Código
                                </Text>
                                <Text
                                  style={[
                                    styles.assetValue,
                                    styles.mono,
                                    { color: theme.brand },
                                  ]}>
                                  {activoVinculado.codigo_barras}
                                </Text>
                              </View>
                              <View style={styles.assetRow}>
                                <Text
                                  style={[
                                    styles.assetLabel,
                                    { color: theme.textSecondary },
                                  ]}>
                                  Marca
                                </Text>
                                <Text
                                  style={[styles.assetValue, { color: theme.text }]}>
                                  {activoVinculado.marca || 'N/D'}
                                </Text>
                              </View>
                              <View style={styles.assetRow}>
                                <Text
                                  style={[
                                    styles.assetLabel,
                                    { color: theme.textSecondary },
                                  ]}>
                                  Serial
                                </Text>
                                <Text
                                  style={[
                                    styles.assetValue,
                                    styles.mono,
                                    { color: theme.textSecondary },
                                  ]}>
                                  {activoVinculado.serial || 'N/D'}
                                </Text>
                              </View>
                              <View style={styles.linkedRow}>
                                <Ionicons
                                  name="checkmark-circle"
                                  size={14}
                                  color={theme.successDark}
                                />
                                <Text
                                  style={[
                                    styles.linkedText,
                                    { color: theme.successDark },
                                  ]}>
                                  Componente vinculado al puesto
                                </Text>
                              </View>
                            </View>
                          ) : codigoLocal ? (
                            <View style={styles.codeBlock}>
                              <View style={styles.linkedRow}>
                                <Ionicons
                                  name="checkmark-circle"
                                  size={14}
                                  color={theme.successDark}
                                />
                                <Text
                                  style={[
                                    styles.linkedText,
                                    { color: theme.successDark },
                                  ]}>
                                  Código vinculado
                                </Text>
                              </View>
                              <Text
                                style={[
                                  styles.codeText,
                                  styles.mono,
                                  { color: theme.text },
                                ]}>
                                {codigoLocal}
                              </Text>
                              <Pressable
                                accessibilityRole="button"
                                onPress={() => quitarCodigo(slot.tipo)}
                                hitSlop={8}
                                style={styles.removeRow}>
                                <Ionicons
                                  name="trash-outline"
                                  size={13}
                                  color={theme.danger}
                                />
                                <Text
                                  style={[styles.removeText, { color: theme.danger }]}>
                                  Quitar y cambiar
                                </Text>
                              </Pressable>
                            </View>
                          ) : estaEnUso ? (
                            <Text
                              style={[
                                styles.slotDescription,
                                { color: theme.textSecondary },
                              ]}>
                              Este componente no aparece vinculado al registro activo.
                            </Text>
                          ) : (
                            <View style={styles.slotForm}>
                              <View style={styles.inputWrap}>
                                <Ionicons
                                  name="barcode-outline"
                                  size={15}
                                  color={theme.textMuted}
                                  style={styles.inputIcon}
                                />
                                <TextInput
                                  value={borradores[slot.tipo] ?? ''}
                                  onChangeText={(valor) => {
                                    setBorradores((prev) => ({
                                      ...prev,
                                      [slot.tipo]: valor,
                                    }));
                                    if (errorSlot) {
                                      setErroresSlot((prev) => ({
                                        ...prev,
                                        [slot.tipo]: undefined,
                                      }));
                                    }
                                  }}
                                  onSubmitEditing={() =>
                                    vincularCodigo(
                                      slot.tipo,
                                      borradores[slot.tipo] ?? '',
                                    )
                                  }
                                  placeholder="Código de barras"
                                  placeholderTextColor={theme.placeholder}
                                  autoCapitalize="none"
                                  autoCorrect={false}
                                  returnKeyType="done"
                                  style={[
                                    styles.input,
                                    {
                                      backgroundColor: theme.input,
                                      borderColor: errorSlot
                                        ? theme.dangerBorder
                                        : theme.inputBorder,
                                      color: theme.text,
                                    },
                                  ]}
                                />
                              </View>
                              {errorSlot ? (
                                <Text
                                  style={[styles.inputError, { color: theme.danger }]}>
                                  {errorSlot}
                                </Text>
                              ) : null}

                              <Pressable
                                accessibilityRole="button"
                                onPress={() =>
                                  vincularCodigo(
                                    slot.tipo,
                                    borradores[slot.tipo] ?? '',
                                  )
                                }
                                style={({ pressed }) => [
                                  styles.linkButton,
                                  { backgroundColor: theme.brand },
                                  pressed && styles.pressed,
                                ]}>
                                <Ionicons
                                  name="link-outline"
                                  size={15}
                                  color="#FFFFFF"
                                />
                                <Text style={styles.linkButtonText}>
                                  Vincular código
                                </Text>
                              </Pressable>

                              <Pressable
                                accessibilityRole="button"
                                onPress={() => setEscaneando(slot.tipo)}
                                style={({ pressed }) => [
                                  styles.scanButton,
                                  {
                                    backgroundColor: theme.backgroundElement,
                                    borderColor: theme.brand,
                                  },
                                  pressed && styles.pressed,
                                ]}>
                                <Ionicons
                                  name="camera-outline"
                                  size={16}
                                  color={theme.brand}
                                />
                                <Text
                                  style={[
                                    styles.scanButtonText,
                                    { color: theme.brand },
                                  ]}>
                                  Escanear con cámara
                                </Text>
                              </Pressable>
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })}

                  <View
                    style={[
                      styles.confirmCard,
                      {
                        backgroundColor: theme.surfaceMuted,
                        borderColor: theme.border,
                      },
                    ]}>
                    <View style={styles.confirmHeader}>
                      <View style={styles.confirmTextBlock}>
                        <Text style={[styles.confirmTitle, { color: theme.text }]}>
                          {estaEnUso
                            ? 'Tu puesto está en uso'
                            : 'Confirmación del puesto'}
                        </Text>
                        <Text
                          style={[
                            styles.confirmText,
                            { color: theme.textSecondary },
                          ]}>
                          {estaEnUso
                            ? 'Al finalizar, los equipos quedarán disponibles y se cerrará tu registro en la clase.'
                            : 'El sistema valida que los componentes existan, estén disponibles y correspondan al ambiente de la clase.'}
                        </Text>
                      </View>
                      {estaEnUso ? (
                        <View style={styles.inUseBadge}>
                          <Text style={styles.inUseBadgeText}>En uso</Text>
                        </View>
                      ) : null}
                    </View>

                    {estaEnUso ? (
                      <View style={styles.confirmActions}>
                        <Pressable
                          accessibilityRole="button"
                          disabled={finalizando}
                          onPress={() => void recargar()}
                          style={[
                            styles.secondaryButton,
                            {
                              backgroundColor: theme.backgroundElement,
                              borderColor: theme.borderStrong,
                            },
                          ]}>
                          <Ionicons
                            name="refresh"
                            size={14}
                            color={theme.slate700}
                          />
                          <Text
                            style={[
                              styles.secondaryButtonText,
                              { color: theme.slate700 },
                            ]}>
                            Refrescar puesto
                          </Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          disabled={finalizando}
                          onPress={confirmarFinalizacion}
                          style={[
                            styles.primaryButton,
                            { backgroundColor: '#059669' },
                            finalizando && styles.disabled,
                          ]}>
                          {finalizando ? (
                            <ActivityIndicator color="#FFFFFF" size="small" />
                          ) : (
                            <Ionicons
                              name="checkmark-done"
                              size={16}
                              color="#FFFFFF"
                            />
                          )}
                          <Text style={styles.primaryButtonText}>
                            {finalizando
                              ? 'Finalizando...'
                              : 'Finalizar y Entregar Puesto'}
                          </Text>
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        disabled={!puestoCompleto || registrando}
                        onPress={() => void confirmarPuesto()}
                        style={[
                          styles.primaryButton,
                          {
                            backgroundColor:
                              puestoCompleto && !registrando
                                ? '#059669'
                                : theme.backgroundSelected,
                          },
                          (!puestoCompleto || registrando) && styles.disabled,
                        ]}>
                        {registrando ? (
                          <ActivityIndicator
                            color="#FFFFFF"
                            size="small"
                          />
                        ) : (
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={16}
                            color={
                              puestoCompleto ? '#FFFFFF' : theme.textSecondary
                            }
                          />
                        )}
                        <Text
                          style={[
                            styles.primaryButtonText,
                            {
                              color:
                                puestoCompleto && !registrando
                                  ? '#FFFFFF'
                                  : theme.textSecondary,
                            },
                          ]}>
                          {registrando
                            ? 'Registrando...'
                            : 'Confirmar y Registrar Puesto'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </>
              ) : null}
            </View>
          ) : (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionHeaderText}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Historial de Puestos y Activos
                  </Text>
                  <Text
                    style={[
                      styles.sectionSubtitle,
                      { color: theme.textSecondary },
                    ]}>
                    Registros reales asociados a tu usuario, con clase, ambiente,
                    instructor y equipos.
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
                  <Ionicons
                    name="refresh"
                    size={13}
                    color={theme.slate700}
                  />
                  <Text
                    style={[
                      styles.historyRefreshText,
                      { color: theme.slate700 },
                    ]}>
                    {cargandoHistorial ? 'Cargando...' : 'Actualizar'}
                  </Text>
                </Pressable>
              </View>

              <HistoryList
                registros={historial}
                cargando={cargandoHistorial}
                error={errorHistorial}
                mostrarInstructor
              />
            </View>
          )}
        </View>
      </ScrollView>

      <ScannerModal
        visible={escaneando !== null}
        etiqueta={
          slots.find((slot) => slot.tipo === escaneando)?.etiqueta ?? 'componente'
        }
        onClose={() => setEscaneando(null)}
        onScan={(codigo) => {
          if (escaneando) vincularCodigo(escaneando, codigo);
        }}
      />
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
  refreshTab: {
    borderStyle: 'solid',
  },
  tabText: {
    fontSize: 11,
    fontWeight: '800',
  },
  section: {
    gap: Spacing.three,
  },
  instructions: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  instructionsTextRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  instructionsText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
  },
  instructionsStrong: {
    fontWeight: '900',
  },
  counterBadge: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  counterText: {
    fontSize: 11,
    fontWeight: '900',
  },
  activeBanner: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  activeBannerText: {
    flex: 1,
    gap: 2,
  },
  activeTitle: {
    fontSize: 13,
    fontWeight: '900',
  },
  activeDetail: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '500',
  },
  activeBadge: {
    backgroundColor: '#10B981',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activeBadgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  slotCard: {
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
  slotTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  slotType: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  slotMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  slotIconBox: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotTitleBlock: {
    flex: 1,
    gap: 2,
  },
  slotTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  slotDescription: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '500',
  },
  slotDivider: {
    borderTopWidth: 1,
    paddingTop: Spacing.two,
  },
  assetBlock: {
    gap: 5,
  },
  assetRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  assetLabel: {
    width: 50,
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    paddingTop: 1,
  },
  assetValue: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  mono: {
    fontFamily: 'monospace',
  },
  linkedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  linkedText: {
    fontSize: 10,
    fontWeight: '800',
  },
  codeBlock: {
    gap: 4,
  },
  codeText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  removeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  removeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  slotForm: {
    gap: Spacing.two,
  },
  inputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: 10,
    zIndex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingLeft: 32,
    paddingRight: 10,
    paddingVertical: 9,
    fontSize: 12,
    fontWeight: '700',
  },
  inputError: {
    fontSize: 9,
    fontWeight: '700',
  },
  linkButton: {
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  linkButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  scanButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  scanButtonText: {
    fontSize: 11,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.82,
  },
  confirmCard: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  confirmHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  confirmTextBlock: {
    flex: 1,
    gap: 3,
  },
  confirmTitle: {
    fontSize: 14,
    fontWeight: '900',
  },
  confirmText: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '500',
  },
  inUseBadge: {
    backgroundColor: '#10B981',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  inUseBadgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  confirmActions: {
    gap: Spacing.two,
  },
  secondaryButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  secondaryButtonText: {
    fontSize: 11,
    fontWeight: '800',
  },
  primaryButton: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  disabled: {
    opacity: 0.55,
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
});
