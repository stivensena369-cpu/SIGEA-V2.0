import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSigea } from '../../context/SigeaContext';
import {
  Activo,
  Ambiente,
  NovedadActivo,
  RegistroAuditoria,
  RegistroUso,
  esActivoDisponible,
  etiquetaEstadoActivo,
  etiquetaTipoActivo,
  nombreCompleto,
  normalizarTipoComponente,
} from '../../types';
import {
  getActivos,
  getAmbientes,
  getAuditoria,
  getHistorialRegistros,
  getNovedades,
  actualizarEstadoNovedad,
} from '../../services/api';
import {
  formatearDuracion,
  formatearFechaClase,
  formatearFechaHora,
  getErrorMessage,
} from '../../utils/format';
import { QRBadgeModal } from '../common/QRBadgeModal';
import { ImportacionMasivaView } from './ImportacionMasivaView';
import { RegistroInstructoresView } from './RegistroInstructoresView';
import {
  Shield,
  Database,
  Search,
  CheckCircle2,
  AlertCircle,
  History,
  QrCode,
  Layers,
  MapPin,
  Loader2,
  RefreshCw,
  WifiOff,
  Boxes,
  Laptop,
  Users,
  ClipboardList,
  Activity,
  Monitor,
  Keyboard,
  Mouse,
  Cpu,
  UploadCloud,
  UserPlus,
} from 'lucide-react';

type TabAdmin =
  | 'resumen'
  | 'historial'
  | 'novedades'
  | 'auditoria'
  | 'activos'
  | 'ambientes'
  | 'instructores'
  | 'importacion';

const ESTADOS_NOVEDAD = ['Abierta', 'En Revisión', 'Resuelta'];

interface DatosAdmin {
  activos: Activo[];
  ambientes: Ambiente[];
  auditoria: RegistroAuditoria[];
  historial: RegistroUso[];
  novedades: NovedadActivo[];
}

const DATOS_VACIOS: DatosAdmin = {
  activos: [],
  ambientes: [],
  auditoria: [],
  historial: [],
  novedades: [],
};

function IconoEquipo({ tipo }: { tipo?: string | null }) {
  const normalizado = normalizarTipoComponente(tipo);
  if (normalizado === 'teclado') return <Keyboard className="w-3.5 h-3.5" />;
  if (normalizado === 'mouse') return <Mouse className="w-3.5 h-3.5" />;
  if (normalizado === 'torre') return <Cpu className="w-3.5 h-3.5" />;
  return <Monitor className="w-3.5 h-3.5" />;
}

