import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { apiFetch } from '../../services/api';
import type { ApiEnvelope } from '../../types';
import { getErrorMessage } from '../../utils/format';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Loader2,
  Play,
  UploadCloud,
} from 'lucide-react';

type TipoImportacion = 'activos' | 'aprendices' | 'programacion';

interface DetalleImportacion {
  fila: number;
  ok: boolean;
  identificador?: string;
  mensaje?: string;
}

interface ResultadoImportacion {
  procesados: number;
  omitidos: number;
  detalles: DetalleImportacion[];
}

type FilaPlantilla = Record<string, string>;

const COLOR_FONDO: string = '#F1F5F9';
const COLOR_PRIMARIO: string = '#13223B';
const COLOR_TEAL: string = '#0D9488';

const EJEMPLO_ACTIVOS: FilaPlantilla[] = [
  {
    Placa: 'SGEA-0001',
    'Desc.': 'Monitor Dell Optiplex 7010',
    Atributos: 'SN-OPTIX-0001',
    Tipo: 'monitor',
    Ambiente: 'A01-IZQUIERDO',
  },
  {
    Placa: 'SGEA-0002',
    'Desc.': 'Torre Lenovo ThinkCentre M90',
    Atributos: 'SN-TC-0002',
    Tipo: 'torre',
    Ambiente: 'A02-DERECHO',
  },
];

const EJEMPLO_APRENDICES: FilaPlantilla[] = [
  {
    Ficha: 'F001',
    Documento: '10234567',
    Nombres: 'Sofía',
    Apellidos: 'Ramírez',
    Email: 'sofia.ramirez@sigea.edu.co',
    Estado: 'EN FORMACION',
  },
  {
    Ficha: 'F002',
    Documento: '10234568',
    Nombres: 'Camila',
    Apellidos: 'Torres',
    Email: 'camila.torres@sigea.edu.co',
    Estado: 'EN FORMACION',
  },
];

const EJEMPLO_PROGRAMACION: FilaPlantilla[] = [
  {
    ficha: 'F001',
    documento_instructor: '10234560',
    ambiente: 'A01-IZQUIERDO',
    fecha: '2026-12-07',
    hora_inicio: '08:00',
    hora_fin: '10:00',
  },
];

function valorCelda(fila: FilaPlantilla | undefined, claves: string[]): string {
  if (!fila) return '';

  for (const clave of claves) {
    const valor = fila[clave];
    if (valor === undefined || valor === null) continue;

    const texto = String(valor).trim();
    if (texto !== '') return texto;
  }

  return '';
}

function normalizarTexto(valor?: string | null): string {
  return (valor ?? '').trim();
}

function normalizarTipo(valor?: string | null): string {
  const tipo = (valor ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return tipo;
}

function tipoDesdeDescripcion(descripcion?: string | null): string {
  const valor = normalizarTipo(descripcion);
  if (valor.includes('teclado')) return 'teclado';
  if (valor.includes('mouse') || valor.includes('raton')) return 'mouse';
  if (valor.includes('torre') || valor.includes('cpu')) return 'torre';
  if (valor.includes('monitor')) return 'monitor';
  return '';
}

// Separa la marca y el modelo a partir de la descripcion del activo (ej. "Monitor Dell Optiplex 7010").
function descomponerDescripcion(descripcion?: string | null): { marca?: string; modelo?: string } {
  const tokens = normalizarTipo(descripcion)
    .split(/\s+/)
    .filter((token) => token.length > 0);
  const tipos = ['monitor', 'teclado', 'mouse', 'raton', 'torre', 'cpu', 'computador'];
  let indice = 0;

  while (indice < tokens.length && tipos.includes(tokens[indice])) {
    indice += 1;
  }

  const restantes = tokens.slice(indice).filter((token) => !tipos.includes(token));
  if (restantes.length === 0) {
    return { marca: tokens[0] || undefined, modelo: undefined };
  }

  const marca = restantes[0];
  const modelo = restantes.slice(1).join(' ');

  return { marca, modelo: modelo || undefined };
}

async function leerFilasArchivo(file: File): Promise<FilaPlantilla[]> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const esTexto = extension === 'csv' || extension === 'txt';

  const workbook = esTexto
    ? XLSX.read(await file.text(), { type: 'string' })
    : XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const hoja = workbook.Sheets[workbook.SheetNames[0]];
  const matriz = (XLSX.utils.sheet_to_json(hoja, { header: 1, defval: '', raw: false }) ?? []) as any[][];

  if (!matriz || matriz.length === 0) return [];

  const headers = (matriz[0] ?? []).map((celda) => String(celda ?? '').trim());
  const filas: FilaPlantilla[] = [];

  for (let indice = 1; indice < matriz.length; indice += 1) {
    const celdas = matriz[indice] ?? [];
    const fila: FilaPlantilla = {};

    headers.forEach((header, posicion) => {
      const valor = String(celdas[posicion] ?? '').trim();
      if (header !== '') {
        fila[header] = valor;
      }
    });

    const tieneDatos = Object.values(fila).some((valor) => valor !== '');
    if (tieneDatos) {
      filas.push(fila);
    }
  }

  return filas;
}

