import React, { useState } from 'react';
import { useSigea } from '../../context/SigeaContext';
import { getErrorMessage } from '../../utils/format';
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

interface ErroresFormulario {
  documento?: string;
  password?: string;
}

export const LoginView: React.FC = () => {
  const { login } = useSigea();
  const [documento, setDocumento] = useState('');
  const [password, setPassword] = useState('');
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorMsg, setErrorMsg] = useState('');
  const [cargando, setCargando] = useState(false);

  const validar = (): boolean => {
    const nuevosErrores: ErroresFormulario = {};

    if (!documento.trim()) {
      nuevosErrores.documento = 'El número de documento es obligatorio.';
    }

    if (!password.trim()) {
      nuevosErrores.password = 'La contraseña es obligatoria.';
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!validar()) return;

    setCargando(true);

    try {
      await login(documento, password);
      // App detecta el usuario autenticado y renderiza el panel de su rol.
    } catch (error) {
      setErrorMsg(getErrorMessage(error));
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 font-sans">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center p-2 mb-2">
          <img src="/logo_transparente.png" alt="SIGEA Logo" className="h-16 w-auto object-contain" />
        </div>
        <h1 className="text-2xl font-black text-[#002D5A] tracking-tight">SIGEA</h1>
        <p className="text-xs font-bold text-emerald-600 tracking-wide uppercase mt-0.5">
          Sistema Integral de Gestión de Entornos y Activos
        </p>
        <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
          Control de sesiones de formación y trazabilidad de activos tecnológicos por código de barras
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-xl rounded-2xl border border-slate-200">
          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center space-x-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="login-doc-input" className="block text-xs font-bold text-slate-700 mb-1">
                Número de Documento (Identificación)
              </label>
              <input
                type="text"
                id="login-doc-input"
                value={documento}
                disabled={cargando}
                onChange={(e) => {
                  setDocumento(e.target.value);
                  if (errores.documento) setErrores((prev) => ({ ...prev, documento: undefined }));
                }}
                placeholder="Ej. 1000000003"
                aria-invalid={Boolean(errores.documento)}
                className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#002D5A] focus:border-transparent focus:bg-white transition-all disabled:opacity-60 ${
                  errores.documento ? 'border-red-400 bg-red-50/40' : 'border-slate-300'
                }`}
              />
              {errores.documento && (
                <p className="mt-1 text-[11px] font-semibold text-red-600">{errores.documento}</p>
              )}
            </div>

            <div>
              <label htmlFor="login-password-input" className="block text-xs font-bold text-slate-700 mb-1">
                Contraseña Institucional
              </label>
              <input
                type="password"
                id="login-password-input"
                value={password}
                disabled={cargando}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errores.password) setErrores((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="••••••••"
                aria-invalid={Boolean(errores.password)}
                className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#002D5A] focus:border-transparent focus:bg-white transition-all disabled:opacity-60 ${
                  errores.password ? 'border-red-400 bg-red-50/40' : 'border-slate-300'
                }`}
              />
              {errores.password && (
                <p className="mt-1 text-[11px] font-semibold text-red-600">{errores.password}</p>
              )}
            </div>

            <button
              type="submit"
              id="login-submit-btn"
              disabled={cargando}
              className="w-full py-3 bg-[#002D5A] hover:bg-[#001f3f] text-white font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center space-x-2 cursor-pointer active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
            >
              {cargando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>Cargando...</span>
                </>
              ) : (
                <>
                  <span>Ingresar al Sistema</span>
                  <ArrowRight className="w-4 h-4 text-emerald-400" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className="mt-5 bg-white/70 border border-slate-200 rounded-xl p-4 text-[11px] text-slate-500 space-y-2">
          <p className="flex items-center gap-1.5 font-bold text-slate-700">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Acceso conectado a la API y a PostgreSQL
          </p>
          <p>
            Usuarios de prueba: <strong>1000000001</strong> (administrador),{' '}
            <strong>1000000002</strong> (instructor) y <strong>1000000003</strong> (aprendiz).
          </p>
          <p className="flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Contraseña de prueba: <strong>123456</strong></span>
          </p>
        </div>
      </div>
    </div>
  );
};
