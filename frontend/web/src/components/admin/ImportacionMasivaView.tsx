import React, { useState } from 'react';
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
  Info,
  Loader2,
  Play,
  UploadCloud,
} from 'lucide-react';

type TipoImportacion = 'activos' | 'aprendices' | 'programacion';
type TipoPlantilla = 'activos' | 'programacion';
type ClavePaso = TipoImportacion;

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

interface MetaSofia {
  fichaCodigo: string;
  programaNombre: string;
  totalLeidas: number;
  activos: number;
  filtrados: number;
}

interface EstadoPaso {
  archivo: File | null;
  filas: FilaPlantilla[];
  cargandoArchivo: boolean;
  procesando: boolean;
  resultado: ResultadoImportacion | null;
  error: string | null;
  metaSofia: MetaSofia | null;
}

type FilaPlantilla = Record<string, string>;

const ENCABEZADOS: Record<TipoPlantilla, string[]> = {
  activos: [
    'R',
    'Centro',
    'Modelo',
    'Consec.',
    'Desc.',
    'Descripción Actual',
    'Tipo',
    'Mod.',
    'Placa',
    'Atributos',
    'Fecha Adquisición',
    'Valor Ingreso',
  ],
  programacion: [
    'trimestre',
    'ficha',
    'documento_instructor',
    'nombre_instructor',
    'ambiente',
    'jornada',
    'fecha',
    'hora_inicio',
    'hora_fin',
    'competencia',
  ],
};