function aRegistroActivo(fila: FilaPlantilla) {
  const placa = valorCelda(fila, ['Placa', 'placa', 'codigo_barras', 'codigo', 'Código']);
  const tipo = normalizarTipo(
    valorCelda(fila, ['Tipo', 'tipo', 'componente', 'Componente']) ||
      tipoDesdeDescripcion(valorCelda(fila, ['Desc.', 'desc', 'descripcion'])),
  );
  const descripcionMarcaModelo = descomponerDescripcion(valorCelda(fila, ['Desc.', 'desc', 'descripcion']));
  const marca = normalizarTexto(valorCelda(fila, ['Marca', 'marca', 'fabricante', 'Fabricante'])) || descripcionMarcaModelo.marca || undefined;
  const modelo = normalizarTexto(valorCelda(fila, ['Modelo', 'modelo'])) || descripcionMarcaModelo.modelo || undefined;
  const serial = valorCelda(fila, ['Serial', 'serial', 'Atributos', 'atributos', 'SN', 'sn']) || null;

  return {
    codigo_barras: placa,
    tipo,
    marca: marca || null,
    modelo: modelo || null,
    serial,
    ambiente: valorCelda(fila, ['Ambiente', 'ambiente', 'codigo_ambiente', 'Codigo Ambiente', 'Código Ambiente']),
  };
}

function aRegistroAprendiz(fila: FilaPlantilla) {
  const documento = valorCelda(fila, ['Documento', 'documento', 'documento_aprendiz', 'Documento Aprendiz', 'Cedula', 'cedula']);
  const email = valorCelda(fila, ['Email', 'email', 'correo', 'Correo']).toLowerCase() || `${documento}@sigea.edu.co`;

  return {
    ficha: valorCelda(fila, ['Ficha', 'ficha', 'codigo_ficha', 'Codigo Ficha']),
    documento,
    nombres: normalizarTexto(valorCelda(fila, ['Nombres', 'nombres', 'nombre', 'Nombre'])),
    apellidos: normalizarTexto(valorCelda(fila, ['Apellidos', 'apellidos', 'apellido', 'Apellido'])),
    email,
    estado: valorCelda(fila, ['Estado', 'estado', 'estado_actual', 'situacion', 'Situacion']),
  };
}

function aRegistroProgramacion(fila: FilaPlantilla) {
  return {
    ficha: valorCelda(fila, ['ficha', 'Ficha', 'codigo_ficha', 'Codigo Ficha']),
    documento_instructor: valorCelda(
      fila,
      ['documento_instructor', 'instructor_documento', 'instructor', 'documentoInstructor', 'Documento Instructor', 'Instructor'],
    ),
    ambiente: valorCelda(fila, ['ambiente', 'Ambiente', 'codigo_ambiente', 'Codigo Ambiente', 'Código Ambiente']),
    fecha: valorCelda(fila, ['fecha', 'Fecha', 'fecha_clase']),
    hora_inicio: valorCelda(fila, ['hora_inicio', 'horaInicio', 'Hora Inicio']),
    hora_fin: valorCelda(fila, ['hora_fin', 'horaFin', 'Hora Fin']),
  };
}

function esFilaEnFormacion(fila: FilaPlantilla): boolean {
  const estado = valorCelda(fila, ['Estado', 'estado', 'estado_actual', 'situacion', 'Situacion']);
  return !estado || estado.toUpperCase() === 'EN FORMACION';
}

