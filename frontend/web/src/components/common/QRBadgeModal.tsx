import React from 'react';
import { Activo, etiquetaEstadoActivo, etiquetaTipoActivo } from '../../types';
import { formatearFechaHora } from '../../utils/format';
import { QrCode, Printer, X, Tag, ShieldCheck } from 'lucide-react';

interface QRBadgeModalProps {
  activo: Activo | null;
  onClose: () => void;
}

export const QRBadgeModal: React.FC<QRBadgeModalProps> = ({ activo, onClose }) => {
  if (!activo) return null;

  const ambiente = activo.ambiente
    ? `${activo.ambiente.nombre} (${activo.ambiente.codigo})`
    : activo.id_ambiente_actual
      ? `Ambiente #${activo.id_ambiente_actual}`
      : 'Sin ambiente asignado';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2 text-brand-900">
            <Tag className="w-5 h-5" />
            <h3 className="font-bold text-slate-900">Ficha Técnica del Activo</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div id="printable-qr-badge" className="my-5 p-5 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 text-xs">
            <span className="font-black text-brand-900 tracking-wider">SIGEA • INVENTARIO</span>
            <span className="text-[10px] font-bold uppercase bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
              {etiquetaEstadoActivo(activo.estado_actual)}
            </span>
          </div>

          <div className="my-4 p-4 bg-white rounded-xl shadow-xs border border-slate-200 flex flex-col items-center">
            <div className="w-28 h-28 rounded-xl border-2 border-brand-900/20 bg-white flex items-center justify-center">
              <QrCode className="w-20 h-20 text-brand-900" strokeWidth={1.25} />
            </div>
            <span className="font-mono font-black text-sm text-brand-900 tracking-widest mt-3">
              {activo.codigo_barras}
            </span>
            <span className="text-[10px] text-slate-400 mt-1">Código registrado en SIGEA</span>
          </div>

          <div className="w-full text-left bg-white p-3 rounded-xl border border-slate-200 space-y-1.5 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 font-medium">Tipo:</span>
              <span className="font-bold text-slate-800">{etiquetaTipoActivo(activo.tipo)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 font-medium">Marca / Modelo:</span>
              <span className="font-semibold text-slate-800 text-right">
                {[activo.marca, activo.modelo].filter(Boolean).join(' · ') || 'Sin registrar'}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 font-medium">Serial:</span>
              <span className="font-mono text-slate-700 text-right">{activo.serial || 'N/D'}</span>
            </div>
            <div className="flex justify-between gap-3 border-t border-slate-100 pt-1.5">
              <span className="text-slate-500 font-medium">Ambiente:</span>
              <span className="font-semibold text-brand-900 text-right">{ambiente}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500 font-medium">Registro:</span>
              <span className="text-slate-600">{formatearFechaHora(activo.fecha_registro)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 gap-3">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Datos consultados en PostgreSQL
          </span>
          <div className="flex space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg transition-colors font-medium"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center space-x-1.5 px-3 py-1.5 text-xs bg-brand-900 hover:bg-brand-800 text-white rounded-lg transition-colors font-semibold shadow-xs"
            >
              <Printer className="w-3.5 h-3.5 text-brand-400" />
              <span>Imprimir Ficha</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