function fechaLocalActual(): string {
  const fecha = new Date();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

const FILAS_EJEMPLO: Record<TipoPlantilla, (string | number)[][]> = {
  activos: [
    [
      '1 (ejemplo)',
      'Centro de Gestión de Mercados, Logística y TI (ejemplo)',
      'Z4 G4T Workstation (ejemplo)',
      '1 (ejemplo)',
      'CPU (ejemplo)',
      'Estación de trabajo para diseño (ejemplo)',
      'Cómputo (ejemplo)',
      '1 (ejemplo)',
      '93031099901 (ejemplo)',
      'MARCA:HP;SERIAL:MXL9499901;MODELO:Z4 G4T Workstation;OBSERVACIONES:Equipo de muestra para guía (ejemplo)',
      '2024-01-15 (ejemplo)',
      '12500000 (ejemplo)',
    ],
  ],
  programacion: [
    [
      'IV-2026 (ejemplo)',
      '3171690',
      '1000000002',
      'Carlos Ramírez Pérez (ejemplo)',
      '412',
      'Tarde',
      fechaLocalActual(),
      '00:00',
      '23:59',
      'Producción de contenidos multimedia interactivos (ejemplo)',
    ],
  ],
};

const NOMBRES_DESCARGA: Record<TipoPlantilla, { vacia: string; ejemplo: string }> = {
  activos: {
    vacia: 'plantilla_activos_vacia.xlsx',
    ejemplo: 'ejemplo_activos.xlsx',
  },
  programacion: {
    vacia: 'plantilla_programacion_vacia.xlsx',
    ejemplo: 'ejemplo_programacion.xlsx',
  },
};

const PASOS: Array<{
  numero: 1 | 2 | 3;
  clave: ClavePaso;
  titulo: string;
  subtitulo: string;
}> = [
  {
    numero: 1,
    clave: 'activos',
    titulo: 'Inventario de Activos',
    subtitulo: 'inventario.xlsx · Activos',
  },
  {
    numero: 2,
    clave: 'aprendices',
    titulo: 'Fichas y Aprendices',
    subtitulo: 'reporte oficial · Sofía Plus',
  },
  {
    numero: 3,
    clave: 'programacion',
    titulo: 'Programación Universal',
    subtitulo: 'programacion.xlsx · Clases',
  },
];

function crearEstadoPaso(): EstadoPaso {
  return {
    archivo: null,
    filas: [],
    cargandoArchivo: false,
    procesando: false,
    resultado: null,
    error: null,
    metaSofia: null,
  };
}

function valorCelda(fila: FilaPlantilla | undefined, claves: string[]): string {
  if (!fila) return '';

  for (const clave of claves) {
    const valor = fila[clave];
    if (valor === undefined || valor === null) continue;

    const texto = limpiarSufijoEjemplo(String(valor));
    if (texto !== '') return texto;
  }

  return '';
}

function normalizarTexto(valor?: string | null): string {
  return limpiarSufijoEjemplo(valor ?? '');
}

function limpiarSufijoEjemplo(valor: string): string {
  return valor
    .replace(/\s*\((?:ejemplo|dato de ejemplo)\)\s*$/i, '')
    .trim();
}

function normalizarComparacion(valor?: string | null): string {
  return (valor ?? '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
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
  const valor = normalizarComparacion(descripcion);
  if (valor.includes('CPU INTEGRADA CON MONITOR')) return 'all_in_one';
  if (/\bCPU\b/.test(valor) || valor.includes('TORRE')) return 'torre';
  if (valor.includes('TECLADO')) return 'teclado';
  if (valor.includes('MOUSE') || valor.includes('RATON')) return 'mouse';
  if (valor.includes('MONITOR')) return 'monitor';
  if (valor.includes('SILLA')) return 'silla';
  if (valor.includes('MUEBLE')) return 'mueble';
  if (valor.includes('TELEVISOR')) return 'televisor';
  if (valor.includes('TABLERO')) return 'tablero';
  return '';
}

function tipoActivoDesdeCampos(descripcion: string, tipo: string): string {
  const desdeDescripcion = tipoDesdeDescripcion(descripcion);
  if (desdeDescripcion) return desdeDescripcion;

  const valor = normalizarTipo(tipo).replace(/\s+/g, '_');
  const tipos = new Set([
    'monitor',
    'teclado',
    'mouse',
    'raton',
    'torre',
    'cpu',
    'all_in_one',
    'silla',
    'mueble',
    'televisor',
    'tablero',
  ]);
  if (valor === 'raton') return 'mouse';
  if (valor === 'cpu') return 'torre';
  return tipos.has(valor) ? valor : '';
}

function valorAtributo(atributos: string, clave: string): string {
  const coincidencia = atributos.match(
    new RegExp(`(?:^|[;,])\\s*${clave}\\s*:\\s*([^;,]+)`, 'i'),
  );
  return coincidencia ? limpiarSufijoEjemplo(coincidencia[1]) : '';
}

function ambienteDesdeAtributos(atributos: string): string {
  const coincidencia = atributos.match(
    /\bAMBIENTE\s*[:#-]?\s*([A-Z0-9][A-Z0-9_-]*)/i,
  );
  return coincidencia?.[1] ?? '';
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

function leerMatrizArchivo(workbook: XLSX.WorkBook): any[][] {
  const hoja = workbook.Sheets[workbook.SheetNames[0]];
  if (!hoja) return [];

  return (XLSX.utils.sheet_to_json(hoja, {
    header: 1,
    defval: '',
    raw: false,
  }) ?? []) as any[][];
}

async function abrirWorkbook(file: File): Promise<XLSX.WorkBook> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const esTexto = extension === 'csv' || extension === 'txt';

  return esTexto
    ? XLSX.read(await file.text(), { type: 'string' })
    : XLSX.read(await file.arrayBuffer(), { type: 'array' });
}

async function leerFilasArchivo(
  file: File,
  clave: Exclude<ClavePaso, 'aprendices'>,
): Promise<FilaPlantilla[]> {
  const workbook = await abrirWorkbook(file);
  const matriz = leerMatrizArchivo(workbook);

  if (matriz.length === 0) return [];

  const normalizarEncabezado = (celda: unknown) =>
    normalizarComparacion(String(celda ?? '')).replace(/[^A-Z0-9]+/g, ' ').trim();
  const indiceEncabezado = matriz.findIndex((fila) => {
    const encabezados = (fila ?? []).map(normalizarEncabezado);
    if (clave === 'activos') {
      return encabezados.includes('PLACA') &&
        encabezados.some((encabezado) => encabezado === 'DESC' || encabezado === 'DESCRIPCION');
    }

    return encabezados.includes('FICHA') &&
      encabezados.includes('DOCUMENTO INSTRUCTOR');
  });

  if (indiceEncabezado < 0) {
    throw new Error(
      clave === 'activos'
        ? 'No se encontró la fila de encabezados del SENA con las columnas "Placa" y "Desc.".'
        : 'No se encontró la fila de encabezados de programación con las columnas "ficha" y "documento_instructor".',
    );
  }

  const headers = (matriz[indiceEncabezado] ?? []).map((celda) =>
    limpiarSufijoEjemplo(String(celda ?? '')),
  );
  const filas: FilaPlantilla[] = [];

  for (let indice = indiceEncabezado + 1; indice < matriz.length; indice += 1) {
    const celdas = matriz[indice] ?? [];
    const fila: FilaPlantilla = {};

    headers.forEach((header, posicion) => {
      const valor = limpiarSufijoEjemplo(String(celdas[posicion] ?? ''));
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

/**
 * Parser del reporte oficial de Sofía Plus.
 *
 * Detecta la ficha y el programa en las primeras filas, ubica dinámicamente la
 * fila de encabezados y conserva únicamente los aprendices EN FORMACION.
 */
async function leerReporteSofiaPlus(
  file: File,
): Promise<{ filas: FilaPlantilla[]; meta: MetaSofia }> {
  const workbook = await abrirWorkbook(file);
  const matriz = leerMatrizArchivo(workbook);

  if (matriz.length === 0) {
    throw new Error('El archivo no contiene datos para procesar.');
  }

  let fichaCodigo = '';
  let programaNombre = '';

  // La ficha de caracterización aparece en las primeras 6 filas del reporte.
  for (let indice = 0; indice < Math.min(6, matriz.length); indice += 1) {
    const fila = matriz[indice] ?? [];

    for (let posicion = 0; posicion < fila.length; posicion += 1) {
      const celda = limpiarSufijoEjemplo(String(fila[posicion] ?? ''));
      if (!/ficha\s+de\s+caracterizaci[oó]n\s*:/i.test(celda)) continue;

      const candidatos = [
        celda.split(':').slice(1).join(':').trim(),
        ...fila.slice(posicion + 1).map((valor) => String(valor ?? '').trim()),
      ];

      for (const candidato of candidatos) {
        const coincidencia = candidato.match(/^\s*(\d{4,})\s*[-–—]\s*(.+)$/);
        if (coincidencia) {
          fichaCodigo = coincidencia[1].trim();
          programaNombre = coincidencia[2].trim();
          break;
        }
      }

      if (fichaCodigo) break;
    }

    if (fichaCodigo) break;
  }

  if (!fichaCodigo) {
    throw new Error(
      'No se encontró "Ficha de Caracterización:" en las primeras filas. Verifica que sea el reporte oficial de Sofía Plus sin modificar.',
    );
  }

  const celdasNormalizadas = (fila: any[]): string[] =>
    (fila ?? []).map((celda) => normalizarComparacion(String(celda ?? '')));

  let indiceEncabezado = -1;

  for (let indice = 0; indice < matriz.length; indice += 1) {
    const celdas = celdasNormalizadas(matriz[indice] ?? []);
    const tieneDocumento = celdas.some(
      (celda) => celda.includes('NUMERO DE DOCUMENTO') || (celda.includes('DOCUMENTO') && !celda.includes('TIPO')),
    );
    const tieneNombre = celdas.some((celda) => celda.includes('NOMBRE'));
    const tieneApellido = celdas.some((celda) => celda.includes('APELLIDO'));
    const tieneCorreo = celdas.some((celda) => celda.includes('CORREO'));
    const tieneEstado = celdas.some((celda) => celda.includes('ESTADO'));

    if (tieneDocumento && tieneNombre && tieneApellido && tieneCorreo && tieneEstado) {
      indiceEncabezado = indice;
      break;
    }
  }

  if (indiceEncabezado < 0) {
    throw new Error(
      'No se encontró la fila de encabezados con "Número de Documento", "Nombre", "Apellidos", "Correo Electrónico" y "Estado".',
    );
  }

  const encabezados = celdasNormalizadas(matriz[indiceEncabezado] ?? []);
  const buscarIndice = (coincide: (celda: string) => boolean): number =>
    encabezados.findIndex((celda) => coincide(celda));

  const columnaDocumento = buscarIndice(
    (celda) => celda.includes('NUMERO DE DOCUMENTO') || (celda.includes('DOCUMENTO') && !celda.includes('TIPO')),
  );
  const columnaNombres = buscarIndice((celda) => celda.includes('NOMBRE') && !celda.includes('APELLIDO'));
  const columnaApellidos = buscarIndice((celda) => celda.includes('APELLIDO'));
  const columnaEmail = buscarIndice((celda) => celda.includes('CORREO'));
  const columnaEstado = buscarIndice((celda) => celda.includes('ESTADO'));

  if (
    columnaDocumento < 0 ||
    columnaNombres < 0 ||
    columnaApellidos < 0 ||
    columnaEmail < 0 ||
    columnaEstado < 0
  ) {
    throw new Error('El reporte de Sofía Plus no contiene todas las columnas requeridas.');
  }

  const filas: FilaPlantilla[] = [];
  let totalLeidas = 0;
  let filtrados = 0;

  for (let indice = indiceEncabezado + 1; indice < matriz.length; indice += 1) {
    const fila = matriz[indice] ?? [];
    const documento = limpiarSufijoEjemplo(String(fila[columnaDocumento] ?? ''));
    const nombres = limpiarSufijoEjemplo(String(fila[columnaNombres] ?? ''));
    const apellidos = limpiarSufijoEjemplo(String(fila[columnaApellidos] ?? ''));
    const email = limpiarSufijoEjemplo(String(fila[columnaEmail] ?? ''));
    const estado = limpiarSufijoEjemplo(String(fila[columnaEstado] ?? ''));

    if (!documento && !nombres && !apellidos && !email && !estado) continue;

    totalLeidas += 1;

    if (normalizarComparacion(estado) !== 'EN FORMACION') {
      filtrados += 1;
      continue;
    }

    filas.push({
      Ficha: fichaCodigo,
      Documento: documento,
      Nombres: nombres,
      Apellidos: apellidos,
      Email: email,
      Estado: estado,
      Programa: programaNombre,
    });
  }

  return {
    filas,
    meta: {
      fichaCodigo,
      programaNombre,
      totalLeidas,
      activos: filas.length,
      filtrados,
    },
  };
}

function aRegistroActivo(fila: FilaPlantilla) {
  const placa = valorCelda(fila, ['Placa', 'placa', 'codigo_barras', 'codigo', 'Código']);
  const descripcion = valorCelda(fila, [
    'Desc.',
    'desc',
    'Descripción Actual',
    'descripcion',
  ]);
  const atributos = valorCelda(fila, ['Atributos', 'atributos']);
  const tipo = tipoActivoDesdeCampos(
    descripcion,
    valorCelda(fila, ['Tipo', 'tipo', 'componente', 'Componente']),
  );
  const descripcionMarcaModelo = descomponerDescripcion(descripcion);
  const marca =
    valorCelda(fila, ['Marca', 'marca', 'fabricante', 'Fabricante']) ||
    valorAtributo(atributos, 'MARCA') ||
    descripcionMarcaModelo.marca ||
    undefined;
  const modelo =
    valorCelda(fila, ['Modelo', 'modelo']) ||
    valorAtributo(atributos, 'MODELO') ||
    descripcionMarcaModelo.modelo ||
    undefined;
  const serial =
    valorCelda(fila, ['Serial', 'serial', 'SN', 'sn']) ||
    valorAtributo(atributos, 'SERIAL') ||
    null;

  return {
    codigo_barras: placa,
    tipo,
    marca: marca || null,
    modelo: modelo || null,
    serial,
    ambiente:
      valorCelda(fila, ['Ambiente', 'ambiente', 'codigo_ambiente', 'Codigo Ambiente', 'Código Ambiente']) ||
      ambienteDesdeAtributos(atributos) ||
      '412',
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
    programa: valorCelda(fila, ['Programa', 'programa', 'nombre_programa', 'Programa de Formacion']),
  };
}

function aRegistroProgramacion(fila: FilaPlantilla) {
  return {
    trimestre: valorCelda(fila, ['trimestre', 'Trimestre']),
    ficha: valorCelda(fila, ['ficha', 'Ficha', 'codigo_ficha', 'Codigo Ficha']),
    documento_instructor: valorCelda(
      fila,
      ['documento_instructor', 'instructor_documento', 'instructor', 'documentoInstructor', 'Documento Instructor', 'Instructor'],
    ),
    nombre_instructor: valorCelda(fila, ['nombre_instructor', 'instructor_nombre', 'instructorNombre', 'Instructor Nombre']),
    ambiente: valorCelda(fila, ['ambiente', 'Ambiente', 'codigo_ambiente', 'Codigo Ambiente', 'Código Ambiente']),
    jornada: valorCelda(fila, ['jornada', 'Jornada']),
    fecha: valorCelda(fila, ['fecha', 'Fecha', 'fecha_clase']),
    hora_inicio: valorCelda(fila, ['hora_inicio', 'horaInicio', 'Hora Inicio']),
    hora_fin: valorCelda(fila, ['hora_fin', 'horaFin', 'Hora Fin']),
    competencia: valorCelda(fila, ['competencia', 'competencia_descripcion', 'Competencia', 'Resultado Aprendizaje']),
  };
}

function esFilaEnFormacion(fila: FilaPlantilla): boolean {
  const estado = valorCelda(fila, ['Estado', 'estado', 'estado_actual', 'situacion', 'Situacion']);
  return !estado || normalizarComparacion(estado) === 'EN FORMACION';
}

function obtenerColumnas(datos: FilaPlantilla[]): string[] {
  const columnas: string[] = [];

  datos.forEach((fila) => {
    Object.keys(fila).forEach((columna) => {
      if (!columnas.includes(columna)) {
        columnas.push(columna);
      }
    });
  });

  return columnas;
}

export const ImportacionMasivaView: React.FC = () => {
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [estados, setEstados] = useState<Record<ClavePaso, EstadoPaso>>(() => ({
    activos: crearEstadoPaso(),
    aprendices: crearEstadoPaso(),
    programacion: crearEstadoPaso(),
  }));

  const actualizarPaso = (clave: ClavePaso, cambios: Partial<EstadoPaso>) => {
    setEstados((actuales) => ({
      ...actuales,
      [clave]: {
        ...actuales[clave],
        ...cambios,
      },
    }));
  };

  const manejarArchivo = async (clave: ClavePaso, file: File) => {
    actualizarPaso(clave, {
      archivo: file,
      error: null,
      resultado: null,
      filas: [],
      metaSofia: null,
      cargandoArchivo: true,
    });

    try {
      if (clave === 'aprendices') {
        const { filas, meta } = await leerReporteSofiaPlus(file);
        actualizarPaso(clave, { filas, metaSofia: meta });
      } else {
        const filas = await leerFilasArchivo(file, clave);
        actualizarPaso(clave, { filas });
      }
    } catch (error) {
      const mensaje =
        error instanceof Error && error.message
          ? error.message
          : 'No se pudo leer el archivo. Verifica que sea un .xlsx, .xls o .csv válido.';

      actualizarPaso(clave, {
        filas: [],
        metaSofia: null,
        error: mensaje,
      });
    } finally {
      actualizarPaso(clave, { cargandoArchivo: false });
    }
  };

  const importar = async (clave: ClavePaso, registros: Record<string, any>[]) => {
    actualizarPaso(clave, { procesando: true, error: null });

    try {
      const respuesta: ApiEnvelope<ResultadoImportacion> = await apiFetch('/importacion/masiva', {
        method: 'POST',
        body: JSON.stringify({ tipo: clave, registros }),
      });

      actualizarPaso(clave, { resultado: respuesta.data });
    } catch (error) {
      actualizarPaso(clave, { resultado: null, error: getErrorMessage(error) });
    } finally {
      actualizarPaso(clave, { procesando: false });
    }
  };

  const importarActivos = async () => {
    const registros = estados.activos.filas.map((fila) => aRegistroActivo(fila));
    await importar('activos', registros);
  };

  const importarAprendices = async () => {
    const filasEnFormacion = estados.aprendices.filas.filter((fila) => esFilaEnFormacion(fila));
    const registros = filasEnFormacion.map((fila) => aRegistroAprendiz(fila));
    await importar('aprendices', registros);
  };

  const generarClases = async () => {
    await importar(
      'programacion',
      estados.programacion.filas.map((fila) => aRegistroProgramacion(fila)),
    );
  };

  /** Genera un .xlsx que solo contiene la fila de encabezados. */
  const descargarPlantillaVacia = (clave: TipoPlantilla) => {
    const hoja = XLSX.utils.aoa_to_sheet([ENCABEZADOS[clave]]);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Plantilla');
    XLSX.writeFile(libro, NOMBRES_DESCARGA[clave].vacia);
  };

  /** Genera un .xlsx con filas ficticias marcadas como EJEMPLO. */
  const descargarArchivoEjemplo = (clave: TipoPlantilla) => {
    const hoja = XLSX.utils.aoa_to_sheet([ENCABEZADOS[clave], ...FILAS_EJEMPLO[clave]]);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Ejemplo');
    XLSX.writeFile(libro, NOMBRES_DESCARGA[clave].ejemplo);
  };

  const renderizarTabla = (datos: FilaPlantilla[]) => {
    const columnas = obtenerColumnas(datos);

    return (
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
              <tr key={`${indice}-${valorCelda(fila, columnas)}`} className="hover:bg-slate-50">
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
  };

  const renderizarError = (mensaje: string | null) =>
    mensaje ? (
      <div className="bg-red-50 border border-red-300 rounded-xl p-3 flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
        <p className="text-xs text-red-700">{mensaje}</p>
      </div>
    ) : null;

  const renderizarResultado = (resultado: ResultadoImportacion | null, plural: string) =>
    resultado ? (
      <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 space-y-2">
        <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
          <CheckCircle2 className="w-4 h-4" /> Proceso finalizado
        </div>
        <p className="text-xs text-emerald-800">
          {plural === 'clases' ? 'Procesadas' : 'Procesados'}: <strong>{resultado.procesados}</strong> ·{' '}
          {plural === 'clases' ? 'Omitidas' : 'Omitidos'}: <strong>{resultado.omitidos}</strong>
        </p>
        {plural === 'aprendices' && resultado.procesados > 0 ? (
          <p className="text-xs font-semibold text-emerald-800">
            Cuentas creadas/actualizadas. Contraseña inicial: número de documento del aprendiz.
          </p>
        ) : null}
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
    ) : null;

  const renderizarDescargas = (clave: TipoPlantilla) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
        <div className="flex items-start gap-2">
          <FileSpreadsheet className="w-4 h-4 text-[#13223B] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-slate-900">Plantilla vacía</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Solo incluye los encabezados <strong>{ENCABEZADOS[clave].join(', ')}</strong>. Úsala para
              digitar la información desde cero.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => descargarPlantillaVacia(clave)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#13223B] hover:bg-[#274E5D] transition-colors"
        >
          <Download className="w-4 h-4" /> Descargar plantilla vacía (.xlsx)
        </button>
      </div>

      <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-2.5">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-teal-900">Archivo de ejemplo</p>
            <p className="text-[11px] text-teal-800 mt-1">
              Incluye una fila de referencia marcada con <strong>(ejemplo)</strong> para mostrar el
              formato de cada columna.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => descargarArchivoEjemplo(clave)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0D9488] hover:bg-teal-700 transition-colors"
        >
          <Download className="w-4 h-4" /> Descargar archivo de ejemplo (.xlsx)
        </button>
      </div>
    </div>
  );

  const renderizarInput = (clave: ClavePaso, acepta: string) => (
    <>
      <input
        type="file"
        accept={acepta}
        onChange={(evento) => {
          const archivoSeleccionado = evento.target.files?.[0];
          if (archivoSeleccionado) {
            void manejarArchivo(clave, archivoSeleccionado);
          }
          evento.target.value = '';
        }}
        className="block w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#13223B] file:text-white file:text-xs file:font-bold hover:file:bg-[#274E5D]"
      />
      {estados[clave].cargandoArchivo && (
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Leyendo archivo...
        </p>
      )}
      {estados[clave].archivo && !estados[clave].cargandoArchivo && (
        <p className="text-[11px] text-slate-500">
          Archivo seleccionado: <strong>{estados[clave].archivo?.name}</strong>
        </p>
      )}
    </>
  );

  const estadoActivos = estados.activos;
  const estadoAprendices = estados.aprendices;
  const estadoProgramacion = estados.programacion;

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

      {/* Pasos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {PASOS.map((item) => (
          <button
            key={item.numero}
            type="button"
            onClick={() => setPaso(item.numero)}
            className={`text-left rounded-2xl border p-4 transition-colors ${
              paso === item.numero
                ? 'bg-[#13223B] border-[#13223B]'
                : 'bg-white border-slate-200 hover:border-teal-400'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black ${
                  paso === item.numero ? 'bg-[#0D9488] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {item.numero}
              </span>
              <span className={`text-xs font-bold ${paso === item.numero ? 'text-white' : 'text-slate-700'}`}>
                {item.titulo}
              </span>
            </div>
            <p className={`text-[11px] mt-2 ${paso === item.numero ? 'text-white/70' : 'text-slate-400'}`}>
              {item.subtitulo}
            </p>
          </button>
        ))}
      </div>

      {/* Paso 1 — Activos */}
      {paso === 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Paso 1 — Inventario de Activos</h4>
            <p className="text-xs text-slate-500 mt-1">
              Sube el archivo con los equipos. Se extraen la <strong>Placa</strong>, la <strong>Desc.</strong> y los{' '}
              <strong>Atributos</strong> para registrar marca, modelo y serial.
            </p>
          </div>

          {renderizarInput('activos', '.xlsx,.xls,.csv')}
          {renderizarDescargas('activos')}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void importarActivos()}
              disabled={estadoActivos.procesando || estadoActivos.filas.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0D9488] hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {estadoActivos.procesando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Importar Activos
            </button>
          </div>

          {renderizarError(estadoActivos.error)}

          {estadoActivos.filas.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Vista previa · {estadoActivos.filas.length}{' '}
                {estadoActivos.filas.length === 1 ? 'activo' : 'activos'}
              </p>
              {renderizarTabla(estadoActivos.filas)}
            </div>
          )}

          {renderizarResultado(estadoActivos.resultado, 'activos')}
        </div>
      )}

      {/* Paso 2 — Aprendices con parser oficial de Sofía Plus */}
      {paso === 2 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Paso 2 — Fichas y Aprendices (Sofía Plus)</h4>
            <p className="text-xs text-slate-500 mt-1">
              Sube directamente el reporte oficial descargado desde Sofía Plus, sin modificar su
              estructura ni sus encabezados.
            </p>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-teal-900">Usa el reporte oficial de Sofía Plus</p>
              <p className="text-[11px] text-teal-800 leading-relaxed">
                Descarga el reporte en formato <strong>.xls</strong> o <strong>.xlsx</strong> y súbelo
                tal cual. SIGEA detecta automáticamente la <strong>Ficha de Caracterización</strong>,
                el nombre del programa y la fila de encabezados.
              </p>
              <p className="text-[11px] text-teal-800 leading-relaxed">
                Solo se importan los aprendices con estado <strong>EN FORMACION</strong>. Los estados{' '}
                <strong>CANCELADO</strong>, <strong>TRASLADADO</strong> y <strong>CERTIFICADO</strong>{' '}
                se filtran automáticamente.
              </p>
            </div>
          </div>

          {renderizarInput('aprendices', '.xls,.xlsx')}

          {estadoAprendices.metaSofia && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Ficha detectada</p>
                <p className="text-sm font-black text-slate-900 mt-1">
                  {estadoAprendices.metaSofia.fichaCodigo}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Programa de formación</p>
                <p className="text-xs font-bold text-slate-900 mt-1">
                  {estadoAprendices.metaSofia.programaNombre || 'No reportado'}
                </p>
              </div>
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-teal-700">
                  Resultado del filtro
                </p>
                <p className="text-xs text-teal-900 mt-1">
                  <strong>{estadoAprendices.metaSofia.activos}</strong> activos se importarán ·{' '}
                  <strong>{estadoAprendices.metaSofia.filtrados}</strong> filtrados de{' '}
                  {estadoAprendices.metaSofia.totalLeidas} leídos.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void importarAprendices()}
              disabled={estadoAprendices.procesando || estadoAprendices.filas.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0D9488] hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {estadoAprendices.procesando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Importar Aprendices Activos
            </button>
          </div>

          {renderizarError(estadoAprendices.error)}

          {estadoAprendices.filas.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Vista previa · {estadoAprendices.filas.length}{' '}
                {estadoAprendices.filas.length === 1 ? 'aprendiz activo' : 'aprendices activos'}
                {estadoAprendices.metaSofia ? ' (solo EN FORMACION)' : ''}
              </p>
              {renderizarTabla(estadoAprendices.filas)}
            </div>
          )}

          {renderizarResultado(estadoAprendices.resultado, 'aprendices')}
        </div>
      )}

      {/* Paso 3 — Programación Universal */}
      {paso === 3 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Paso 3 — Programación Universal</h4>
            <p className="text-xs text-slate-500 mt-1">
              Sube el archivo con las columnas <strong>ficha</strong>, <strong>documento_instructor</strong>,{' '}
              <strong>ambiente</strong>, <strong>fecha</strong>, <strong>hora_inicio</strong>,{' '}
              <strong>hora_fin</strong> y <strong>jornada</strong>.
            </p>
          </div>

          {renderizarInput('programacion', '.xlsx,.xls,.csv')}
          {renderizarDescargas('programacion')}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void generarClases()}
              disabled={estadoProgramacion.procesando || estadoProgramacion.filas.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0D9488] hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {estadoProgramacion.procesando ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ClipboardList className="w-4 h-4" />
              )}
              Generar Clases del Trimestre
            </button>
          </div>

          {renderizarError(estadoProgramacion.error)}

          {estadoProgramacion.filas.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Vista previa · {estadoProgramacion.filas.length}{' '}
                {estadoProgramacion.filas.length === 1 ? 'clase' : 'clases'}
              </p>
              {renderizarTabla(estadoProgramacion.filas)}
            </div>
          )}

          {renderizarResultado(estadoProgramacion.resultado, 'clases')}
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
          {PASOS.map((item) => (
            <button
              key={item.numero}
              type="button"
              onClick={() => setPaso(item.numero)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors ${
                paso === item.numero ? 'bg-[#13223B] text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              }`}
            >
              {item.numero}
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