function EstiloEstado({ estado }: { estado?: string | null }) {
  const valor = (estado ?? '').toLowerCase();

  const clase =
    valor === 'disponible'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
      : valor === 'en_uso' || valor === 'en uso'
        ? 'bg-blue-100 text-blue-800 border-blue-300'
        : valor.includes('mantenimiento')
          ? 'bg-amber-100 text-amber-800 border-amber-300'
          : valor.includes('baja')
            ? 'bg-slate-200 text-slate-700 border-slate-300'
            : 'bg-slate-100 text-slate-700 border-slate-300';

  return (
    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${clase}`}>
      {etiquetaEstadoActivo(estado)}
    </span>
  );
}

function etiquetaAccion(accion: string): string {
  const valor = accion.trim().toUpperCase();

  if (valor === 'INICIO_USO_PUESTO') return 'Inicio de uso de puesto';
  if (valor === 'CIERRE_USO_PUESTO') return 'Cierre de uso de puesto';

  return accion
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letra) => letra.toUpperCase());
}

export const AdminDashboard: React.FC = () => {
  const { currentUser } = useSigea();

  const [activeTab, setActiveTab] = useState<TabAdmin>('resumen');
  const [datos, setDatos] = useState<DatosAdmin>(DATOS_VACIOS);
  const [cargando, setCargando] = useState(true);
  const [errores, setErrores] = useState<string[]>([]);
  const [selectedBadgeAsset, setSelectedBadgeAsset] = useState<Activo | null>(null);
  const [actualizandoNovedad, setActualizandoNovedad] = useState<number | null>(null);

  const [busquedaActivo, setBusquedaActivo] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [busquedaAmbiente, setBusquedaAmbiente] = useState('');
  const [busquedaHistorial, setBusquedaHistorial] = useState('');
  const [busquedaAuditoria, setBusquedaAuditoria] = useState('');

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    setErrores([]);

    const resultados = await Promise.allSettled([
      getActivos(),
      getAmbientes(),
      getAuditoria(),
      getHistorialRegistros(),
      getNovedades(),
    ]);

    const [activosRes, ambientesRes, auditoriaRes, historialRes, novedadesRes] = resultados;
    const mensajes: string[] = [];

    const siguiente: DatosAdmin = { ...DATOS_VACIOS };

    if (activosRes.status === 'fulfilled') {
      siguiente.activos = activosRes.value.data;
    } else {
      mensajes.push(`Activos: ${getErrorMessage(activosRes.reason)}`);
    }

    if (ambientesRes.status === 'fulfilled') {
      siguiente.ambientes = ambientesRes.value.data;
    } else {
      mensajes.push(`Ambientes: ${getErrorMessage(ambientesRes.reason)}`);
    }

    if (auditoriaRes.status === 'fulfilled') {
      siguiente.auditoria = auditoriaRes.value.data;
    } else {
      mensajes.push(`Auditoría: ${getErrorMessage(auditoriaRes.reason)}`);
    }

    if (historialRes.status === 'fulfilled') {
      siguiente.historial = historialRes.value.data;
    } else {
      mensajes.push(`Historial: ${getErrorMessage(historialRes.reason)}`);
    }

    if (novedadesRes.status === 'fulfilled') {
      siguiente.novedades = novedadesRes.value.data;
    } else {
      mensajes.push(`Novedades: ${getErrorMessage(novedadesRes.reason)}`);
    }

    setDatos(siguiente);
    setErrores(mensajes);
    setCargando(false);
  }, []);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  const totalActivos = datos.activos.length;
  const activosDisponibles = datos.activos.filter(esActivoDisponible).length;
  const activosEnUso = datos.activos.filter(
    (activo) => activo.estado_actual.trim().toLowerCase() === 'en_uso',
  ).length;
  const totalAmbientes = datos.ambientes.length;
  const registrosAbiertos = datos.historial.filter((registro) => registro.fecha_hora_fin === null).length;
  const aprendicesDistintos = new Set(
    datos.historial.map((registro) => registro.id_usuario),
  ).size;

  const kpis = [
    {
      etiqueta: 'Activos registrados',
      valor: totalActivos,
      detalle: `${activosDisponibles} disponibles · ${activosEnUso} en uso`,
      icono: <Laptop className="w-4 h-4" />,
      color: 'border-slate-200',
      iconoColor: 'bg-brand-900/10 text-brand-900',
    },
    {
      etiqueta: 'Ambientes de formación',
      valor: totalAmbientes,
      detalle: 'Entornos reportados por la API',
      icono: <MapPin className="w-4 h-4" />,
      color: 'border-slate-200',
      iconoColor: 'bg-teal-100 text-teal-700',
    },
    {
      etiqueta: 'Registros de uso',
      valor: datos.historial.length,
      detalle: `${registrosAbiertos} puestos abiertos ahora`,
      icono: <ClipboardList className="w-4 h-4" />,
      color: 'border-emerald-200',
      iconoColor: 'bg-emerald-100 text-emerald-700',
    },
    {
      etiqueta: 'Eventos de auditoría',
      valor: datos.auditoria.length,
      detalle: `${aprendicesDistintos} aprendices con historial`,
      icono: <Activity className="w-4 h-4" />,
      color: 'border-slate-200',
      iconoColor: 'bg-indigo-100 text-indigo-700',
    },
  ];

  const tiposDisponibles = useMemo(() => {
    const tipos = new Set(
      datos.activos
        .map((activo) => etiquetaTipoActivo(activo.tipo))
        .filter(Boolean),
    );

    return Array.from(tipos).sort((a, b) => a.localeCompare(b, 'es'));
  }, [datos.activos]);

  const activosFiltrados = useMemo(() => {
    const termino = busquedaActivo.trim().toLowerCase();

    return datos.activos.filter((activo) => {
      const coincideTipo =
        filtroTipo === 'todos' || etiquetaTipoActivo(activo.tipo) === filtroTipo;
      const coincideEstado =
        filtroEstado === 'todos' ||
        activo.estado_actual.trim().toLowerCase() === filtroEstado;

      if (!coincideTipo || !coincideEstado) return false;
      if (!termino) return true;

      return [
        activo.codigo_barras,
        activo.marca,
        activo.modelo,
        activo.serial,
        activo.tipo,
        activo.ambiente?.nombre,
      ]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(termino));
    });
  }, [busquedaActivo, datos.activos, filtroEstado, filtroTipo]);

  const ambientesFiltrados = useMemo(() => {
    const termino = busquedaAmbiente.trim().toLowerCase();
    if (!termino) return datos.ambientes;

    return datos.ambientes.filter((ambiente) =>
      [ambiente.nombre, ambiente.codigo, ambiente.tipo, ambiente.sede?.nombre]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(termino)),
    );
  }, [busquedaAmbiente, datos.ambientes]);

  const historialFiltrado = useMemo(() => {
    const termino = busquedaHistorial.trim().toLowerCase();
    if (!termino) return datos.historial;

    return datos.historial.filter((registro) => {
      const equipos = registro.registro_uso_activo
        .map((item) => item.activo.codigo_barras)
        .join(' ');

      return [
        nombreCompleto(registro.usuario),
        registro.usuario.documento,
        nombreCompleto(registro.clase_formacion.usuario),
        registro.clase_formacion.ficha.codigo,
        registro.clase_formacion.ambiente.nombre,
        equipos,
      ]
        .join(' ')
        .toLowerCase()
        .includes(termino);
    });
  }, [busquedaHistorial, datos.historial]);

  const auditoriaFiltrada = useMemo(() => {
    const termino = busquedaAuditoria.trim().toLowerCase();
    if (!termino) return datos.auditoria;

    return datos.auditoria.filter((evento) =>
      [
        evento.accion,
        evento.tabla_afectada,
        String(evento.registro_afectado ?? ''),
        evento.registro_uso ? nombreCompleto(evento.registro_uso.usuario) : '',
        evento.registro_uso?.usuario.documento,
      ]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(termino)),
    );
  }, [busquedaAuditoria, datos.auditoria]);

  const cambiarEstadoNovedad = async (id: number, estado_novedad: string) => {
    setActualizandoNovedad(id);
    try {
      await actualizarEstadoNovedad(id, estado_novedad);
      setDatos((prev) => ({
        ...prev,
        novedades: prev.novedades.map((novedad) =>
          novedad.id_novedad === id ? { ...novedad, estado_novedad } : novedad,
        ),
      }));
    } catch (error) {
      setErrores((prev) => [
        ...prev,
        `No fue posible actualizar la novedad: ${getErrorMessage(error)}`,
      ]);
    } finally {
      setActualizandoNovedad(null);
    }
  };

  if (!currentUser) return null;

  const tabs: Array<{ id: TabAdmin; etiqueta: string; icono: React.ReactNode; total?: number }> = [
    { id: 'resumen', etiqueta: 'Resumen General', icono: <Shield className="w-4 h-4" /> },
    { id: 'historial', etiqueta: 'Historial Global', icono: <History className="w-4 h-4" />, total: datos.historial.length },
    { id: 'novedades', etiqueta: 'Reportes y Novedades', icono: <ClipboardList className="w-4 h-4" />, total: datos.novedades.length },
    { id: 'auditoria', etiqueta: 'Auditoría', icono: <Activity className="w-4 h-4" />, total: datos.auditoria.length },
    { id: 'activos', etiqueta: 'Activos', icono: <Laptop className="w-4 h-4" />, total: datos.activos.length },
    { id: 'ambientes', etiqueta: 'Ambientes', icono: <MapPin className="w-4 h-4" />, total: datos.ambientes.length },
    { id: 'instructores', etiqueta: 'Instructores', icono: <UserPlus className="w-4 h-4" /> },
    { id: 'importacion', etiqueta: 'Importación Masiva', icono: <UploadCloud className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="bg-gradient-to-r from-brand-900 to-brand-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-80 h-full bg-white/5 skew-x-12 pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-500 text-white px-2.5 py-0.5 rounded-full">
              <Shield className="w-3 h-3" /> Administración
            </span>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight mt-2">
              Panel de control institucional
            </h2>
            <p className="text-xs text-white/70 mt-1">
              SIGEA · Gestión Institucional
            </p>
          </div>

          <button
            onClick={() => void cargarTodo()}
            disabled={cargando}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 text-emerald-300 ${cargando ? 'animate-spin' : ''}`} />
            {cargando ? 'Consultando API...' : 'Actualizar datos'}
          </button>
        </div>
      </div>

      {errores.length > 0 && (
        <div className="bg-red-50 border border-red-300 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-red-900 font-bold text-xs">
            <WifiOff className="w-4 h-4" />
            Algunas consultas no pudieron completarse
          </div>
          {errores.map((mensaje) => (
            <p key={mensaje} className="text-[11px] text-red-700 flex items-center gap-1.5">
              <AlertCircle className="w-3 h-3 shrink-0" />
              {mensaje}
            </p>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.etiqueta} className={`bg-white rounded-2xl border ${kpi.color} p-4 shadow-xs`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {kpi.etiqueta}
              </span>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${kpi.iconoColor}`}>
                {cargando ? <Loader2 className="w-4 h-4 animate-spin" /> : kpi.icono}
              </div>
            </div>
            <p className="text-2xl font-black text-brand-900 mt-2">
              {cargando ? '—' : kpi.valor}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">{kpi.detalle}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === tab.id
                ? 'bg-brand-900 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span className={activeTab === tab.id ? 'text-emerald-400' : 'text-slate-400'}>
              {tab.icono}
            </span>
            {tab.etiqueta}
            {typeof tab.total === 'number' && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  activeTab === tab.id ? 'bg-white/15 text-white' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {tab.total}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'resumen' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Últimos eventos de auditoría</h3>
                <p className="text-xs text-slate-500 mt-1">Trazabilidad de apertura y cierre de puestos.</p>
              </div>
              <button
                onClick={() => setActiveTab('auditoria')}
                className="text-[11px] font-bold text-brand-700 hover:text-brand-900"
              >
                Ver todo
              </button>
            </div>

            {cargando ? (
              <div className="p-5 space-y-2 animate-pulse">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-12 bg-slate-100 rounded-xl" />
                ))}
              </div>
            ) : datos.auditoria.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                <Activity className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-600">Todavía no hay eventos de auditoría.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {datos.auditoria.slice(0, 6).map((evento) => (
                  <li key={evento.id_auditoria} className="px-5 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">
                        {etiquetaAccion(evento.accion)}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {evento.registro_uso
                          ? `${nombreCompleto(evento.registro_uso.usuario)} · Doc. ${evento.registro_uso.usuario.documento}`
                          : `${evento.tabla_afectada} #${evento.registro_afectado ?? 'N/D'}`}
                      </p>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0 text-right">
                      {formatearFechaHora(evento.fecha_hora)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Boxes className="w-4 h-4 text-brand-700" />
                Estado del inventario
              </h3>
              <div className="mt-4 space-y-3">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                    <span>Disponibles</span>
                    <span>{activosDisponibles}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{
                        width: `${totalActivos === 0 ? 0 : Math.round((activosDisponibles / totalActivos) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                    <span>En uso</span>
                    <span>{activosEnUso}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-blue-500"
                      style={{
                        width: `${totalActivos === 0 ? 0 : Math.round((activosEnUso / totalActivos) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                    <span>Otros estados</span>
                    <span>{Math.max(0, totalActivos - activosDisponibles - activosEnUso)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-slate-400"
                      style={{
                        width: `${
                          totalActivos === 0
                            ? 0
                            : Math.round(
                                (Math.max(0, totalActivos - activosDisponibles - activosEnUso) /
                                  totalActivos) *
                                  100,
                              )
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-brand-700" />
                Actividad reciente
              </h3>
              <div className="mt-3 space-y-2 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Registros de uso</span>
                  <strong className="text-brand-900">{datos.historial.length}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Puestos abiertos</span>
                  <strong className="text-blue-700">{registrosAbiertos}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Aprendices con historial</span>
                  <strong className="text-brand-900">{aprendicesDistintos}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Eventos auditados</span>
                  <strong className="text-brand-900">{datos.auditoria.length}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'historial' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Historial global de puestos</h3>
              <p className="text-xs text-slate-500 mt-1">
                Todos los registros de uso de SIGEA, con aprendiz, instructor, clase y equipos.
              </p>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={busquedaHistorial}
                onChange={(e) => setBusquedaHistorial(e.target.value)}
                placeholder="Buscar aprendiz, ficha o equipo..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-700"
              />
            </div>
          </div>

          {cargando ? (
            <div className="space-y-2 animate-pulse">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="h-14 bg-slate-100 rounded-xl" />
              ))}
            </div>
          ) : historialFiltrado.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-2">
              <History className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-600">
                {datos.historial.length === 0
                  ? 'Todavía no hay registros de uso en el sistema.'
                  : 'No hay registros que coincidan con la búsqueda.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[1120px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="py-3 px-3">Fecha / Clase</th>
                    <th className="py-3 px-3">Aprendiz</th>
                    <th className="py-3 px-3">Instructor</th>
                    <th className="py-3 px-3">Ambiente</th>
                    <th className="py-3 px-3">Ficha / Programa</th>
                    <th className="py-3 px-3">Equipos</th>
                    <th className="py-3 px-3">Inicio / Fin</th>
                    <th className="py-3 px-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historialFiltrado.map((registro) => (
                    <tr key={registro.id_registro} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">
                          {formatearFechaClase(registro.clase_formacion.fecha)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Clase #{registro.id_clase} · Registro #{registro.id_registro}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800">{nombreCompleto(registro.usuario)}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{registro.usuario.documento}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        {nombreCompleto(registro.clase_formacion.usuario)}
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <div className="font-medium">Ambiente {registro.clase_formacion.ambiente.nombre}</div>
                        <div className="text-[10px] text-slate-400">
                          {registro.clase_formacion.ambiente.tiene_torre ? 'Con torre' : 'Sin torre'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <div className="font-medium">Ficha {registro.clase_formacion.ficha.codigo}</div>
                        <div className="text-[10px] text-slate-400 max-w-[180px]">
                          {registro.clase_formacion.ficha.programa_formacion?.nombre}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1 max-w-[220px]">
                          {registro.registro_uso_activo.map((item) => (
                            <button
                              key={`${registro.id_registro}-${item.id_activo}`}
                              type="button"
                              onClick={() => setSelectedBadgeAsset(item.activo)}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-brand-900 hover:border-brand-400"
                              title={`${etiquetaTipoActivo(item.activo.tipo)} · ${item.activo.codigo_barras}`}
                            >
                              <IconoEquipo tipo={item.activo.tipo} />
                              {item.activo.codigo_barras}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <div>{formatearFechaHora(registro.fecha_hora_registro)}</div>
                        <div className="text-[10px] text-slate-400">
                          {registro.fecha_hora_fin ? formatearFechaHora(registro.fecha_hora_fin) : 'En uso'}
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'novedades' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Reportes y Novedades</h3>
            <p className="text-xs text-slate-500 mt-1">
              Incidentes reportados en los activos, ordenados del más reciente al más antiguo.
            </p>
          </div>
          {cargando ? (
            <div className="space-y-2 animate-pulse">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-14 bg-slate-100 rounded-xl" />
              ))}
            </div>
          ) : datos.novedades.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No hay novedades reportadas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1150px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="py-3 px-3">Fecha</th>
                    <th className="py-3 px-3">Activo</th>
                    <th className="py-3 px-3">Tipo de falla</th>
                    <th className="py-3 px-3">Severidad</th>
                    <th className="py-3 px-3">Descripción detallada</th>
                    <th className="py-3 px-3">Reportado por</th>
                    <th className="py-3 px-3">Clase / Ambiente</th>
                    <th className="py-3 px-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {datos.novedades.map((novedad) => (
                    <tr key={novedad.id_novedad} className="align-top hover:bg-slate-50">
                      <td className="py-3 px-3 text-slate-600">
                        {novedad.fecha_reporte
                          ? formatearFechaHora(novedad.fecha_reporte)
                          : 'Sin fecha'}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">
                          {novedad.activo.codigo_barras}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {etiquetaTipoActivo(novedad.activo.tipo)} · {novedad.activo.descripcion}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {novedad.tipo_novedad ?? 'Sin tipo'}
                      </td>
                      <td className="py-3 px-3">
                        <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">
                          {novedad.severidad ?? 'Sin severidad'}
                        </span>
                      </td>
                      <td className="max-w-[280px] whitespace-normal py-3 px-3 text-slate-700">
                        {novedad.descripcion}
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <div className="font-semibold">
                          {nombreCompleto(novedad.usuario)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Doc. {novedad.usuario.documento} ·{' '}
                          {novedad.rol_reportante ?? 'Rol no definido'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        <div>Ficha {novedad.clase_formacion?.ficha.codigo ?? 'N/D'}</div>
                        <div className="text-[10px]">
                          {novedad.clase_formacion?.ambiente.nombre ?? 'Ambiente N/D'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          aria-label={`Estado del reporte ${novedad.id_novedad}`}
                          value={novedad.estado_novedad ?? 'Abierta'}
                          disabled={actualizandoNovedad === novedad.id_novedad}
                          onChange={(event) =>
                            void cambiarEstadoNovedad(
                              novedad.id_novedad,
                              event.target.value,
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 disabled:opacity-60"
                        >
                          {ESTADOS_NOVEDAD.map((estado) => (
                            <option key={estado} value={estado}>
                              {estado}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'auditoria' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Bitácora de auditoría</h3>
              <p className="text-xs text-slate-500 mt-1">
                Eventos inmutables registrados por el backend, sin datos sensibles de usuarios.
              </p>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={busquedaAuditoria}
                onChange={(e) => setBusquedaAuditoria(e.target.value)}
                placeholder="Buscar acción, usuario o tabla..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-700"
              />
            </div>
          </div>

          {cargando ? (
            <div className="space-y-2 animate-pulse">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="h-12 bg-slate-100 rounded-xl" />
              ))}
            </div>
          ) : auditoriaFiltrada.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-2">
              <Activity className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-600">
                {datos.auditoria.length === 0
                  ? 'Todavía no hay eventos de auditoría.'
                  : 'No hay eventos que coincidan con la búsqueda.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[860px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="py-3 px-3">Evento</th>
                    <th className="py-3 px-3">Tabla / Registro</th>
                    <th className="py-3 px-3">Usuario</th>
                    <th className="py-3 px-3">Fecha y hora</th>
                    <th className="py-3 px-3">IP origen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditoriaFiltrada.map((evento) => (
                    <tr key={evento.id_auditoria} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{etiquetaAccion(evento.accion)}</div>
                        <div className="text-[10px] font-mono text-slate-400">{evento.accion}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <div className="font-medium">{evento.tabla_afectada}</div>
                        <div className="text-[10px] text-slate-400">#{evento.registro_afectado ?? 'N/D'}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        {evento.registro_uso ? (
                          <>
                            <div className="font-medium">{nombreCompleto(evento.registro_uso.usuario)}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {evento.registro_uso.usuario.documento}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600">{formatearFechaHora(evento.fecha_hora)}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                        {evento.ip_origen || 'No registrada'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'activos' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Inventario de activos</h3>
              <p className="text-xs text-slate-500 mt-1">
                {totalActivos} activos registrados · {activosDisponibles} disponibles · {activosEnUso} en uso
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={busquedaActivo}
                  onChange={(e) => setBusquedaActivo(e.target.value)}
                  placeholder="Buscar código, marca o serial..."
                  className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-700"
                />
              </div>
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-700"
              >
                <option value="todos">Todos los tipos</option>
                {tiposDisponibles.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {tipo}
                  </option>
                ))}
              </select>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-700"
              >
                <option value="todos">Todos los estados</option>
                <option value="disponible">Disponible</option>
                <option value="en_uso">En uso</option>
                <option value="en_mantenimiento">En mantenimiento</option>
                <option value="dado_de_baja">Dado de baja</option>
              </select>
            </div>
          </div>

          {cargando ? (
            <div className="space-y-2 animate-pulse">
              {[1, 2, 3, 4, 5].map((item) => (
                <div key={item} className="h-12 bg-slate-100 rounded-xl" />
              ))}
            </div>
          ) : activosFiltrados.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-2">
              <Laptop className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-600">
                {datos.activos.length === 0
                  ? 'No hay activos registrados.'
                  : 'No hay activos que coincidan con los filtros.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[980px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="py-3 px-3">Código de barras</th>
                    <th className="py-3 px-3">Tipo</th>
                    <th className="py-3 px-3">Marca / Modelo</th>
                    <th className="py-3 px-3">Serial</th>
                    <th className="py-3 px-3">Ambiente</th>
                    <th className="py-3 px-3">Estado</th>
                    <th className="py-3 px-3">Registro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activosFiltrados.map((activo) => (
                    <tr key={activo.id_activo} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-bold text-brand-900">
                        <button
                          onClick={() => setSelectedBadgeAsset(activo)}
                          className="hover:underline flex items-center gap-1"
                        >
                          <QrCode className="w-3.5 h-3.5 text-slate-400" />
                          <span>{activo.codigo_barras}</span>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          <IconoEquipo tipo={activo.tipo} />
                          {etiquetaTipoActivo(activo.tipo)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {[activo.marca, activo.modelo].filter(Boolean).join(' · ') || 'Sin registrar'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                        {activo.serial || 'N/D'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {activo.ambiente
                          ? `${activo.ambiente.nombre} (${activo.ambiente.codigo})`
                          : activo.id_ambiente_actual
                            ? `Ambiente #${activo.id_ambiente_actual}`
                            : 'Sin asignar'}
                      </td>
                      <td className="py-2.5 px-3">
                        <EstiloEstado estado={activo.estado_actual} />
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {formatearFechaHora(activo.fecha_registro)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'ambientes' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Ambientes de formación</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {totalAmbientes} ambientes reportados por la API, con su sede y equipamiento.
                </p>
              </div>
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={busquedaAmbiente}
                  onChange={(e) => setBusquedaAmbiente(e.target.value)}
                  placeholder="Buscar ambiente o sede..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-700"
                />
              </div>
            </div>

            {cargando ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 animate-pulse">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-36 bg-slate-100 rounded-xl" />
                ))}
              </div>
            ) : ambientesFiltrados.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                <MapPin className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-600">
                  {datos.ambientes.length === 0
                    ? 'No hay ambientes registrados.'
                    : 'No hay ambientes que coincidan con la búsqueda.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {ambientesFiltrados.map((ambiente) => {
                  const equipos = datos.activos.filter(
                    (activo) => activo.id_ambiente_actual === ambiente.id_ambiente,
                  ).length;

                  return (
                    <div
                      key={ambiente.id_ambiente}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:border-brand-400 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">
                            Ambiente {ambiente.nombre}
                          </h4>
                          <p className="text-[11px] text-slate-500">Código {ambiente.codigo}</p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            ambiente.tiene_torre
                              ? 'bg-brand-900/10 text-brand-900 border-brand-300'
                              : 'bg-slate-100 text-slate-600 border-slate-300'
                          }`}
                        >
                          {ambiente.tiene_torre ? 'Con torre' : 'Sin torre'}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                        <div className="bg-slate-50 rounded-lg p-2">
                          <span className="block text-slate-400">Capacidad</span>
                          <strong className="text-slate-800">{ambiente.capacidad} puestos</strong>
                        </div>
                        <div className="bg-slate-50 rounded-lg p-2">
                          <span className="block text-slate-400">Equipos</span>
                          <strong className="text-slate-800">{equipos} activos</strong>
                        </div>
                      </div>

                      <div className="mt-3 space-y-1 text-[11px] text-slate-600">
                        <p className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-slate-400" />
                          {ambiente.tipo.replace(/_/g, ' ')}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {ambiente.sede?.nombre || `Sede #${ambiente.id_sede}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-brand-700" />
              Resumen de ambientes
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[720px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="py-2.5 px-3">Ambiente</th>
                    <th className="py-2.5 px-3">Sede</th>
                    <th className="py-2.5 px-3">Tipo</th>
                    <th className="py-2.5 px-3">Capacidad</th>
                    <th className="py-2.5 px-3">Torre</th>
                    <th className="py-2.5 px-3">Activos asignados</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {datos.ambientes.map((ambiente) => {
                    const equipos = datos.activos.filter(
                      (activo) => activo.id_ambiente_actual === ambiente.id_ambiente,
                    ).length;

                    return (
                      <tr key={ambiente.id_ambiente} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {ambiente.nombre} <span className="font-mono text-[10px] text-slate-400">({ambiente.codigo})</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {ambiente.sede?.nombre || `Sede #${ambiente.id_sede}`}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{ambiente.tipo.replace(/_/g, ' ')}</td>
                        <td className="py-2.5 px-3 text-slate-700">{ambiente.capacidad}</td>
                        <td className="py-2.5 px-3">
                          {ambiente.tiene_torre ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Sí
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <AlertCircle className="w-3.5 h-3.5" /> No
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{equipos}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'instructores' && <RegistroInstructoresView />}

      {activeTab === 'importacion' && <ImportacionMasivaView />}

      <QRBadgeModal activo={selectedBadgeAsset} onClose={() => setSelectedBadgeAsset(null)} />
    </div>
  );
};
