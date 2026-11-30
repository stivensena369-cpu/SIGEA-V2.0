import React, { useEffect, useMemo, useState } from 'react';
import {
  Activo,
  TipoComponente,
  esActivoDisponible,
  etiquetaTipoActivo,
  normalizarTipoComponente,
} from '../../types';
import {
  QrCode,
  X,
  CheckCircle2,
  AlertCircle,
  Search,
  Layers,
  ArrowRight,
  Keyboard,
  Mouse,
  Monitor,
  Cpu,
} from 'lucide-react';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: TipoComponente;
  activos: Activo[];
  codigosUsados?: string[];
  onScanned: (codigo: string) => void;
}

function IconoTipo({ tipo }: { tipo: TipoComponente }) {
  if (tipo === 'teclado') return <Keyboard className="w-4 h-4" />;
  if (tipo === 'mouse') return <Mouse className="w-4 h-4" />;
  if (tipo === 'torre') return <Cpu className="w-4 h-4" />;
  return <Monitor className="w-4 h-4" />;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  isOpen,
  onClose,
  targetType,
  activos,
  codigosUsados = [],
  onScanned,
}) => {
  const [activeTab, setActiveTab] = useState<'inventario' | 'manual'>('inventario');
  const [manualCode, setManualCode] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab('inventario');
      setManualCode('');
      setSearchTerm('');
      setFeedback(null);
    }
  }, [isOpen, targetType]);

  const relevantes = useMemo(() => {
    const normalizados = activos.filter(
      (activo) =>
        normalizarTipoComponente(activo.tipo) === targetType &&
        esActivoDisponible(activo) &&
        !codigosUsados.includes(activo.codigo_barras),
    );

    const termino = searchTerm.trim().toLowerCase();
    if (!termino) return normalizados;

    return normalizados.filter((activo) =>
      [activo.codigo_barras, activo.marca, activo.modelo, activo.serial]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(termino)),
    );
  }, [activos, targetType, codigosUsados, searchTerm]);

  if (!isOpen) return null;

  const validarYEnviar = (codigo: string) => {
    const limpio = codigo.trim();

    if (!limpio) {
      setFeedback({ type: 'error', message: 'Ingresa o selecciona un código de barras.' });
      return;
    }

    if (codigosUsados.includes(limpio)) {
      setFeedback({
        type: 'error',
        message: 'Ese código ya fue vinculado a otro componente de este puesto.',
      });
      return;
    }

    onScanned(limpio);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    validarYEnviar(manualCode);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-brand-900/10 text-brand-900 flex items-center justify-center">
              <IconoTipo tipo={targetType} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Vincular {etiquetaTipoActivo(targetType)}
              </h3>
              <p className="text-xs text-slate-500">
                Selecciona un activo disponible del inventario o digita su código de barras.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl mt-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('inventario')}
            className={`flex-1 py-2 rounded-lg flex items-center justify-center space-x-1.5 transition-all ${
              activeTab === 'inventario'
                ? 'bg-white text-brand-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-brand-400" />
            <span>Inventario disponible ({relevantes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-2 rounded-lg flex items-center justify-center space-x-1.5 transition-all ${
              activeTab === 'manual'
                ? 'bg-white text-brand-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 text-brand-400" />
            <span>Digitar código</span>
          </button>
        </div>

        {feedback && (
          <div
            className={`mt-3 p-3 rounded-xl text-xs flex items-center gap-2 ${
              feedback.type === 'error'
                ? 'bg-red-50 border border-red-200 text-red-700'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto mt-4 pr-1">
          {activeTab === 'inventario' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por código, marca o serial..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-700"
                />
              </div>

              {relevantes.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                  <QrCode className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600">No hay activos disponibles de este tipo.</p>
                  <p className="mt-1">Puedes digitar el código de barras manualmente.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {relevantes.map((activo) => (
                    <button
                      key={activo.id_activo}
                      type="button"
                      onClick={() => {
                        setFeedback(null);
                        onScanned(activo.codigo_barras);
                      }}
                      className="text-left p-3 rounded-xl border border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/40 transition-all group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-brand-900 group-hover:text-emerald-800">
                          {activo.codigo_barras}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-600" />
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">
                        {activo.marca || 'Sin marca'} {activo.modelo ? `· ${activo.modelo}` : ''}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        Serial: {activo.serial || 'N/D'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
                <p className="font-bold text-slate-800 mb-1">Código de barras del activo</p>
                <p>El backend verificará que exista, esté vigente, disponible y sea del tipo correcto.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Código de barras
                </label>
                <input
                  autoFocus
                  type="text"
                  value={manualCode}
                  onChange={(e) => {
                    setManualCode(e.target.value);
                    setFeedback(null);
                  }}
                  placeholder="Ej. 93031023538"
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm focus:outline-none focus:ring-2 focus:ring-brand-700"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-brand-900 hover:bg-brand-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2"
              >
                <QrCode className="w-4 h-4 text-emerald-400" />
                Vincular código
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
