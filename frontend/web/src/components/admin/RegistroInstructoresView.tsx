import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import type { ApiEnvelope } from '../../types';
import { formatearFechaHora, getErrorMessage } from '../../utils/format';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';

interface Instructor {
  id_usuario: number;
  documento: string;
  nombres: string;
  apellidos: string;
  email: string;
  rol: string;
  activo: boolean;
  fecha_registro: string;
}

interface FormularioInstructor {
  documento: string;
  nombres: string;
  apellidos: string;
  email: string;
  password: string;
}

const FORMULARIO_VACIO: FormularioInstructor = {
  documento: '',
  nombres: '',
  apellidos: '',
  email: '',
  password: '',
};

export const RegistroInstructoresView: React.FC = () => {
  const [formulario, setFormulario] = useState<FormularioInstructor>(FORMULARIO_VACIO);
  const [instructores, setInstructores] = useState<Instructor[]>([]);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargarInstructores = useCallback(async () => {
    setCargandoLista(true);

    try {
      const respuesta: ApiEnvelope<Instructor[]> = await apiFetch('/importacion/instructores');
      setInstructores(respuesta.data ?? []);
    } catch (errorCarga) {
      setError(getErrorMessage(errorCarga));
    } finally {
      setCargandoLista(false);
    }
  }, []);

  useEffect(() => {
    void cargarInstructores();
  }, [cargarInstructores]);

  const actualizarCampo = (campo: keyof FormularioInstructor, valor: string) => {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
  };

  const registrarInstructor = async (evento: React.FormEvent) => {
    evento.preventDefault();
    setGuardando(true);
    setError(null);
    setMensaje(null);

    try {
      const respuesta: ApiEnvelope<Instructor> = await apiFetch('/importacion/instructores', {
        method: 'POST',
        body: JSON.stringify(formulario),
      });

      setMensaje(
        `Instructor ${respuesta.data.nombres} ${respuesta.data.apellidos} registrado correctamente.`,
      );
      setFormulario(FORMULARIO_VACIO);
      await cargarInstructores();
    } catch (errorRegistro) {
      setError(getErrorMessage(errorRegistro));
    } finally {
      setGuardando(false);
    }
  };

  const campos: Array<{
    campo: keyof FormularioInstructor;
    etiqueta: string;
    tipo: string;
    placeholder: string;
    autocomplete: string;
  }> = [
    {
      campo: 'documento',
      etiqueta: 'Documento',
      tipo: 'text',
      placeholder: 'Ej. 1000000002',
      autocomplete: 'off',
    },
    {
      campo: 'nombres',
      etiqueta: 'Nombres',
      tipo: 'text',
      placeholder: 'Ej. Laura Marcela',
      autocomplete: 'given-name',
    },
    {
      campo: 'apellidos',
      etiqueta: 'Apellidos',
      tipo: 'text',
      placeholder: 'Ej. Gómez Pérez',
      autocomplete: 'family-name',
    },
    {
      campo: 'email',
      etiqueta: 'Correo institucional',
      tipo: 'email',
      placeholder: 'Ej. laura.gomez@sena.edu.co',
      autocomplete: 'email',
    },
    {
      campo: 'password',
      etiqueta: 'Contraseña inicial',
      tipo: 'password',
      placeholder: 'Mínimo 6 caracteres',
      autocomplete: 'new-password',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#13223B] flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Registrar Instructor</h3>
                <span className="text-[10px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full px-2 py-0.5">
                  HU-SIGEA-018
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Alta rápida de instructores para habilitar su ingreso y asociarlos luego a la
                programación de clases.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void cargarInstructores()}
            disabled={cargandoLista}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${cargandoLista ? 'animate-spin' : ''}`} />
            Actualizar lista
          </button>
        </div>

        <form onSubmit={registrarInstructor} className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {campos.map((item) => (
            <div key={item.campo} className={item.campo === 'password' ? 'md:col-span-2' : ''}>
              <label
                htmlFor={`instructor-${item.campo}`}
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                {item.etiqueta}
              </label>
              <input
                id={`instructor-${item.campo}`}
                type={item.tipo}
                value={formulario[item.campo]}
                onChange={(evento) => actualizarCampo(item.campo, evento.target.value)}
                placeholder={item.placeholder}
                autoComplete={item.autocomplete}
                required
                minLength={item.campo === 'password' ? 6 : undefined}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#13223B] focus:border-transparent focus:bg-white transition-all"
              />
            </div>
          ))}

          <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-400">
              La contraseña se cifra con bcrypt y nunca se muestra en pantalla ni en la API.
            </p>
            <button
              type="submit"
              disabled={guardando}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0D9488] hover:bg-teal-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
            >
              {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              {guardando ? 'Registrando...' : 'Registrar Instructor'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 bg-red-50 border border-red-300 rounded-xl p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <p className="text-xs text-red-700">{error}</p>
          </div>
        )}

        {mensaje && (
          <div className="mt-4 bg-emerald-50 border border-emerald-300 rounded-xl p-3 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-xs text-emerald-800">{mensaje}</p>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0D9488]" />
              Instructores registrados
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {instructores.length} {instructores.length === 1 ? 'instructor activo' : 'instructores activos'} en la
              plataforma.
            </p>
          </div>
        </div>

        {cargandoLista ? (
          <div className="space-y-2 animate-pulse">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-12 bg-slate-100 rounded-xl" />
            ))}
          </div>
        ) : instructores.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 space-y-2">
            <Users className="w-9 h-9 text-slate-300 mx-auto" />
            <p className="font-semibold text-slate-600">
              Todavía no hay instructores registrados desde el panel.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <th className="py-3 px-3">Documento</th>
                  <th className="py-3 px-3">Nombres y apellidos</th>
                  <th className="py-3 px-3">Correo institucional</th>
                  <th className="py-3 px-3">Rol</th>
                  <th className="py-3 px-3">Estado</th>
                  <th className="py-3 px-3">Registro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {instructores.map((instructor) => (
                  <tr key={instructor.id_usuario} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-mono font-bold text-[#13223B]">
                      {instructor.documento}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-800">
                      {instructor.nombres} {instructor.apellidos}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{instructor.email}</td>
                    <td className="py-3 px-3 text-slate-600 capitalize">{instructor.rol}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          instructor.activo
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-slate-100 text-slate-600 border-slate-300'
                        }`}
                      >
                        {instructor.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {formatearFechaHora(instructor.fecha_registro)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default RegistroInstructoresView;
