import React, { useState } from 'react';
import { SigeaProvider, useSigea } from './context/SigeaContext';
import { Header } from './components/common/Header';
import { LegalModal, type TipoDocumentoLegal } from './components/common/LegalModal';
import { LoginView } from './components/auth/LoginView';
import { StudentDashboard } from './components/student/StudentDashboard';
import { InstructorDashboard } from './components/instructor/InstructorDashboard';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { normalizarRol } from './types';
import { Database, LogOut, ShieldAlert } from 'lucide-react';

const AppContent: React.FC = () => {
  const { currentUser, logout } = useSigea();
  const [tipoLegal, setTipoLegal] = useState<TipoDocumentoLegal | null>(null);

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col justify-between font-sans">
        <LoginView />
        <footer className="py-4 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
          <p>© 2026 SIGEA - Sistema Integral de Gestión de Entornos y Activos.</p>
        </footer>
      </div>
    );
  }

  const rol = normalizarRol(currentUser.rol);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-900">
      <Header />

      <main className="flex-1 pb-12">
        {rol === 'aprendiz' && <StudentDashboard />}
        {rol === 'instructor' && <InstructorDashboard />}
        {rol === 'administrador' && <AdminDashboard />}
        {rol === 'desconocido' && (
          <div className="max-w-3xl mx-auto px-4 py-16">
            <div className="bg-white border border-red-200 rounded-2xl p-8 shadow-sm text-center space-y-4">
              <ShieldAlert className="w-12 h-12 text-red-500 mx-auto" />
              <div>
                <h1 className="text-lg font-bold text-slate-900">Rol no reconocido</h1>
                <p className="text-sm text-slate-500 mt-1">
                  La cuenta <strong>{currentUser.documento}</strong> tiene el rol{' '}
                  <strong>{currentUser.rol || 'sin rol'}</strong>, que no está habilitado en SIGEA.
                </p>
              </div>
              <button
                onClick={logout}
                className="inline-flex items-center gap-2 px-4 py-2 bg-brand-900 hover:bg-brand-800 text-white rounded-xl text-xs font-bold"
              >
                <LogOut className="w-4 h-4" />
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center justify-center gap-2 text-center">
          <p className="font-semibold text-slate-700">
            © 2026 SIGEA - Sistema Integral de Gestión de Entornos y Activos.
          </p>
          <span className="flex items-center gap-1.5 text-[11px] text-emerald-700">
            <Database className="w-3.5 h-3.5" />
            Información conectada en tiempo real a PostgreSQL
          </span>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setTipoLegal('terminos')}
              className="font-bold text-[#13223B] underline hover:text-[#0D9488] transition-colors cursor-pointer"
            >
              Términos
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setTipoLegal('privacidad')}
              className="font-bold text-[#13223B] underline hover:text-[#0D9488] transition-colors cursor-pointer"
            >
              Privacidad
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setTipoLegal('cookies')}
              className="font-bold text-[#13223B] underline hover:text-[#0D9488] transition-colors cursor-pointer"
            >
              Cookies
            </button>
          </div>
        </div>
      </footer>

      <LegalModal tipo={tipoLegal} onClose={() => setTipoLegal(null)} />
    </div>
  );
};

export default function App() {
  return (
    <SigeaProvider>
      <AppContent />
    </SigeaProvider>
  );
}
