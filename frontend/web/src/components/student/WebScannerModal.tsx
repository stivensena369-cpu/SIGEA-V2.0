import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, CheckCircle2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface WebScannerModalProps {
  isOpen: boolean;
  etiqueta: string;
  onClose: () => void;
  onScanned: (codigo: string) => void;
}

const CAMERA_ERROR =
  'No se pudo acceder a la cámara. Permite el acceso en tu navegador o digita el código manualmente.';
const BLOQUEO_MS = 2000;
const FORMATOS_CODIGO = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.CODE_93,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.PDF_417,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
  Html5QrcodeSupportedFormats.AZTEC,
];

export function WebScannerModal({
  isOpen,
  etiqueta,
  onClose,
  onScanned,
}: WebScannerModalProps) {
  const [bloqueado, setBloqueado] = useState(false);
  const [errorCamara, setErrorCamara] = useState('');
  const bloqueadoRef = useRef(false);
  const temporizadorRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  const onScannedRef = useRef(onScanned);

  onCloseRef.current = onClose;
  onScannedRef.current = onScanned;

  useEffect(() => {
    if (!isOpen) {
      bloqueadoRef.current = false;
      setBloqueado(false);
      setErrorCamara('');
      return;
    }

    let cerrado = false;
    const scanner = new Html5Qrcode('web-scanner-reader', {
      verbose: false,
      formatsToSupport: FORMATOS_CODIGO,
    });

    setErrorCamara('');
    bloqueadoRef.current = false;
    setBloqueado(false);

    const detenerScanner = async () => {
      try {
        if (scanner.isScanning) await scanner.stop();
      } catch (error) {
        console.error('No se pudo detener el escáner de cámara.', error);
      }

      try {
        scanner.clear();
      } catch (error) {
        console.error('No se pudo limpiar el escáner de cámara.', error);
      }
    };

    const inicioScanner = scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 300, height: 180 } },
        (codigoLeido) => {
          const codigo = codigoLeido.trim();
          if (cerrado || bloqueadoRef.current || !codigo) return;

          bloqueadoRef.current = true;
          setBloqueado(true);
          if (temporizadorRef.current !== null) {
            window.clearTimeout(temporizadorRef.current);
          }
          temporizadorRef.current = window.setTimeout(() => {
            bloqueadoRef.current = false;
            setBloqueado(false);
          }, BLOQUEO_MS);

          onScannedRef.current(codigo);
          onCloseRef.current();
        },
        () => undefined,
      )
      .catch(() => {
        if (!cerrado) setErrorCamara(CAMERA_ERROR);
      });

    return () => {
      cerrado = true;
      if (temporizadorRef.current !== null) {
        window.clearTimeout(temporizadorRef.current);
        temporizadorRef.current = null;
      }
      void inicioScanner.then(detenerScanner);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black text-white"
      role="dialog"
      aria-modal="true"
      aria-label={`Escaneando: ${etiqueta}`}
    >
      <style>{`
        #web-scanner-reader,
        #web-scanner-reader video {
          width: 100% !important;
          height: 100% !important;
          object-fit: cover;
        }
        #web-scanner-reader video {
          border: 0 !important;
        }
      `}</style>

      <div id="web-scanner-reader" className="absolute inset-0" />
      <div className="absolute inset-0 bg-slate-950/45 pointer-events-none" />

      <header className="absolute inset-x-0 top-0 flex items-center justify-between gap-4 bg-slate-950/85 px-5 py-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            Escaneando: {etiqueta}
          </p>
          <p className="mt-1 text-sm font-bold">Apunta al código de barras</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar escáner"
          className="rounded-full bg-white/15 p-2.5 hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-6 pointer-events-none">
        <div className="relative aspect-[1.65] w-[min(82vw,360px)] rounded-2xl border-2 border-white/90 bg-white/5">
          <span className="absolute -left-0.5 -top-0.5 h-7 w-7 rounded-tl-2xl border-l-4 border-t-4 border-emerald-400" />
          <span className="absolute -right-0.5 -top-0.5 h-7 w-7 rounded-tr-2xl border-r-4 border-t-4 border-emerald-400" />
          <span className="absolute -bottom-0.5 -left-0.5 h-7 w-7 rounded-bl-2xl border-b-4 border-l-4 border-emerald-400" />
          <span className="absolute -bottom-0.5 -right-0.5 h-7 w-7 rounded-br-2xl border-b-4 border-r-4 border-emerald-400" />
        </div>
        {errorCamara ? (
          <div className="max-w-sm rounded-xl bg-red-800/95 px-4 py-3 text-center text-sm font-semibold">
            {CAMERA_ERROR}
          </div>
        ) : bloqueado ? (
          <div className="flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold">
            <CheckCircle2 className="h-4 w-4" />
            Código detectado · espera 2 segundos
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-full bg-slate-950/75 px-4 py-2 text-sm font-semibold">
            <Camera className="h-4 w-4 text-emerald-300" />
            Ubica el código dentro del recuadro
          </div>
        )}
      </div>

      {errorCamara && (
        <button
          type="button"
          onClick={onClose}
          className="absolute inset-x-6 bottom-8 rounded-xl bg-white px-4 py-3 text-sm font-bold text-slate-900"
        >
          Cerrar y digitar el código manualmente
        </button>
      )}

      {!errorCamara && (
        <p className="absolute inset-x-4 bottom-6 text-center text-xs text-white/80">
          La lectura se bloquea 2 s para evitar códigos repetidos.
        </p>
      )}
    </div>
  );
}
