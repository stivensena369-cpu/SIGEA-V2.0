import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSigea } from '../../context/SigeaContext';
import {
  Activo,
  ClaseActiva,
  RegistroUso,
  Usuario,
  etiquetaTipoActivo,
  iniciales,
  nombreCompleto,
} from '../../types';
import {
  ApiError,
  getClaseActiva,
  getHistorialRegistros,
} from '../../services/api';
import {
  formatearDuracion,
  formatearFechaClase,
  formatearFechaHora,
  formatearRangoClase,
  getErrorMessage,
} from '../../utils/format';
import { QRBadgeModal } from '../common/QRBadgeModal';
import {
  Users,
  CheckCircle2,
  AlertCircle,
  Clock,
  MapPin,
  RefreshCw,
  History,
  Calendar,
  Layers,
  Loader2,
  WifiOff,
  ShieldCheck,
  Search,
  GraduationCap,
  UserCheck,
  Monitor,
  Keyboard,
  Mouse,
  Cpu,
} from 'lucide-react';

type EstadoCarga = 'cargando' | 'listo' | 'sin-clase' | 'error';
type Toast = { success: boolean; message: string } | null;

interface AprendizEstado {
  usuario: Usuario;
  registroAbierto: RegistroUso | null;
}

function IconoEquipo({ tipo }: { tipo?: string | null }) {
  const valor = (tipo ?? '').toLowerCase();

  if (valor === 'teclado') return <Keyboard className="w-3.5 h-3.5" />;
  if (valor === 'mouse' || valor === 'ratón' || valor === 'raton') return <Mouse className="w-3.5 h-3.5" />;
  if (valor === 'torre' || valor === 'cpu') return <Cpu className="w-3.5 h-3.5" />;
  return <Monitor className="w-3.5 h-3.5" />;
}

