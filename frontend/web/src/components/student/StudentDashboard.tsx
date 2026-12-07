import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSigea } from '../../context/SigeaContext';
import {
  Activo,
  ClaseActiva,
  ComponentePuesto,
  RegistroUso,
  ReportePuesto,
  TipoComponente,
  esActivoDisponible,
  etiquetaTipoActivo,
  normalizarTipoComponente,
  nombreCompleto,
  obtenerRegistroAbierto,
} from '../../types';
import {
  ApiError,
  finalizarPuestoUso,
  getActivos,
  getClaseActiva,
  getHistorialRegistros,
  registrarPuestoUso,
  validarCodigoActivo,
} from '../../services/api';
import {
  formatearDuracion,
  formatearFechaClase,
  formatearFechaHora,
  formatearRangoClase,
  getErrorMessage,
} from '../../utils/format';
import { QRScannerModal } from '../common/QRScannerModal';
import { QRBadgeModal } from '../common/QRBadgeModal';
import {
  Monitor,
  Keyboard,
  Mouse,
  Cpu,
  QrCode,
  CheckCircle2,
  AlertCircle,
  Clock,
  MapPin,
  History,
  CheckSquare,
  Calendar,
  Layers,
  Loader2,
  RefreshCw,
  X,
  Link2,
  GraduationCap,
  WifiOff,
  Trash2,
  ExternalLink,
  ShieldCheck,
  ClipboardList,
} from 'lucide-react';

type EstadoCarga = 'cargando' | 'listo' | 'sin-clase' | 'error';
type Toast = { success: boolean; message: string } | null;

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

const TIPOS_NOVEDAD = [
  'Fallo Físico',
  'Fallo Eléctrico',
  'Falta Accesorio',
  'Desgaste',
  'Otro',
];
const SEVERIDADES_NOVEDAD = ['Baja', 'Media', 'Alta', 'Crítica'];

function IconoComponente({ tipo }: { tipo: TipoComponente }) {
  if (tipo === 'teclado') return <Keyboard className="w-6 h-6" />;
  if (tipo === 'mouse') return <Mouse className="w-6 h-6" />;
  if (tipo === 'torre') return <Cpu className="w-6 h-6" />;
  return <Monitor className="w-6 h-6" />;
}

