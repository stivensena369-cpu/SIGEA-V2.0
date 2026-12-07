import React, { useEffect, useRef, useState } from 'react';
import { Cookie, FileText, ShieldCheck, X } from 'lucide-react';

/** Identificador de cada documento legal dentro del modal. */
export type TipoDocumentoLegal = 'privacidad' | 'terminos' | 'cookies';

interface LegalModalProps {
  /** Documento legal activo. `null` significa que el modal permanece cerrado. */
  tipo: TipoDocumentoLegal | null;
  onClose: () => void;
}

const FECHA_ULTIMA_ACTUALIZACION = '7 de diciembre de 2026';

type IconoLegalComponent = React.ComponentType<{ className?: string }>;

const ICONTOS: Record<TipoDocumentoLegal, IconoLegalComponent> = {
  privacidad: ShieldCheck,
  terminos: FileText,
  cookies: Cookie,
};

const ETIQUETAS: Record<TipoDocumentoLegal, { titulo: string; subtitulo: string }> = {
  privacidad: {
    titulo: 'Política de Privacidad y Tratamiento de Datos',
    subtitulo: 'Ley 1581 de 2012 · Decreto 1377 de 2013',
  },
  terminos: {
    titulo: 'Términos y Condiciones de Uso',
    subtitulo: 'Acceso y uso responsable en ambientes de formación',
  },
  cookies: {
    titulo: 'Política de Cookies y Almacenamiento Local',
    subtitulo: 'Almacenamiento técnico y privacidad de datos',
  },
};

const PESTANAS: TipoDocumentoLegal[] = ['privacidad', 'terminos', 'cookies'];