export const ImportacionMasivaView: React.FC = () => {
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [tipo, setTipo] = useState<TipoImportacion>('activos');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [filas, setFilas] = useState<FilaPlantilla[]>([]);
  const [cargandoArchivo, setCargandoArchivo] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);
  const [errorBackend, setErrorBackend] = useState<string | null>(null);

  const manejarArchivo = async (file: File) => {
    setArchivo(file);
    setErrorBackend(null);
    setResultado(null);
    setCargandoArchivo(true);

    try {
      const filasLeidas = await leerFilasArchivo(file);
      setFilas(filasLeidas);
    } catch {
      setFilas([]);
      setErrorBackend('No se pudo leer el archivo. Verifica que sea un .xlsx, .xls o .csv valido.');
    } finally {
      setCargandoArchivo(false);
    }
  };

  const cargarPlantilla = (ejemplo: FilaPlantilla[]) => {
    setArchivo(null);
    setFilas(ejemplo);
    setResultado(null);
    setErrorBackend(null);
  };

  /** Genera y descarga una plantilla .xlsx real con los encabezados que espera el parser. */
  const descargarPlantilla = (
    tipo: TipoImportacion,
    nombreArchivo: string,
  ) => {
    const filasPlantilla: (string | number)[][] =
      tipo === 'activos'
        ? [
            ['Placa', 'Desc.', 'Atributos', 'Tipo', 'Ambiente'],
            ['SGEA-0001', 'Monitor Dell Optiplex 7010', 'SN-OPTIX-0001', 'monitor', 'A01-IZQUIERDO'],
          ]
        : tipo === 'aprendices'
          ? [
              ['Ficha', 'Documento', 'Nombres', 'Apellidos', 'Email', 'Estado'],
              ['F001', '10234567', 'Sofía', 'Ramírez', 'sofia.ramirez@sigea.edu.co', 'EN FORMACION'],
            ]
          : [
              ['ficha', 'documento_instructor', 'ambiente', 'fecha', 'hora_inicio', 'hora_fin'],
              ['F001', '10234560', 'A01-IZQUIERDO', '2026-12-07', '08:00', '10:00'],
            ];

    const hoja = XLSX.utils.aoa_to_sheet(filasPlantilla);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Plantilla');
    XLSX.writeFile(libro, nombreArchivo);
  };

  const importar = async (tipoActual: TipoImportacion, registros: Record<string, any>[]) => {
    setProcesando(true);
    setErrorBackend(null);

    try {
      const respuesta: ApiEnvelope<{ procesados: number; omitidos: number; detalles: DetalleImportacion[] }> =
        await apiFetch('/importacion/masiva', {
          method: 'POST',
          body: JSON.stringify({ tipo: tipoActual, registros }),
        });

      setResultado(respuesta.data);
    } catch (error) {
      setResultado(null);
      setErrorBackend(getErrorMessage(error));
    } finally {
      setProcesando(false);
    }
  };

  const importarActivos = async () => {
    const registros = filas.map((fila) => aRegistroActivo(fila));
    await importar('activos', registros);
  };

  const importarAprendices = async () => {
    const filasEnFormacion = filas.filter((fila) => esFilaEnFormacion(fila));
    const registros = filasEnFormacion.map((fila) => aRegistroAprendiz(fila));
    await importar('aprendices', registros);
  };

  const generarClases = async () => {
    await importar('programacion', filas.map((fila) => aRegistroProgramacion(fila)));
  };

  const columnas = useMemo(() => {
    const columnasUnicas: string[] = [];
    filas.forEach((fila) => {
      Object.keys(fila).forEach((columna) => {
        if (!columnasUnicas.includes(columna)) {
          columnasUnicas.push(columna);
        }
      });
    });
    return columnasUnicas;
  }, [filas]);

  const renderizarTabla = (datos: FilaPlantilla[]) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
            <th className="py-2.5 px-3">Fila</th>
            {columnas.map((columna) => (
              <th key={columna} className="py-2.5 px-3">
                {columna}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {datos.map((fila, indice) => (
            <tr key={`${fila[fila ? Object.keys(fila)[0] : ''] ?? indice}`} className="hover:bg-slate-50">
              <td className="py-2.5 px-3 text-slate-400">{indice + 2}</td>
              {columnas.map((columna) => (
                <td key={columna} className="py-2.5 px-3 text-slate-700">
                  {fila[columna] || '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#13223B] flex items-center justify-center">
            <UploadCloud className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Importación Masiva</h3>
            <p className="text-xs text-slate-500 mt-1">
              Carga de inventarios, fichas y programación desde archivos Excel (xlsx, xls, csv) convertidos a JSON.
            </p>
          </div>
        </div>
      </div>

      {/* Pasoper */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {([1, 2, 3] as const).map((numero) => (
          <button
            key={numero}
            type="button"
            onClick={() => setPaso(numero)}
            className={`text-left rounded-2xl border p-4 transition-colors ${
              paso === numero
                ? 'bg-[#13223B] border-[#13223B]'
                : 'bg-white border-slate-200 hover:border-teal-400'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black ${
                  paso === numero ? 'bg-[#0D9488] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {numero}
              </span>
              <span className={`text-xs font-bold ${paso === numero ? 'text-white' : 'text-slate-700'}`}>
                {numero === 1 && 'Inventario de Activos'}
                {numero === 2 && 'Fichas y Aprendices'}
                {numero === 3 && 'Programación'}
              </span>
            </div>
            <p className={`text-[11px] mt-2 ${paso === numero ? 'text-white/70' : 'text-slate-400'}`}>
              {numero === 1 && 'inventario.xlsx · Activos'}
              {numero === 2 && 'aprendices.xlsx · Sofía Plus'}
              {numero === 3 && 'programacion.xlsx · Clases'}
            </p>
          </button>
        ))}
      </div>

      {/* Contenido por paso */}
      {paso === 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Paso 1 — Inventario de Activos (inventario.xlsx)</h4>
            <p className="text-xs text-slate-500 mt-1">
              Sube el archivo con los equipos. Se extraen la <strong>Placa</strong>, la <strong>Desc.</strong> y los{' '}
              <strong>Atributos</strong> para registrar marca, modelo y serial.
            </p>
          </div>

          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(evento) => {
              const archivoSeleccionado = evento.target.files?.[0];
              if (archivoSeleccionado) {
                void manejarArchivo(archivoSeleccionado);
              }
              evento.target.value = '';
            }}
            className="block w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#13223B] file:text-white file:text-xs file:font-bold hover:file:bg-[#274E5D]"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => cargarPlantilla(EJEMPLO_ACTIVOS)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#13223B] bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" /> Cargar plantilla de ejemplo
            </button>
            <button
              type="button"
              onClick={() => descargarPlantilla('activos', 'plantilla_inventario_sigea.xlsx')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#13223B] bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" /> Descargar plantilla (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => void importarActivos()}
              disabled={procesando || filas.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0D9488] hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {procesando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Importar Activos
            </button>
          </div>

          {errorBackend && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <p className="text-xs text-red-700">{errorBackend}</p>
            </div>
          )}

          {filas.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Vista previa · {filas.length} {filas.length === 1 ? 'activo' : 'activos'}
              </p>
              {renderizarTabla(filas)}
            </div>
          )}

          {resultado && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4" /> Proceso finalizado
              </div>
              <p className="text-xs text-emerald-800">
                Procesados: <strong>{resultado.procesados}</strong> · Omitidos:{' '}
                <strong>{resultado.omitidos}</strong>
              </p>
              {resultado.detalles?.length ? (
                <ul className="text-[11px] text-emerald-700 space-y-1">
                  {resultado.detalles.map((detalle) => (
                    <li key={`${detalle.fila}-${detalle.identificador ?? 'fila'}`}>
                      Fila {detalle.fila}: {detalle.ok ? 'Correcto' : detalle.mensaje || 'Error'}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        </div>
      )}

      {paso === 2 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Paso 2 — Fichas y Aprendices Sofía Plus (aprendices.xlsx)</h4>
            <p className="text-xs text-slate-500 mt-1">
              Sube el archivo con fichas y aprendices. Solo se importan las filas con estado{' '}
              <strong>&quot;EN FORMACION&quot;</strong>.
            </p>
          </div>

          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(evento) => {
              const archivoSeleccionado = evento.target.files?.[0];
              if (archivoSeleccionado) {
                void manejarArchivo(archivoSeleccionado);
              }
              evento.target.value = '';
            }}
            className="block w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#13223B] file:text-white file:text-xs file:font-bold hover:file:bg-[#274E5D]"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => cargarPlantilla(EJEMPLO_APRENDICES)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#13223B] bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" /> Cargar plantilla de ejemplo
            </button>
            <button
              type="button"
              onClick={() => descargarPlantilla('aprendices', 'plantilla_aprendices_sigea.xlsx')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#13223B] bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" /> Descargar plantilla (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => void importarAprendices()}
              disabled={procesando || filas.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0D9488] hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {procesando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Importar Aprendices
            </button>
          </div>

          {errorBackend && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <p className="text-xs text-red-700">{errorBackend}</p>
            </div>
          )}

          {filas.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Vista previa · {filas.length} {filas.length === 1 ? 'fila' : 'filas'} cargadas
                {filas.some((fila) => !esFilaEnFormacion(fila)) ? ' · solo se importan las en formación' : ''}
              </p>
              {renderizarTabla(filas)}
            </div>
          )}

          {resultado && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4" /> Proceso finalizado
              </div>
              <p className="text-xs text-emerald-800">
                Procesados: <strong>{resultado.procesados}</strong> · Omitidos:{' '}
                <strong>{resultado.omitidos}</strong>
              </p>
              {resultado.detalles?.length ? (
                <ul className="text-[11px] text-emerald-700 space-y-1">
                  {resultado.detalles.map((detalle) => (
                    <li key={`${detalle.fila}-${detalle.identificador ?? 'fila'}`}>
                      Fila {detalle.fila}: {detalle.ok ? 'Correcto' : detalle.mensaje || 'Error'}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        </div>
      )}

      {paso === 3 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Paso 3 — Programación Trimestral (programacion.xlsx)</h4>
            <p className="text-xs text-slate-500 mt-1">
              Sube el archivo con las columnas <strong>ficha</strong>, <strong>documento_instructor</strong>,{' '}
              <strong>ambiente</strong>, <strong>fecha</strong>, <strong>hora_inicio</strong> y{' '}
              <strong>hora_fin</strong>.
            </p>
          </div>

          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(evento) => {
              const archivoSeleccionado = evento.target.files?.[0];
              if (archivoSeleccionado) {
                void manejarArchivo(archivoSeleccionado);
              }
              evento.target.value = '';
            }}
            className="block w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#13223B] file:text-white file:text-xs file:font-bold hover:file:bg-[#274E5D]"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => cargarPlantilla(EJEMPLO_PROGRAMACION)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#13223B] bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" /> Cargar plantilla de ejemplo
            </button>
            <button
              type="button"
              onClick={() => descargarPlantilla('programacion', 'plantilla_programacion_sigea.xlsx')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#13223B] bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              <Download className="w-4 h-4" /> Descargar plantilla (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => void generarClases()}
              disabled={procesando || filas.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0D9488] hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {procesando ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardList className="w-4 h-4" />}
              Generar Clases del Trimestre
            </button>
          </div>

          {errorBackend && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <p className="text-xs text-red-700">{errorBackend}</p>
            </div>
          )}

          {filas.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">Vista previa · {filas.length} {filas.length === 1 ? 'clase' : 'clases'}</p>
              {renderizarTabla(filas)}
            </div>
          )}

          {resultado && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4" /> Proceso finalizado
              </div>
              <p className="text-xs text-emerald-800">
                Procesadas: <strong>{resultado.procesados}</strong> · Omitidas: <strong>{resultado.omitidos}</strong>
              </p>
              {resultado.detalles?.length ? (
                <ul className="text-[11px] text-emerald-700 space-y-1">
                  {resultado.detalles.map((detalle) => (
                    <li key={`${detalle.fila}-${detalle.identificador ?? 'fila'}`}>
                      Fila {detalle.fila}: {detalle.ok ? 'Correcto' : detalle.mensaje || 'Error'}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* Navegación entre pasos */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setPaso((actual) => (actual > 1 ? ((actual - 1) as 1 | 2 | 3) : actual))}
          disabled={paso === 1}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-4 h-4" /> Anterior
        </button>

        <div className="flex items-center gap-2">
          {([1, 2, 3] as const).map((numero) => (
            <button
              key={numero}
              type="button"
              onClick={() => setPaso(numero)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors ${
                paso === numero ? 'bg-[#13223B] text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              }`}
            >
              {numero}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPaso(((paso % 3) + 1) as 1 | 2 | 3)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
        >
          Siguiente <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default ImportacionMasivaView;
