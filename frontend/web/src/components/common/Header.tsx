import React from 'react';
import { useSigea } from '../../context/SigeaContext';
import { normalizarRol, nombreCompleto, iniciales } from '../../types';
import { formatearFechaCorta } from '../../utils/format';
import {
  Users,
  Shield,
  GraduationCap,
  LogOut,
  Database,
  CalendarDays,
} from 'lucide-react';

function getRoleIcon(rol?: string) {
  const normalizado = normalizarRol(rol);

  if (normalizado === 'instructor') {
    return <GraduationCap className="w-4 h-4 text-[#468F7B]" />;
  }

  if (normalizado === 'administrador') {
    return <Shield className="w-4 h-4 text-emerald-400" />;
  }

  return <Users className="w-4 h-4 text-teal-300" />;
}

function getRoleBadgeStyle(rol?: string) {
  const normalizado = normalizarRol(rol);

  if (normalizado === 'instructor') {
    return 'bg-[#274E5D] text-emerald-200 border-[#3E7F75]';
  }

  if (normalizado === 'administrador') {
    return 'bg-emerald-950 text-emerald-300 border-emerald-700';
  }

  return 'bg-[#163144] text-teal-200 border-[#274E5D]';
}

function getRoleLabel(rol?: string) {
  const normalizado = normalizarRol(rol);
  if (normalizado === 'aprendiz') return 'Aprendiz';
  if (normalizado === 'instructor') return 'Instructor';
  if (normalizado === 'administrador') return 'Administrador';
  return 'Usuario';
}

export const Header: React.FC = () => {
  const { currentUser, logout } = useSigea();

  if (!currentUser) return null;

  return (
    <header className="bg-[#13223B] text-white shadow-lg sticky top-0 z-40 border-b border-[#274E5D]/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <div className="flex items-center space-x-3 shrink-0">
            <div className="w-10 h-10 rounded-lg bg-[#163144] p-1 flex items-center justify-center border border-[#274E5D] shadow-inner overflow-hidden">
              <img src="/logo_transparente.png" alt="Logo SIGEA" className="w-full h-full object-contain" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-white">SIGEA</span>
              <p className="text-xs text-[#94A3B8] hidden sm:block">
                Sistema Integral de Gestión de Entornos y Activos
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center space-x-5 text-xs text-[#94A3B8]">
            <span className="flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#468F7B]" />
              API SIGEA · PostgreSQL
            </span>
            <span className="flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-[#468F7B]" />
              {formatearFechaCorta(new Date().toISOString())}
            </span>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            <div className="hidden sm:flex items-center space-x-2.5 bg-[#163144] px-3 py-1.5 rounded-lg border border-[#274E5D]">
              <div className="w-8 h-8 rounded-lg bg-[#13223B] text-teal-200 flex items-center justify-center text-[11px] font-black">
                {iniciales(currentUser)}
              </div>
              <div className="text-left">
                <div className="text-xs font-semibold text-white leading-tight">
                  {nombreCompleto(currentUser)}
                </div>
                <div className="text-[10px] text-[#94A3B8]">
                  Doc. {currentUser.documento}
                </div>
              </div>
              <span className={`ml-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getRoleBadgeStyle(currentUser.rol)}`}>
                {getRoleLabel(currentUser.rol)}
              </span>
            </div>

            <button
              id="header-logout-btn"
              onClick={logout}
              title="Cerrar sesión"
              className="flex items-center space-x-1.5 px-2.5 py-2 rounded-md text-slate-300 hover:text-white hover:bg-red-500/20 transition-colors text-xs font-semibold"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>

      <div className="bg-[#163144] border-t border-[#274E5D]/60 px-4 py-1.5 text-xs text-slate-200 flex items-center justify-between">
        <div className="flex items-center space-x-2 min-w-0">
          <span className="text-[#94A3B8] hidden sm:inline">Sesión iniciada como:</span>
          <span className="font-semibold text-white truncate">{nombreCompleto(currentUser)}</span>
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${getRoleBadgeStyle(currentUser.rol)}`}>
            {getRoleLabel(currentUser.rol)}
          </span>
        </div>

        <div className="text-[11px] text-slate-300 flex items-center space-x-2 shrink-0">
          {getRoleIcon(currentUser.rol)}
          <span className="hidden sm:inline">Sesión autenticada</span>
          <span className="text-[#468F7B] font-semibold">JWT activo</span>
        </div>
      </div>
    </header>
  );
};