export const InstructorDashboard: React.FC = () => {
  const { currentUser } = useSigea();

  const [activeTab, setActiveTab] = useState<'seguimiento' | 'historial'>('seguimiento');
  const [clase, setClase] = useState<ClaseActiva | null>(null);
  const [estadoClase, setEstadoClase] = useState<EstadoCarga>('cargando');
  const [mensajeClase, setMensajeClase] = useState('');

  const [historial, setHistorial] = useState<RegistroUso[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [errorHistorial, setErrorHistorial] = useState('');

  const [busqueda, setBusqueda] = useState('');
  const [selectedBadgeAsset, setSelectedBadgeAsset] = useState<Activo | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [refrescando, setRefrescando] = useState(false);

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

  useEffect(() => {
    void cargarClase();
    void cargarHistorial();
  }, [cargarClase, cargarHistorial]);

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

    return aprendices.filter(({ usuario, registroAbierto }) => {
      const equipos = registroAbierto?.registro_uso_activo
        .map((item) => item.activo.codigo_barras)
        .join(' ') ?? '';

      return [
        nombreCompleto(usuario),
        usuario.documento,
        usuario.email,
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

  const refrescarTodo = async () => {
    setRefrescando(true);

    try {
      await Promise.all([cargarClase(true), cargarHistorial()]);
      aviso(true, 'Datos de la clase actualizados correctamente.');
    } finally {
      setRefrescando(false);
    }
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
          <button
            onClick={() => setToast(null)}
            className="text-xs font-bold text-slate-400 hover:text-slate-700 ml-4"
          >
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
                Puedes consultar el historial de puestos de las clases que has impartido.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('historial')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shrink-0"
          >
            <History className="w-4 h-4" />
            Ver historial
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
        <>
          <div className="bg-gradient-to-r from-brand-900 to-brand-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            <div className="absolute right-0 top-0 w-80 h-full bg-white/5 skew-x-12 pointer-events-none" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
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

              <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/20 text-center min-w-[220px] shrink-0">
                <span className="text-[10px] text-white/70 uppercase tracking-wider font-semibold block mb-1">
                  Aprendices registrados
                </span>
                <div className="flex items-center justify-center space-x-2 mb-2">
                  <span className={`w-3 h-3 rounded-full ${pendientes === 0 ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span className="font-bold text-sm text-white">
                    {registrados} de {aprendices.length}
                  </span>
                </div>
                <div className="w-full bg-black/30 rounded-full h-2 overflow-hidden border border-white/10">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-500"
                    style={{
                      width: `${aprendices.length === 0 ? 0 : Math.round((registrados / aprendices.length) * 100)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-white/70 mt-1 block">
                  {pendientes === 0
                    ? 'Todos los aprendices registraron su puesto'
                    : `${pendientes} aprendiz(ces) pendiente(s)`}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Aprendices en ficha
                </span>
                <div className="w-9 h-9 rounded-xl bg-brand-900/10 text-brand-900 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-brand-900 mt-2">{aprendices.length}</p>
              <p className="text-[11px] text-slate-400 mt-1">Matrícula de la ficha {clase.ficha.codigo}</p>
            </div>

            <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                  Con puesto activo
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-emerald-700 mt-2">{registrados}</p>
              <p className="text-[11px] text-emerald-600/70 mt-1">Registro abierto en esta clase</p>
            </div>

            <div className="bg-white rounded-2xl border border-red-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-red-700">
                  Pendientes
                </span>
                <div className="w-9 h-9 rounded-xl bg-red-100 text-red-700 flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-red-700 mt-2">{pendientes}</p>
              <p className="text-[11px] text-red-600/70 mt-1">Sin registrar puesto aún</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Equipos en uso
                </span>
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-brand-900 mt-2">{totalEquiposEnUso}</p>
              <p className="text-[11px] text-slate-400 mt-1">Activos vinculados a puestos abiertos</p>
            </div>
          </div>
        </>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-2 gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('seguimiento')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'seguimiento'
                ? 'bg-brand-900 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserCheck className="w-4 h-4 text-emerald-400" />
            <span>Seguimiento en vivo</span>
          </button>
          <button
            onClick={() => setActiveTab('historial')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'historial'
                ? 'bg-brand-900 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="w-4 h-4 text-emerald-400" />
            <span>Historial de Puestos</span>
          </button>
        </div>

        <button
          onClick={() => void refrescarTodo()}
          disabled={refrescando}
          className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-brand-700 ${refrescando ? 'animate-spin' : ''}`} />
          {refrescando ? 'Actualizando...' : 'Actualizar datos'}
        </button>
      </div>

      {activeTab === 'seguimiento' && (
        <div className="space-y-4">
          {estadoClase === 'sin-clase' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-xs">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="font-bold text-slate-900">Sin clase activa para supervisar</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                El seguimiento en vivo solo está disponible cuando tienes una clase “En Curso” hoy.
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

          {clase && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Aprendices de la ficha {clase.ficha.codigo}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    En verde si mantienen un puesto registrado en esta clase; en rojo si aún no lo registran.
                  </p>
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar por nombre, documento o código..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-700"
                  />
                </div>
              </div>

              {aprendices.length === 0 ? (
                <div className="py-14 text-center text-xs text-slate-400 space-y-2">
                  <Users className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-600">La ficha no tiene aprendices matriculados.</p>
                </div>
              ) : aprendicesFiltrados.length === 0 ? (
                <div className="py-14 text-center text-xs text-slate-400 space-y-2">
                  <Search className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-600">No hay aprendices que coincidan con la búsqueda.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <th className="py-3 px-4">Aprendiz</th>
                        <th className="py-3 px-4">Documento</th>
                        <th className="py-3 px-4">Estado</th>
                        <th className="py-3 px-4">Puesto / Equipos</th>
                        <th className="py-3 px-4">Hora de registro</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {aprendicesFiltrados.map(({ usuario, registroAbierto }) => {
                        const registrado = registroAbierto !== null;

                        return (
                          <tr
                            key={usuario.id_usuario}
                            className={registrado ? 'bg-emerald-50/40 hover:bg-emerald-50' : 'bg-red-50/30 hover:bg-red-50/60'}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-9 h-9 rounded-xl flex items-center justify-center text-[11px] font-black shrink-0 ${
                                    registrado
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                      : 'bg-red-100 text-red-800 border border-red-300'
                                  }`}
                                >
                                  {iniciales(usuario)}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">
                                    {nombreCompleto(usuario)}
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate">{usuario.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-700">{usuario.documento}</td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                                  registrado
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : 'bg-red-100 text-red-800 border-red-300'
                                }`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${registrado ? 'bg-emerald-500' : 'bg-red-500'}`} />
                                {registrado ? 'Puesto registrado' : 'Pendiente'}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              {registroAbierto ? (
                                <div className="flex flex-wrap gap-1 max-w-[280px]">
                                  {registroAbierto.registro_uso_activo.map((item) => (
                                    <button
                                      key={item.id_activo}
                                      type="button"
                                      onClick={() => setSelectedBadgeAsset(item.activo)}
                                      title={`Ver ficha de ${item.activo.codigo_barras}`}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-emerald-200 font-mono text-[10px] text-brand-900 hover:border-brand-400"
                                    >
                                      <IconoEquipo tipo={item.activo.tipo} />
                                      {item.activo.codigo_barras}
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[11px] text-red-700 font-medium">
                                  Sin equipos vinculados
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {registroAbierto ? (
                                <>
                                  <div className="font-medium">{formatearFechaHora(registroAbierto.fecha_hora_registro)}</div>
                                  <div className="text-[10px] text-slate-400">
                                    Registro #{registroAbierto.id_registro} ·{' '}
                                    {formatearDuracion(registroAbierto.fecha_hora_registro, null)}
                                  </div>
                                </>
                              ) : (
                                <span className="text-[11px] text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Datos en vivo de PostgreSQL · clase #{clase.id_clase}
                </span>
                <span className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    {registrados} registrados
                  </span>
                  <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    {pendientes} pendientes
                  </span>
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'historial' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Historial de Puestos Impartidos</h3>
              <p className="text-xs text-slate-500 mt-1">
                Registros reales de las clases que has dictado, con aprendiz, ambiente y equipos.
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
              <p className="font-semibold text-slate-600">Todavía no hay registros en tus clases.</p>
              <p>Cuando tus aprendices registren sus puestos aparecerán aquí.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[1000px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <th className="py-3 px-3">Fecha / Clase</th>
                    <th className="py-3 px-3">Aprendiz</th>
                    <th className="py-3 px-3">Ficha / Programa</th>
                    <th className="py-3 px-3">Ambiente</th>
                    <th className="py-3 px-3">Equipos</th>
                    <th className="py-3 px-3">Inicio / Fin</th>
                    <th className="py-3 px-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historial.map((registro) => (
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
                        <div className="font-medium">Ficha {registro.clase_formacion.ficha.codigo}</div>
                        <div className="text-[10px] text-slate-400 max-w-[190px]">
                          {registro.clase_formacion.ficha.programa_formacion?.nombre}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <div className="font-medium">Ambiente {registro.clase_formacion.ambiente.nombre}</div>
                        <div className="text-[10px] text-slate-400">
                          {registro.clase_formacion.ambiente.tiene_torre ? 'Con torre' : 'Sin torre'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1 max-w-[230px]">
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

      <QRBadgeModal activo={selectedBadgeAsset} onClose={() => setSelectedBadgeAsset(null)} />
    </div>
  );
};