export const StudentDashboard: React.FC = () => {
  const { currentUser } = useSigea();

  const [activeTab, setActiveTab] = useState<'registro' | 'historial'>('registro');
  const [clase, setClase] = useState<ClaseActiva | null>(null);
  const [estadoClase, setEstadoClase] = useState<EstadoCarga>('cargando');
  const [mensajeClase, setMensajeClase] = useState('');

  const [historial, setHistorial] = useState<RegistroUso[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [errorHistorial, setErrorHistorial] = useState('');

  const [activos, setActivos] = useState<Activo[]>([]);
  const [codigos, setCodigos] = useState<Partial<Record<TipoComponente, string>>>({});
  const [borradores, setBorradores] = useState<Partial<Record<TipoComponente, string>>>({});
  const [erroresSlot, setErroresSlot] = useState<Partial<Record<TipoComponente, string>>>({});
  const [scannerType, setScannerType] = useState<TipoComponente | null>(null);
  const [selectedBadgeAsset, setSelectedBadgeAsset] = useState<Activo | null>(null);
  const [validandoSlot, setValidandoSlot] = useState<TipoComponente | null>(null);

  const [registrando, setRegistrando] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [toast, setToast] = useState<Toast>(null);

  // Reporte de estado inicial antes de confirmar el puesto.
  const [showInitialModal, setShowInitialModal] = useState(false);
  const [initialEstado, setInitialEstado] = useState<'Operativo' | 'Con novedad'>('Operativo');
  const [initialNovedadTipo, setInitialNovedadTipo] = useState<TipoComponente>('monitor');
  const [initialTipoNovedad, setInitialTipoNovedad] = useState('Fallo Físico');
  const [initialSeveridad, setInitialSeveridad] = useState('Media');
  const [initialDescripcion, setInitialDescripcion] = useState('');

  // Reporte final de entrega antes de cerrar el registro.
  const [finalEstado, setFinalEstado] = useState<'Operativo' | 'Con novedad'>('Operativo');
  const [finalNovedadCodigo, setFinalNovedadCodigo] = useState('');
  const [finalTipoNovedad, setFinalTipoNovedad] = useState('Fallo Físico');
  const [finalSeveridad, setFinalSeveridad] = useState('Media');
  const [finalDescripcion, setFinalDescripcion] = useState('');

  const aviso = useCallback((success: boolean, message: string) => {
    setToast({ success, message });
    window.setTimeout(() => setToast(null), 5000);
  }, []);

  const cargarClase = useCallback(async (silencioso = false) => {
    if (!silencioso) setEstadoClase('cargando');
    setMensajeClase('');

    try {
      const respuesta = await getClaseActiva();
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
      const respuesta = await getHistorialRegistros();
      setHistorial(respuesta.data);
    } catch (error) {
      setErrorHistorial(getErrorMessage(error));
    } finally {
      setCargandoHistorial(false);
    }
  }, []);

  const cargarInventario = useCallback(async () => {
    try {
      const respuesta = await getActivos();
      setActivos(respuesta.data);
    } catch {
      // El formulario manual sigue disponible aunque falle la consulta de inventario.
      setActivos([]);
    }
  }, []);

  useEffect(() => {
    void cargarClase();
    void cargarHistorial();
    void cargarInventario();
  }, [cargarClase, cargarHistorial, cargarInventario]);

  const registroActivo = useMemo(() => obtenerRegistroAbierto(clase?.registro_uso), [clase]);

  const slots = useMemo<ComponentePuesto[]>(
    () => (clase?.ambiente.tiene_torre ? [...SLOTS_BASE, SLOT_TORRE] : SLOTS_BASE),
    [clase?.ambiente.tiene_torre],
  );

  const activosVinculados = useMemo(() => {
    const mapa: Partial<Record<TipoComponente, Activo>> = {};

    registroActivo?.registro_uso_activo.forEach((item) => {
      const tipo = normalizarTipoComponente(item.activo.tipo);
      if (tipo) mapa[tipo] = item.activo;
    });

    return mapa;
  }, [registroActivo]);

  const codigosUsados = useMemo(
    () => slots.map((slot) => codigos[slot.tipo]).filter((codigo): codigo is string => Boolean(codigo)),
    [codigos, slots],
  );

  const listos = useMemo(() => {
    if (registroActivo) {
      return slots.filter((slot) => Boolean(activosVinculados[slot.tipo])).length;
    }

    return slots.filter((slot) => Boolean(codigos[slot.tipo])).length;
  }, [activosVinculados, codigos, registroActivo, slots]);

  const totalSlots = slots.length;
  const progreso = totalSlots === 0 ? 0 : Math.round((listos / totalSlots) * 100);
  const puestoCompleto = totalSlots > 0 && listos === totalSlots;

  const vincularCodigo = async (tipo: TipoComponente, codigo: string) => {
    const limpio = codigo.trim();

    if (!limpio) {
      setErroresSlot((prev) => ({ ...prev, [tipo]: 'Ingresa un código de barras.' }));
      return;
    }

    const usadoEnOtroSlot = slots.some(
      (slot) => slot.tipo !== tipo && codigos[slot.tipo] === limpio,
    );

    if (usadoEnOtroSlot) {
      setErroresSlot((prev) => ({
        ...prev,
        [tipo]: 'Ese código ya está vinculado a otro componente.',
      }));
      return;
    }

    // Cierra el selector para que el error o el éxito se vea en la tarjeta.
    setScannerType(null);
    setValidandoSlot(tipo);

    try {
      // Validación inmediata contra PostgreSQL antes de marcar el componente.
      await validarCodigoActivo(limpio, tipo);

      setCodigos((prev) => ({ ...prev, [tipo]: limpio }));
      setBorradores((prev) => ({ ...prev, [tipo]: '' }));
      setErroresSlot((prev) => ({ ...prev, [tipo]: undefined }));
    } catch (error) {
      setErroresSlot((prev) => ({ ...prev, [tipo]: getErrorMessage(error) }));
    } finally {
      setValidandoSlot(null);
    }
  };

  const quitarCodigo = (tipo: TipoComponente) => {
    setCodigos((prev) => {
      const siguiente = { ...prev };
      delete siguiente[tipo];
      return siguiente;
    });
  };

  const confirmarPuesto = async (reporteInicial: ReportePuesto) => {
    if (!puestoCompleto) {
      aviso(false, 'Debes vincular todos los componentes obligatorios antes de confirmar.');
      return;
    }

    const codigosEnviar = slots.map((slot) => codigos[slot.tipo] ?? '').filter(Boolean);

    if (new Set(codigosEnviar).size !== codigosEnviar.length) {
      aviso(false, 'No se permiten códigos duplicados en el mismo puesto.');
      return;
    }

    setRegistrando(true);

    try {
      const respuesta = await registrarPuestoUso(codigosEnviar, reporteInicial);
      setCodigos({});
      setBorradores({});
      setErroresSlot({});
      setShowInitialModal(false);
      setInitialDescripcion('');
      aviso(true, respuesta.message || 'Puesto de trabajo registrado exitosamente.');
      await Promise.all([cargarClase(true), cargarHistorial(), cargarInventario()]);
    } catch (error) {
      aviso(false, getErrorMessage(error));
      setShowInitialModal(false);

      if (error instanceof ApiError && error.status === 409) {
        await cargarClase(true);
      }
    } finally {
      setRegistrando(false);
    }
  };

  const abrirReporteInicial = () => {
    setInitialEstado('Operativo');
    setInitialNovedadTipo(slots[0]?.tipo ?? 'monitor');
    setInitialTipoNovedad('Fallo Físico');
    setInitialSeveridad('Media');
    setInitialDescripcion('');
    setShowInitialModal(true);
  };

  const enviarReporteInicial = () => {
    if (initialEstado === 'Con novedad') {
      const codigo = codigos[initialNovedadTipo];

      if (!codigo) {
        aviso(false, 'Selecciona el componente afectado por la novedad.');
        return;
      }

      if (!initialDescripcion.trim()) {
        aviso(false, 'La descripción de la novedad inicial es obligatoria.');
        return;
      }

      void confirmarPuesto({
        estado: 'Con novedad',
        novedades: [
          {
            codigo_barras: codigo,
            tipo_novedad: initialTipoNovedad,
            severidad: initialSeveridad,
            descripcion: initialDescripcion.trim(),
          },
        ],
      });
      return;
    }

    void confirmarPuesto({ estado: 'Operativo' });
  };

  const abrirReporteFinal = () => {
    if (!registroActivo) return;

    setFinalEstado('Operativo');
    setFinalTipoNovedad('Fallo Físico');
    setFinalSeveridad('Media');
    setFinalDescripcion('');
    setFinalNovedadCodigo(registroActivo.registro_uso_activo[0]?.activo.codigo_barras ?? '');
    setShowFinalizeModal(true);
  };

  const confirmarFinalizacion = async (reporteFinal: ReportePuesto) => {
    setFinalizando(true);

    try {
      const respuesta = await finalizarPuestoUso(reporteFinal);
      setShowFinalizeModal(false);
      setFinalDescripcion('');
      aviso(true, respuesta.message || 'Puesto de trabajo finalizado correctamente.');
      await Promise.all([cargarClase(true), cargarHistorial(), cargarInventario()]);
    } catch (error) {
      aviso(false, getErrorMessage(error));
      setShowFinalizeModal(false);
      await cargarClase(true);
    } finally {
      setFinalizando(false);
    }
  };

  const enviarReporteFinal = () => {
    if (!registroActivo) return;

    if (finalEstado === 'Con novedad') {
      if (!finalNovedadCodigo) {
        aviso(false, 'Selecciona el equipo afectado por la novedad.');
        return;
      }

      if (!finalDescripcion.trim()) {
        aviso(false, 'La descripción de la novedad final es obligatoria.');
        return;
      }

      void confirmarFinalizacion({
        estado: 'Con novedad',
        novedades: [
          {
            codigo_barras: finalNovedadCodigo,
            tipo_novedad: finalTipoNovedad,
            severidad: finalSeveridad,
            descripcion: finalDescripcion.trim(),
          },
        ],
      });
      return;
    }

    void confirmarFinalizacion({ estado: 'Operativo' });
  };

  const abrirInventario = (tipo: TipoComponente) => {
    setScannerType(tipo);
  };

  if (!currentUser) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {toast && (
        <div
          className={`p-4 rounded-2xl border shadow-lg flex items-center justify-between animate-in fade-in slide-in-from-top-4 duration-200 ${
            toast.success
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-900'
          }`}
        >
          <div className="flex items-center space-x-3">
            {toast.success ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <span className="text-xs font-semibold">{toast.message}</span>
          </div>
          <button onClick={() => setToast(null)} className="text-xs font-bold text-slate-400 hover:text-slate-700 ml-4">
            ✕
          </button>
        </div>
      )}

      {estadoClase === 'cargando' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex items-center gap-3 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-brand-700" />
          Consultando tu clase activa...
        </div>
      )}

      {estadoClase === 'sin-clase' && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Calendar className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-amber-900">No tienes una clase activa hoy</h2>
              <p className="text-xs text-amber-800 mt-1">
                {mensajeClase || 'No tienes ninguna clase de formación activa en este momento.'}
              </p>
              <p className="text-[11px] text-amber-700 mt-1">
                Puedes consultar tu historial de puestos y activos registrados.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('historial')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shrink-0"
          >
            <History className="w-4 h-4" />
            Ver mi historial
          </button>
        </div>
      )}

      {estadoClase === 'error' && (
        <div className="bg-red-50 border border-red-300 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <WifiOff className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-red-900">No se pudo consultar la clase activa</h2>
              <p className="text-xs text-red-800 mt-1">{mensajeClase}</p>
            </div>
          </div>
          <button
            onClick={() => void cargarClase()}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            Reintentar
          </button>
        </div>
      )}

      {clase && (
        <div className="bg-gradient-to-r from-brand-900 to-brand-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 w-80 h-full bg-white/5 skew-x-12 pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="space-y-3 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="bg-emerald-500 text-white font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider text-[10px]">
                  {clase.estado}
                </span>
                <span className="text-white/75">Clase #{clase.id_clase}</span>
                <span className="text-white/40">•</span>
                <span className="text-white/75">Ficha {clase.ficha.codigo}</span>
                <span className="text-white/40">•</span>
                <span className="text-white/75">{clase.ficha.jornada}</span>
              </div>

              <div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                  {clase.ficha.programa_formacion?.nombre || 'Programa de formación'}
                </h2>
                <p className="text-xs text-white/65 mt-1">
                  Ambiente {clase.ambiente.nombre} · Código {clase.ambiente.codigo} ·{' '}
                  {clase.ambiente.tiene_torre ? 'Puesto con torre' : 'Puesto sin torre'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-white/80">
                <div className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Ambiente {clase.ambiente.nombre}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{formatearRangoClase(clase.hora_inicio, clase.hora_fin)}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{formatearFechaClase(clase.fecha)}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <GraduationCap className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Instructor: {nombreCompleto(clase.usuario)}</span>
                </div>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/20 text-center min-w-[210px] shrink-0">
              <span className="text-[10px] text-white/70 uppercase tracking-wider font-semibold block mb-1">
                Estado del Puesto
              </span>
              <div className="flex items-center justify-center space-x-2 mb-2">
                <span className={`w-3 h-3 rounded-full ${puestoCompleto ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
                <span className="font-bold text-sm text-white">
                  {registroActivo
                    ? 'Puesto activo'
                    : puestoCompleto
                      ? 'Listo para confirmar'
                      : `${listos} de ${totalSlots} componentes`}
                </span>
              </div>
              <div className="w-full bg-black/30 rounded-full h-2 overflow-hidden border border-white/10">
                <div
                  className={`h-full transition-all duration-500 ${puestoCompleto ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  style={{ width: `${progreso}%` }}
                />
              </div>
              <span className="text-[10px] text-white/70 mt-1 block">
                {registroActivo
                  ? `Desde ${formatearFechaHora(registroActivo.fecha_hora_registro)}`
                  : puestoCompleto
                    ? 'Todos los componentes vinculados'
                    : `Faltan ${totalSlots - listos} componentes`}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-2 gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('registro')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'registro' ? 'bg-brand-900 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <CheckSquare className="w-4 h-4 text-emerald-400" />
            <span>Registro de Puesto Actual</span>
          </button>
          <button
            onClick={() => setActiveTab('historial')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'historial' ? 'bg-brand-900 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="w-4 h-4 text-emerald-400" />
            <span>Mi Historial de Puestos</span>
          </button>
        </div>

        <button
          onClick={() => {
            void cargarClase(true);
            void cargarHistorial();
            void cargarInventario();
          }}
          className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5 text-brand-700" />
          Actualizar datos
        </button>
      </div>

      {activeTab === 'registro' && (
        <div className="space-y-5">
          {estadoClase === 'cargando' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="h-56 rounded-2xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          )}

          {estadoClase === 'sin-clase' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-xs">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="font-bold text-slate-900">Sin clase activa para registrar puesto</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                El registro de equipos solo está disponible cuando el instructor tiene una clase “En Curso” hoy.
              </p>
            </div>
          )}

          {estadoClase === 'error' && (
            <div className="bg-white rounded-2xl border border-red-200 p-10 text-center shadow-xs">
              <WifiOff className="w-12 h-12 text-red-300 mx-auto mb-3" />
              <h3 className="font-bold text-red-900">No hay conexión con la API</h3>
              <p className="text-xs text-red-700 mt-1">{mensajeClase}</p>
            </div>
          )}

          {estadoClase === 'listo' && clase && (
            <>
              <div className="bg-brand-900/5 border border-brand-700/30 rounded-xl p-3.5 text-xs text-brand-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="flex items-start sm:items-center space-x-2.5">
                  <QrCode className="w-5 h-5 text-brand-900 shrink-0 mt-0.5 sm:mt-0" />
                  <span>
                    <strong>Instrucciones:</strong> vincula el monitor, teclado, mouse
                    {clase.ambiente.tiene_torre ? ' y torre' : ''} de tu puesto. Puedes seleccionar un activo disponible o digitar su código de barras.
                  </span>
                </div>
                <span className="font-bold text-brand-900 bg-white px-2.5 py-1 rounded-lg border border-brand-700/30 shrink-0">
                  {listos} / {totalSlots}
                </span>
              </div>

              {registroActivo && (
                <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-bold text-emerald-900 text-sm">Puesto de trabajo activo</h3>
                      <p className="text-xs text-emerald-800 mt-0.5">
                        Registro #{registroActivo.id_registro} iniciado el{' '}
                        {formatearFechaHora(registroActivo.fecha_hora_registro)}. Los equipos ya están vinculados a tu nombre.
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase bg-emerald-600 text-white px-2.5 py-1 rounded-full">
                    En uso
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {slots.map((slot) => {
                  const activoVinculado = activosVinculados[slot.tipo];
                  const codigoLocal = codigos[slot.tipo];
                  const errorSlot = erroresSlot[slot.tipo];
                  const estaListo = Boolean(activoVinculado || codigoLocal);

                  return (
                    <div
                      key={slot.tipo}
                      className={`rounded-2xl border transition-all duration-200 p-5 flex flex-col justify-between bg-white shadow-xs ${
                        estaListo ? 'border-emerald-300 ring-2 ring-emerald-500/15' : 'border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center space-x-1 ${
                              estaListo
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-red-100 text-red-800 border border-red-300'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${estaListo ? 'bg-emerald-500' : 'bg-red-500'}`} />
                            <span>{estaListo ? 'Listo' : 'Pendiente'}</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono uppercase">{slot.tipo}</span>
                        </div>

                        <div className="flex items-center space-x-3 mb-3">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                              estaListo ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            <IconoComponente tipo={slot.tipo} />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">{slot.etiqueta}</h3>
                            <p className="text-[11px] text-slate-500">{slot.descripcion}</p>
                          </div>
                        </div>
                      </div>

                      <div className="my-2 py-2 border-t border-b border-slate-100 min-h-[96px] text-xs">
                        {activoVinculado ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500 text-[11px]">Código:</span>
                              <button
                                type="button"
                                onClick={() => setSelectedBadgeAsset(activoVinculado)}
                                className="font-mono font-bold text-brand-900 hover:underline flex items-center gap-1 truncate"
                              >
                                <span className="truncate">{activoVinculado.codigo_barras}</span>
                                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                              </button>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500 text-[11px]">Marca:</span>
                              <span className="font-semibold text-slate-800 truncate">{activoVinculado.marca || 'N/D'}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-500 text-[11px]">Serial:</span>
                              <span className="font-mono text-slate-600 text-[10px] truncate">{activoVinculado.serial || 'N/D'}</span>
                            </div>
                          </div>
                        ) : codigoLocal ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-4 h-4" />
                              Código vinculado
                            </div>
                            <p className="font-mono text-xs font-bold text-slate-800 break-all">{codigoLocal}</p>
                            <button
                              type="button"
                              onClick={() => quitarCodigo(slot.tipo)}
                              className="text-[11px] text-red-600 hover:text-red-700 font-semibold flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              Quitar y cambiar
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="relative">
                              <QrCode className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                              <input
                                type="text"
                                value={borradores[slot.tipo] ?? ''}
                                disabled={Boolean(registroActivo)}
                                onChange={(e) => {
                                  setBorradores((prev) => ({ ...prev, [slot.tipo]: e.target.value }));
                                  setErroresSlot((prev) => ({ ...prev, [slot.tipo]: undefined }));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void vincularCodigo(slot.tipo, e.currentTarget.value);
                                  }
                                }}
                                placeholder="Código de barras"
                                className={`w-full pl-8 pr-2 py-1.5 bg-slate-50 border rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-brand-700 ${
                                  errorSlot ? 'border-red-400' : 'border-slate-300'
                                }`}
                              />
                            </div>
                            {errorSlot && <p className="text-[10px] text-red-600 font-semibold">{errorSlot}</p>}
                            <button
                              type="button"
                              disabled={validandoSlot === slot.tipo}
                              onClick={() => void vincularCodigo(slot.tipo, borradores[slot.tipo] ?? '')}
                              className="w-full py-1.5 bg-brand-900 hover:bg-brand-800 text-white rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                            >
                              {validandoSlot === slot.tipo ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Link2 className="w-3.5 h-3.5" />
                              )}
                              {validandoSlot === slot.tipo ? 'Validando...' : 'Vincular código'}
                            </button>
                          </div>
                        )}
                      </div>

                      {!activoVinculado && !codigoLocal && !registroActivo && (
                        <button
                          type="button"
                          onClick={() => abrirInventario(slot.tipo)}
                          className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-1"
                        >
                          <Layers className="w-3.5 h-3.5 text-slate-500" />
                          <span>Ver activos disponibles</span>
                        </button>
                      )}

                      {activoVinculado && (
                        <button
                          type="button"
                          onClick={() => setSelectedBadgeAsset(activoVinculado)}
                          className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Ver ficha del activo</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center md:text-left">
                  <h4 className="font-bold text-slate-900 text-sm">
                    {registroActivo ? 'Tu puesto está en uso' : 'Confirmación del puesto'}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {registroActivo
                      ? 'Al finalizar, los equipos quedarán disponibles y se cerrará tu registro en la clase.'
                      : 'El backend valida que los componentes existan, estén disponibles y correspondan al ambiente de la clase.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {registroActivo ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void cargarClase(true)}
                        className="px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Refrescar puesto
                      </button>
                      <button
                        type="button"
                        onClick={abrirReporteFinal}
                        className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-2"
                      >
                        <CheckSquare className="w-4 h-4" />
                        Finalizar y Entregar Puesto
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={!puestoCompleto || registrando}
                      onClick={abrirReporteInicial}
                      className={`px-5 py-2.5 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 ${
                        puestoCompleto && !registrando
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {registrando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      {registrando ? 'Registrando...' : 'Confirmar y Registrar Puesto'}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'historial' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Historial de Puestos y Activos</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Registros reales asociados a tu usuario, con clase, ambiente, instructor y equipos.
                </p>
              </div>
              <button
                onClick={() => void cargarHistorial()}
                disabled={cargandoHistorial}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cargandoHistorial ? 'animate-spin' : ''}`} />
                Actualizar historial
              </button>
            </div>

            {errorHistorial && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorHistorial}
              </div>
            )}

            {cargandoHistorial ? (
              <div className="space-y-2 animate-pulse">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-14 bg-slate-100 rounded-xl" />
                ))}
              </div>
            ) : historial.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs space-y-2">
                <History className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-600">Todavía no tienes registros de uso.</p>
                <p>Cuando vincules un puesto en una clase activa aparecerá aquí.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[980px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="py-3 px-3">Fecha / Clase</th>
                      <th className="py-3 px-3">Ambiente</th>
                      <th className="py-3 px-3">Ficha / Programa</th>
                      <th className="py-3 px-3">Instructor</th>
                      <th className="py-3 px-3">Equipos</th>
                      <th className="py-3 px-3">Inicio / Fin</th>
                      <th className="py-3 px-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historial.map((registro) => {
                      const claseRegistro = registro.clase_formacion;

                      return (
                        <tr key={registro.id_registro} className="hover:bg-slate-50 align-top">
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">
                              {formatearFechaClase(claseRegistro.fecha)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Clase #{registro.id_clase} · Registro #{registro.id_registro}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700">
                            <div className="font-medium">Ambiente {claseRegistro.ambiente.nombre}</div>
                            <div className="text-[10px] text-slate-400">
                              {claseRegistro.ambiente.tiene_torre ? 'Con torre' : 'Sin torre'}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700">
                            <div className="font-medium">Ficha {claseRegistro.ficha.codigo}</div>
                            <div className="text-[10px] text-slate-400 max-w-[190px]">
                              {claseRegistro.ficha.programa_formacion?.nombre}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700">
                            {nombreCompleto(claseRegistro.usuario)}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap gap-1 max-w-[230px]">
                              {registro.registro_uso_activo.map((item) => (
                                <button
                                  key={`${registro.id_registro}-${item.id_activo}`}
                                  type="button"
                                  onClick={() => setSelectedBadgeAsset(item.activo)}
                                  className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-brand-900 hover:border-brand-400"
                                  title={`${etiquetaTipoActivo(item.activo.tipo)} · ${item.activo.codigo_barras}`}
                                >
                                  {etiquetaTipoActivo(item.activo.tipo)}: {item.activo.codigo_barras}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            <div>{formatearFechaHora(registro.fecha_hora_registro)}</div>
                            <div className="text-[10px] text-slate-400">
                              {registro.fecha_hora_fin
                                ? formatearFechaHora(registro.fecha_hora_fin)
                                : 'En uso'}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {formatearDuracion(registro.fecha_hora_registro, registro.fecha_hora_fin)}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                registro.fecha_hora_fin
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {registro.fecha_hora_fin ? 'Finalizado' : 'En uso'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {showInitialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2 text-brand-900">
                <ClipboardList className="w-5 h-5" />
                <h3 className="font-bold text-slate-900 text-base">Reporte de estado inicial</h3>
              </div>
              <button
                onClick={() => setShowInitialModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs text-slate-600">
              <p>Declara cómo recibes los equipos del puesto antes de registrar el uso.</p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInitialEstado('Operativo')}
                  className={`p-3 rounded-xl border text-left space-y-1 ${
                    initialEstado === 'Operativo'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="block font-bold">Todo operativo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInitialEstado('Con novedad')}
                  className={`p-3 rounded-xl border text-left space-y-1 ${
                    initialEstado === 'Con novedad'
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <AlertCircle className="w-4 h-4" />
                  <span className="block font-bold">Reportar novedad</span>
                </button>
              </div>

              {initialEstado === 'Con novedad' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                      Componente afectado
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {slots.map((slot) => (
                        <button
                          key={slot.tipo}
                          type="button"
                          onClick={() => setInitialNovedadTipo(slot.tipo)}
                          className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${
                            initialNovedadTipo === slot.tipo
                              ? 'bg-brand-900 border-brand-900 text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {slot.etiqueta}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                      Tipo de novedad
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {TIPOS_NOVEDAD.map((tipo) => (
                        <button
                          key={tipo}
                          type="button"
                          onClick={() => setInitialTipoNovedad(tipo)}
                          className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${
                            initialTipoNovedad === tipo
                              ? 'bg-brand-900 border-brand-900 text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {tipo}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                      Severidad
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {SEVERIDADES_NOVEDAD.map((severidad) => (
                        <button
                          key={severidad}
                          type="button"
                          onClick={() => setInitialSeveridad(severidad)}
                          className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${
                            initialSeveridad === severidad
                              ? 'bg-brand-900 border-brand-900 text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {severidad}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                      Descripción obligatoria
                    </label>
                    <textarea
                      value={initialDescripcion}
                      onChange={(e) => setInitialDescripcion(e.target.value)}
                      rows={3}
                      placeholder="Describe la novedad encontrada..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-brand-700"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowInitialModal(false)}
                disabled={registrando}
                className="px-3 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-medium text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={enviarReporteInicial}
                disabled={registrando}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-colors shadow-sm text-xs flex items-center gap-2 disabled:opacity-70"
              >
                {registrando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {registrando ? 'Registrando...' : 'Confirmar y registrar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showFinalizeModal && registroActivo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2 text-emerald-700">
                <CheckSquare className="w-5 h-5" />
                <h3 className="font-bold text-slate-900 text-base">Reporte final de entrega</h3>
              </div>
              <button
                onClick={() => setShowFinalizeModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs text-slate-600">
              <p>
                Se cerrará el registro <strong>#{registroActivo.id_registro}</strong> y los{' '}
                <strong>{registroActivo.registro_uso_activo.length} equipos</strong> volverán al estado disponible.
              </p>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                {registroActivo.registro_uso_activo.map((item) => (
                  <div key={item.id_activo} className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">{etiquetaTipoActivo(item.activo.tipo)}</span>
                    <span className="font-mono font-bold text-brand-900">{item.activo.codigo_barras}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFinalEstado('Operativo')}
                  className={`p-3 rounded-xl border text-left space-y-1 ${
                    finalEstado === 'Operativo'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="block font-bold">Todo operativo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFinalEstado('Con novedad')}
                  className={`p-3 rounded-xl border text-left space-y-1 ${
                    finalEstado === 'Con novedad'
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <AlertCircle className="w-4 h-4" />
                  <span className="block font-bold">Reportar novedad</span>
                </button>
              </div>

              {finalEstado === 'Con novedad' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                      Equipo afectado
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {registroActivo.registro_uso_activo.map((item) => (
                        <button
                          key={item.id_activo}
                          type="button"
                          onClick={() => setFinalNovedadCodigo(item.activo.codigo_barras)}
                          className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${
                            finalNovedadCodigo === item.activo.codigo_barras
                              ? 'bg-brand-900 border-brand-900 text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {etiquetaTipoActivo(item.activo.tipo)}: {item.activo.codigo_barras}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                      Tipo de novedad
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {TIPOS_NOVEDAD.map((tipo) => (
                        <button
                          key={tipo}
                          type="button"
                          onClick={() => setFinalTipoNovedad(tipo)}
                          className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${
                            finalTipoNovedad === tipo
                              ? 'bg-brand-900 border-brand-900 text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {tipo}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                      Severidad
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {SEVERIDADES_NOVEDAD.map((severidad) => (
                        <button
                          key={severidad}
                          type="button"
                          onClick={() => setFinalSeveridad(severidad)}
                          className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${
                            finalSeveridad === severidad
                              ? 'bg-brand-900 border-brand-900 text-white'
                              : 'bg-white border-slate-300 text-slate-600'
                          }`}
                        >
                          {severidad}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                      Descripción obligatoria
                    </label>
                    <textarea
                      value={finalDescripcion}
                      onChange={(e) => setFinalDescripcion(e.target.value)}
                      rows={3}
                      placeholder="Describe cómo entregas el equipo..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-brand-700"
                    />
                  </div>
                </div>
              ) : (
                <p className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-800">
                  Los equipos se registrarán como entregados en buen estado.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowFinalizeModal(false)}
                disabled={finalizando}
                className="px-3 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-medium text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={enviarReporteFinal}
                disabled={finalizando}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-colors shadow-sm text-xs flex items-center gap-2 disabled:opacity-70"
              >
                {finalizando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {finalizando ? 'Finalizando...' : 'Confirmar entrega'}
              </button>
            </div>
          </div>
        </div>
      )}

      <QRScannerModal
        isOpen={scannerType !== null}
        onClose={() => setScannerType(null)}
        targetType={scannerType ?? 'monitor'}
        activos={activos.filter(esActivoDisponible)}
        codigosUsados={codigosUsados}
        onScanned={(codigo) => {
          if (scannerType) void vincularCodigo(scannerType, codigo);
        }}
      />

      <QRBadgeModal activo={selectedBadgeAsset} onClose={() => setSelectedBadgeAsset(null)} />
    </div>
  );
};
