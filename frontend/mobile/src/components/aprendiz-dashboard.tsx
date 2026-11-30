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
  iniciales,
  nombreCompleto,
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

const SLOTS_BASE: ComponentePuesto[] = [
  { tipo: 'monitor', etiqueta: 'Monitor', descripcion: 'Pantalla asignada al puesto' },
  { tipo: 'teclado', etiqueta: 'Teclado', descripcion: 'Teclado USB del puesto' },
  { tipo: 'mouse', etiqueta: 'Mouse', descripcion: 'Ratón óptico del puesto' },
];

const SLOT_TORRE: ComponentePuesto = {
  tipo: 'torre',
  etiqueta: 'Torre',
  descripcion: 'Unidad central del computador',
};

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
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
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
          <View style={styles.header}>
            <View style={[styles.avatar, { backgroundColor: theme.brandSoft }]}>
              <Text style={[styles.avatarText, { color: theme.info }]}>
                {iniciales(usuario)}
              </Text>
            </View>
            <View style={styles.headerText}>
              <Text style={[styles.eyebrow, { color: theme.textSecondary }]}>
                SIGEA · APRENDIZ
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
                Puedes consultar tu historial de puestos y activos registrados.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPestana('historial')}
                style={[styles.stateButton, { backgroundColor: theme.brand }]}>
                <Text style={[styles.stateButtonText, { color: theme.brandText }]}>
                  Ver mi historial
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
            <ClassSummaryCard
              clase={clase}
              resumenLabel={etiquetaResumen}
              resumenDetalle={detalleResumen}
              porcentaje={progreso}
              resumenTone={tonoResumen}
            />
          ) : null}

          <View style={styles.tabs}>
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
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      pestana === 'registro' ? theme.brandText : theme.textSecondary,
                  },
                ]}>
                Registro de puesto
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
                      pestana === 'historial' ? theme.brandText : theme.textSecondary,
                  },
                ]}>
                Mi historial
              </Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={refrescando}
            onPress={() => void recargar()}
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
              {refrescando ? 'Actualizando...' : 'Actualizar datos'}
            </Text>
          </Pressable>

          {pestana === 'registro' ? (
            <View style={styles.section}>
              {clase && estadoClase === 'listo' ? (
                <>
                  <View
                    style={[
                      styles.infoBox,
                      {
                        backgroundColor: theme.brandSoft,
                        borderColor: theme.info,
                      },
                    ]}>
                    <Text style={[styles.infoTitle, { color: theme.info }]}>
                      {listos} / {totalSlots} componentes vinculados
                    </Text>
                    <Text style={[styles.infoText, { color: theme.textSecondary }]}>
                      Vincula el monitor, teclado y mouse
                      {clase.ambiente.tiene_torre ? ' y la torre' : ''} de tu puesto.
                      Puedes escanear el código o escribirlo manualmente.
                    </Text>
                  </View>

                  {estaEnUso && registroActivo ? (
                    <FeedbackBanner
                      tone="success"
                      message={`Puesto activo desde ${formatearFechaHora(
                        registroActivo.fecha_hora_registro,
                      )}. Los equipos ya están vinculados a tu nombre.`}
                    />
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
                            borderColor: estaListo
                              ? theme.successBorder
                              : theme.dangerBorder,
                            borderLeftColor: estaListo
                              ? theme.success
                              : theme.danger,
                          },
                        ]}>
                        <View style={styles.slotHeader}>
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
                          <StatusPill
                            label={estaListo ? 'Registrado' : 'Pendiente'}
                            tone={estaListo ? 'success' : 'danger'}
                          />
                        </View>

                        {activoVinculado ? (
                          <View
                            style={[
                              styles.assetBlock,
                              {
                                backgroundColor: theme.backgroundSelected,
                                borderColor: theme.border,
                              },
                            ]}>
                            <View style={styles.assetRow}>
                              <Text
                                style={[
                                  styles.assetLabel,
                                  { color: theme.textSecondary },
                                ]}>
                                Código
                              </Text>
                              <Text style={[styles.assetValue, { color: theme.text }]}>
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
                              <Text style={[styles.assetValue, { color: theme.text }]}>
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
                              <Text style={[styles.assetValue, { color: theme.text }]}>
                                {activoVinculado.serial || 'N/D'}
                              </Text>
                            </View>
                          </View>
                        ) : codigoLocal ? (
                          <View style={styles.codeBlock}>
                            <View style={styles.codeTop}>
                              <Text style={[styles.codeText, { color: theme.text }]}>
                                {codigoLocal}
                              </Text>
                              <Pressable
                                accessibilityRole="button"
                                onPress={() => quitarCodigo(slot.tipo)}
                                hitSlop={8}>
                                <Text
                                  style={[
                                    styles.removeText,
                                    { color: theme.danger },
                                  ]}>
                                  Quitar
                                </Text>
                              </Pressable>
                            </View>
                            <Text
                              style={[
                                styles.slotDescription,
                                { color: theme.textSecondary },
                              ]}>
                              Código listo para confirmar.
                            </Text>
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
                                vincularCodigo(slot.tipo, borradores[slot.tipo] ?? '')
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
                                    ? theme.danger
                                    : theme.border,
                                  color: theme.text,
                                },
                              ]}
                            />
                            {errorSlot ? (
                              <Text
                                style={[
                                  styles.inputError,
                                  { color: theme.danger },
                                ]}>
                                {errorSlot}
                              </Text>
                            ) : null}

                            <View style={styles.slotActions}>
                              <Pressable
                                accessibilityRole="button"
                                onPress={() => setEscaneando(slot.tipo)}
                                style={[
                                  styles.scanButton,
                                  { backgroundColor: theme.brand },
                                ]}>
                                <Text
                                  style={[
                                    styles.scanButtonText,
                                    { color: theme.brandText },
                                  ]}>
                                  Escanear
                                </Text>
                              </Pressable>

                              <Pressable
                                accessibilityRole="button"
                                onPress={() =>
                                  vincularCodigo(
                                    slot.tipo,
                                    borradores[slot.tipo] ?? '',
                                  )
                                }
                                style={[
                                  styles.addButton,
                                  {
                                    backgroundColor: theme.backgroundSelected,
                                    borderColor: theme.border,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.addButtonText,
                                    { color: theme.text },
                                  ]}>
                                  Agregar código
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })}

                  <View
                    style={[
                      styles.confirmCard,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.border,
                      },
                    ]}>
                    <Text style={[styles.confirmTitle, { color: theme.text }]}>
                      {estaEnUso ? 'Tu puesto está en uso' : 'Confirmación del puesto'}
                    </Text>
                    <Text
                      style={[
                        styles.confirmText,
                        { color: theme.textSecondary },
                      ]}>
                      {estaEnUso
                        ? 'Al finalizar, los equipos quedarán disponibles y se cerrará tu registro en la clase.'
                        : 'El backend valida que los componentes existan, estén disponibles y correspondan al ambiente de la clase.'}
                    </Text>

                    {estaEnUso ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={finalizando}
                        onPress={confirmarFinalizacion}
                        style={[
                          styles.primaryButton,
                          { backgroundColor: theme.success },
                          finalizando && styles.disabled,
                        ]}>
                        {finalizando ? (
                          <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : null}
                        <Text style={styles.primaryButtonText}>
                          {finalizando
                            ? 'Finalizando...'
                            : 'Finalizar y Entregar Puesto'}
                        </Text>
                      </Pressable>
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
                                ? theme.success
                                : theme.backgroundSelected,
                          },
                          (!puestoCompleto || registrando) && styles.disabled,
                        ]}>
                        {registrando ? (
                          <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : null}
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
                    Mi historial de puestos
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
  infoBox: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '900',
  },
  infoText: {
    fontSize: 11,
    lineHeight: 16,
  },
  slotCard: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  slotTitleBlock: {
    flex: 1,
    gap: 2,
  },
  slotTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  slotDescription: {
    fontSize: 11,
    lineHeight: 16,
  },
  assetBlock: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  assetRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  assetLabel: {
    width: 54,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  assetValue: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  codeBlock: {
    gap: Spacing.one,
  },
  codeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  codeText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  removeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  slotForm: {
    gap: Spacing.two,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 13,
    fontWeight: '700',
  },
  inputError: {
    fontSize: 10,
    fontWeight: '700',
  },
  slotActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  scanButton: {
    flex: 1,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  scanButtonText: {
    fontSize: 11,
    fontWeight: '800',
  },
  addButton: {
    flex: 1.4,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  addButtonText: {
    fontSize: 11,
    fontWeight: '800',
  },
  confirmCard: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  confirmTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  confirmText: {
    fontSize: 11,
    lineHeight: 16,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    marginTop: Spacing.one,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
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
});