export const LegalModal: React.FC<LegalModalProps> = ({ tipo, onClose }) => {
  const [pestana, setPestana] = useState<TipoDocumentoLegal>('privacidad');
  const estabaAbierto = useRef(false);
  const isOpen = tipo !== null;

  useEffect(() => {
    if (isOpen && !estabaAbierto.current && tipo) {
      setPestana(tipo);
    }
    estabaAbierto.current = isOpen;
  }, [isOpen, tipo]);

  useEffect(() => {
    if (!tipo) return;

    const handleKeyDown = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tipo, onClose]);

  if (!tipo) return null;

  const cerrar = () => onClose();
  const handleOverlayClick = (evento: React.MouseEvent<HTMLDivElement>) => {
    if (evento.target === evento.currentTarget) onClose();
  };
  const Icono = ICONTOS[pestana];

  const renderContenido = () => {
    if (pestana === 'privacidad') {
      return (
        <>
          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              1. Responsable y Alcance
            </h4>
            <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
              SIGEA es la plataforma institucional de gestión de ambientes de formación y activos
              tecnológicos del SENA. La información personal se trata bajo la Ley 1581 de 2012 y el
              Decreto 1377 de 2013, con el fin de garantizar el control académico, la trazabilidad de
              los préstamos de equipos y la seguridad en los ambientes de formación.
            </p>
          </section>

          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              2. Datos Personales Recolectados y Finalidad
            </h4>
            <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
              Se recolectan el número de documento, nombres, apellidos, correo electrónico
              institucional, ficha académica, programa de formación y los registros de préstamo,
              devolución y novedades de equipos. Estos datos se tratan exclusivamente para el control
              de inventario, la asignación automática de clases y la auditoría académica.
            </p>
          </section>

          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              3. Minimización de Datos (Qué NO recolectamos)
            </h4>
            <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
              SIGEA <strong className="font-bold text-[#13223B]">no</strong> rastrea la ubicación
              GPS en tiempo real, <strong className="font-bold text-[#13223B]">no</strong> captura
              datos biométricos ni realiza reconocimiento facial, <strong className="font-bold text-[#13223B]">no</strong>{' '}
              accede a la galería ni a archivos personales del dispositivo (la cámara se activa únicamente
              bajo demanda para leer códigos de barras o adjuntar evidencia fotográfica de fallas de
              hardware) y <strong className="font-bold text-[#13223B]">no</strong> comercializa ni cede
              datos a terceros.
            </p>
          </section>

          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              4. Infraestructura y Sub-procesadores Técnicos
            </h4>
            <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
              El procesamiento se realiza en una base de datos relacional PostgreSQL, con servidor API
              REST y alojamiento web/móvil bajo canales cifrados.
            </p>
          </section>

          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              5. Seguridad y Conservación (Arquitectura Append-Only)
            </h4>
            <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
              Las contraseñas se almacenan cifradas unidireccionalmente con el algoritmo{' '}
              <strong className="font-bold text-[#13223B]">bcrypt</strong>. El acceso está restringido
              mediante control de roles (<strong className="font-bold text-[#13223B]">RBAC</strong>:
              Aprendiz, Instructor, Administrador) y se conservan íntegros los registros históricos de
              trazabilidad para auditoría institucional.
            </p>
          </section>

          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              6. Derechos del Titular (ARCO) y Contacto
            </h4>
            <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
              Todo aprendiz, instructor o funcionario puede ejercer sus derechos de conocer,
              actualizar, rectificar y consultar su historial personal ante el Administrador del
              Centro de Formación.
            </p>
          </section>
        </>
      );
    }

    if (pestana === 'terminos') {
      return (
        <>
          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              1. Aceptación y Objeto
            </h4>
            <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
              El acceso y uso de SIGEA en los ambientes de formación implica la aceptación de las
              condiciones y responsabilidades descritas en este documento.
            </p>
          </section>

          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              2. Obligaciones por Rol
            </h4>
            <div className="mt-2 space-y-2 text-xs text-[#0F172A] leading-relaxed">
              <div>
                <strong className="font-bold text-[#13223B]">Aprendiz:</strong> escanear únicamente los
                activos físicos reales de su puesto de trabajo, verificar su estado inicial y final y
                reportar novedades verídicas, manteniendo la confidencialidad de sus credenciales.
              </div>
              <div>
                <strong className="font-bold text-[#13223B]">Instructor:</strong> supervisar el
                desarrollo de la clase activa, validar físicamente los equipos y registrar
                justificaciones veraces al autorizar cambios de puesto o cierres anticipados.
              </div>
              <div>
                <strong className="font-bold text-[#13223B]">Administrador:</strong> gestionar con
                diligencia el inventario, usuarios, programación académica y consultas de auditoría
                global.
              </div>
            </div>
          </section>

          <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
            <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
              3. Prohibiciones y Propiedad Intelectual
            </h4>
            <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
              Queda prohibida la suplantación de identidad, la manipulación de códigos de barras y los
              intentos de acceso no autorizado a los endpoints restringidos. Los derechos sobre el
              software e iconografía institucional pertenecen a SIGEA.
            </p>
          </section>
        </>
      );
    }

    // cookies
    return (
      <>
        <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4">
          <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
            1. Almacenamiento Técnico Estrictamente Necesario (Activo)
          </h4>
          <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
            SIGEA utiliza únicamente almacenamiento local del navegador (<strong className="font-bold text-[#13223B]">localStorage</strong>)
            ) y almacenamiento seguro en dispositivo móvil para conservar el token de sesión (
            <strong className="font-bold text-[#13223B]">JWT</strong>), las preferencias de interfaz y
            la constancia de aceptación legal. Sin este almacenamiento el sistema no puede autenticar
            al usuario.
          </p>
        </section>

        <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
          <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
            2. Cookies Analíticas y de Rendimiento
          </h4>
          <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
            No se utilizan herramientas de analítica comercial ni rastreo de comportamiento de
            terceros.
          </p>
        </section>

        <section className="bg-[#F1F5F9] border border-slate-200 rounded-xl p-4 mt-3">
          <h4 className="text-xs font-black text-[#13223B] uppercase tracking-wide">
            3. Cookies de Marketing y Publicidad
          </h4>
          <p className="mt-2 text-xs text-[#0F172A] leading-relaxed">
            No se utilizan cookies publicitarias, redes de anuncios ni píxeles de seguimiento (Meta,
            Google Ads, TikTok).
          </p>
        </section>
      </>
    );
  };

  const documentoActual = ETIQUETAS[pestana];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Encabezado */}
        <div className="bg-[#13223B] px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2 text-white">
            <Icono className="w-5 h-5 text-[#0D9488]" />
            <div>
              <h3 id="legal-modal-title" className="font-bold text-white text-sm">
                {documentoActual.titulo}
              </h3>
              <p className="text-[10px] text-slate-300 font-medium">{documentoActual.subtitulo}</p>
            </div>
          </div>
          <button
            onClick={cerrar}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="shrink-0 flex flex-wrap items-center gap-2 px-6 pt-4" role="tablist" aria-label="Documentos legales">
          {PESTANAS.map((id) => {
            const Icono = ICONTOS[id];
            const activo = pestana === id;

            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setPestana(id)}
                className={`flex-[1_1_12rem] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold transition-colors ${
                  activo ? 'bg-[#13223B] text-white' : 'bg-[#F1F5F9] text-[#0F172A] hover:bg-slate-200'
                }`}
              >
                <Icono className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-normal leading-tight text-center">{ETIQUETAS[id].titulo}</span>
              </button>
            );
          })}
        </div>

        {/* Cuerpo con desplazamiento interno */}
        <div className="overflow-y-auto px-6 py-5">
          <p className="text-[11px] font-bold text-[#0D9488] uppercase tracking-wide mb-3">
            {documentoActual.titulo}
          </p>
          {renderContenido()}

          <p className="mt-4 text-[11px] text-slate-500">
            Fecha de última actualización: <strong className="font-bold text-[#0F172A]">{FECHA_ULTIMA_ACTUALIZACION}</strong>
          </p>
        </div>

        {/* Pie del modal */}
        <div className="shrink-0 px-6 py-4 border-t border-slate-100 flex items-center justify-end bg-slate-50">
          <button
            type="button"
            onClick={cerrar}
            className="px-4 py-2 bg-[#13223B] hover:bg-[#0A1729] text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer active:scale-[0.99]"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

export default LegalModal;
