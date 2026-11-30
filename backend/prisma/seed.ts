/**
 * Seed idempotente de SIGEA.
 *
 * Ejecutar desde la raíz del repositorio:
 *   bun run backend/prisma/seed.ts
 *
 * Ejecutar desde backend/:
 *   bun run prisma/seed.ts
 *
 * Reglas de seguridad:
 * - Todas las escrituras de entidades con clave única usan upsert.
 * - No se elimina ningún registro.
 * - No se tocan los ambientes 101 ni 301.
 * - De los 90 activos existentes solo se reasignan al ambiente 412 los tres
 *   periféricos indicados (monitor, teclado y mouse), siempre que estén disponibles.
 */

import { PrismaClient } from '@prisma/client';
import { config as cargarEnv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Carga backend/.env sin importar si el script se ejecuta desde la raíz o desde backend/.
const directorioActual = dirname(fileURLToPath(import.meta.url));
cargarEnv({ path: resolve(directorioActual, '../.env') });

const prisma = new PrismaClient();

// Valores reales verificados en PostgreSQL. Se usan constantes para evitar errores de mayúsculas.
const ESTADO_ACTIVO_DISPONIBLE = 'disponible';
const ESTADO_CLASE_EN_CURSO = 'En Curso';
const TIPO_AMBIENTE_TORRE = 'Torre_y_Perifericos';

type RolUsuario = 'administrador' | 'instructor' | 'aprendiz';

interface UsuarioSeed {
  documento: string;
  nombres: string;
  apellidos: string;
  email: string;
  rol: RolUsuario;
}

interface PerifericoSeed {
  codigo_barras: string;
  tipo: 'monitor' | 'teclado' | 'mouse';
  marca: string;
  modelo: string;
  serial: string;
}

/**
 * Devuelve la fecha actual de Bogotá como un Date a medianoche UTC.
 * Prisma usa este formato para columnas PostgreSQL de tipo DATE.
 */
function obtenerFechaHoyBogota(): Date {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const valor = (tipo: string) => Number(partes.find((parte) => parte.type === tipo)?.value);
  return new Date(Date.UTC(valor('year'), valor('month') - 1, valor('day')));
}

/**
 * Repara secuencias de autoincremento desfasadas.
 *
 * En esta base hay filas insertadas con IDs explícitos, por lo que algunas
 * secuencias quedaron por detrás del MAX(id) real. Sin esta corrección, los
 * upsert intentan insertar un ID ya existente y fallan con P2002.
 *
 * Esta operación NO modifica ni elimina filas: solo ajusta el próximo valor
 * que entregará la secuencia. Es idempotente.
 */
async function sincronizarSecuenciasDesfasadas() {
  const tablas = [
    { tabla: 'coordinacion', columna: 'id_coordinacion' },
    { tabla: 'programa_formacion', columna: 'id_programa' },
    { tabla: 'ficha', columna: 'id_ficha' },
    { tabla: 'usuario', columna: 'id_usuario' },
  ];

  for (const { tabla, columna } of tablas) {
    await prisma.$queryRawUnsafe(`
      SELECT setval(
        pg_get_serial_sequence('public."${tabla}"', '${columna}')::regclass,
        COALESCE((SELECT MAX("${columna}") FROM public."${tabla}"), 1),
        EXISTS (SELECT 1 FROM public."${tabla}")
      )
    `);
    console.log(`[SEQ] Secuencia de ${tabla}.${columna} sincronizada.`);
  }
}

/**
 * Crea o actualiza un usuario respetando los usuarios que ya existían.
 * Si una de las claves únicas (documento o email) pertenece a otra persona,
 * se aborta en lugar de sobrescribir datos ajenos.
 */
async function upsertUsuarioSeed(datos: UsuarioSeed, passwordHash: string) {
  const existente = await prisma.usuario.findFirst({
    where: {
      OR: [{ documento: datos.documento }, { email: datos.email }],
    },
    select: { documento: true, email: true },
  });

  const hayConflicto =
    existente &&
    (existente.documento !== datos.documento || existente.email !== datos.email);

  if (hayConflicto) {
    throw new Error(
      `Conflicto de unicidad para el usuario ${datos.documento}: ` +
        `ya existe documento=${existente!.documento}, email=${existente!.email}. ` +
        'No se modificó ningún usuario existente.',
    );
  }

  return prisma.usuario.upsert({
    where: { documento: datos.documento },
    update: {
      nombres: datos.nombres,
      apellidos: datos.apellidos,
      email: datos.email,
      rol: datos.rol,
      activo: true,
      password_hash: passwordHash,
    },
    create: {
      ...datos,
      activo: true,
      password_hash: passwordHash,
    },
    select: {
      id_usuario: true,
      documento: true,
      nombres: true,
      apellidos: true,
      email: true,
      rol: true,
      activo: true,
    },
  });
}

/**
 * Asegura que un periférico real quede asignado al ambiente indicado.
 * - Si ya existe y está disponible, solo se actualiza id_ambiente_actual.
 * - Si no existe, se crea con los datos reales conocidos.
 * - Si existe pero no está disponible, no se mueve (se informa por consola).
 */
async function asegurarPerifericoEnAmbiente(datos: PerifericoSeed, idAmbiente: number) {
  const existente = await prisma.activo.findUnique({
    where: { codigo_barras: datos.codigo_barras },
    select: {
      id_activo: true,
      tipo: true,
      estado_actual: true,
      id_ambiente_actual: true,
    },
  });

  if (existente && existente.tipo !== datos.tipo) {
    throw new Error(
      `El activo ${datos.codigo_barras} existe pero es de tipo "${existente.tipo}"; ` +
        `se esperaba "${datos.tipo}". No se modificó.`,
    );
  }

  if (existente && existente.estado_actual !== ESTADO_ACTIVO_DISPONIBLE) {
    console.warn(
      `[OMITIDO] ${datos.codigo_barras} (${datos.tipo}) está en estado ` +
        `"${existente.estado_actual}"; no se reasigna al ambiente ${idAmbiente}.`,
    );
    return null;
  }

  return prisma.activo.upsert({
    where: { codigo_barras: datos.codigo_barras },
    update: {
      id_ambiente_actual: idAmbiente,
    },
    create: {
      ...datos,
      estado_actual: ESTADO_ACTIVO_DISPONIBLE,
      id_ambiente_actual: idAmbiente,
    },
    select: {
      id_activo: true,
      codigo_barras: true,
      tipo: true,
      estado_actual: true,
      id_ambiente_actual: true,
    },
  });
}

async function main() {
  console.log('Iniciando seed idempotente de SIGEA...\n');

  // Reparación previa necesaria por los IDs explícitos ya existentes en la base.
  await sincronizarSecuenciasDesfasadas();
  console.log('');

  // ---------------------------------------------------------------------------
  // 1. Sede, coordinación, programa y ficha
  // ---------------------------------------------------------------------------

  const sede = await prisma.sede.upsert({
    where: { codigo: 'CGMLTI-01' },
    update: {
      nombre: 'CGMLTI Principal',
      direccion: 'Calle 52 # 13-65',
    },
    create: {
      codigo: 'CGMLTI-01',
      nombre: 'CGMLTI Principal',
      direccion: 'Calle 52 # 13-65',
    },
  });
  console.log(`[OK] Sede: ${sede.nombre} (id_sede=${sede.id_sede})`);

  const coordinacion = await prisma.coordinacion.upsert({
    where: { codigo: 'COORD-TIC' },
    update: {
      nombre: 'Coordinación Teleinformática',
      id_sede: sede.id_sede,
    },
    create: {
      codigo: 'COORD-TIC',
      nombre: 'Coordinación Teleinformática',
      id_sede: sede.id_sede,
    },
  });
  console.log(
    `[OK] Coordinación: ${coordinacion.nombre} (id_coordinacion=${coordinacion.id_coordinacion})`,
  );

  const programa = await prisma.programa_formacion.upsert({
    where: { codigo: '228118' },
    update: {
      nombre: 'Análisis y Desarrollo de Software',
      duracion_horas: 3984,
    },
    create: {
      codigo: '228118',
      nombre: 'Análisis y Desarrollo de Software',
      duracion_horas: 3984,
    },
  });
  console.log(
    `[OK] Programa: ${programa.nombre} (id_programa=${programa.id_programa})`,
  );

  const ficha = await prisma.ficha.upsert({
    where: { codigo: '2875123' },
    update: {
      jornada: 'Tarde',
      id_programa: programa.id_programa,
      id_coordinacion: coordinacion.id_coordinacion,
    },
    create: {
      codigo: '2875123',
      jornada: 'Tarde',
      id_programa: programa.id_programa,
      id_coordinacion: coordinacion.id_coordinacion,
    },
  });
  console.log(`[OK] Ficha: ${ficha.codigo} (id_ficha=${ficha.id_ficha})`);

  // ---------------------------------------------------------------------------
  // 2. Ambiente 412 (único ambiente que se modifica)
  // ---------------------------------------------------------------------------

  const ambiente412 = await prisma.ambiente.upsert({
    where: { codigo: '412' },
    update: {
      tipo: TIPO_AMBIENTE_TORRE,
      tiene_torre: true,
      id_sede: sede.id_sede,
    },
    create: {
      codigo: '412',
      nombre: '412',
      capacidad: 30,
      tipo: TIPO_AMBIENTE_TORRE,
      tiene_torre: true,
      id_sede: sede.id_sede,
    },
  });
  console.log(
    `[OK] Ambiente: ${ambiente412.codigo} - ${ambiente412.tipo} ` +
      `(tiene_torre=${ambiente412.tiene_torre}, id_ambiente=${ambiente412.id_ambiente})`,
  );

  // ---------------------------------------------------------------------------
  // 3. Usuarios de prueba y vínculo del aprendiz con la ficha
  // ---------------------------------------------------------------------------

  // Se genera una sola vez y se reutiliza para los tres usuarios.
  const passwordHash = await Bun.password.hash('123456', { algorithm: 'bcrypt' });

  const admin = await upsertUsuarioSeed(
    {
      documento: '1000000001',
      nombres: 'Admin',
      apellidos: 'SIGEA',
      email: 'admin@sigea.edu.co',
      rol: 'administrador',
    },
    passwordHash,
  );
  console.log(`[OK] Usuario administrador: ${admin.email} (id_usuario=${admin.id_usuario})`);

  const instructor = await upsertUsuarioSeed(
    {
      documento: '1000000002',
      nombres: 'Carlos',
      apellidos: 'Instructor',
      email: 'instructor@sigea.edu.co',
      rol: 'instructor',
    },
    passwordHash,
  );
  console.log(`[OK] Usuario instructor: ${instructor.email} (id_usuario=${instructor.id_usuario})`);

  const aprendiz = await upsertUsuarioSeed(
    {
      documento: '1000000003',
      nombres: 'Andres',
      apellidos: 'Aprendiz',
      email: 'aprendiz@sigea.edu.co',
      rol: 'aprendiz',
    },
    passwordHash,
  );
  console.log(`[OK] Usuario aprendiz: ${aprendiz.email} (id_usuario=${aprendiz.id_usuario})`);

  // La tabla usuario_ficha tiene una clave compuesta única (id_usuario, id_ficha).
  await prisma.usuario_ficha.upsert({
    where: {
      id_usuario_id_ficha: {
        id_usuario: aprendiz.id_usuario,
        id_ficha: ficha.id_ficha,
      },
    },
    update: {},
    create: {
      id_usuario: aprendiz.id_usuario,
      id_ficha: ficha.id_ficha,
    },
  });
  console.log(`[OK] Aprendiz vinculado a la ficha ${ficha.codigo}`);

  // ---------------------------------------------------------------------------
  // 4. Torre real y puesto completo de 4 componentes en el ambiente 412
  // ---------------------------------------------------------------------------

  const CODIGO_TORRE = '93031023529';
  const SERIAL_TORRE = 'mxl9493nf5';

  // Protección: si el código ya existiera con otro tipo o serial, no se sobrescribe.
  const torreExistente = await prisma.activo.findUnique({
    where: { codigo_barras: CODIGO_TORRE },
    select: { tipo: true, serial: true },
  });
  if (
    torreExistente &&
    (torreExistente.tipo !== 'torre' || torreExistente.serial !== SERIAL_TORRE)
  ) {
    throw new Error(
      `El código ${CODIGO_TORRE} ya existe, pero no corresponde a la torre esperada ` +
        `(tipo=${torreExistente.tipo}, serial=${torreExistente.serial}). No se modificó.`,
    );
  }

  // Protección: el serial de la torre no puede pertenecer a otro activo.
  const serialTorreExistente = await prisma.activo.findUnique({
    where: { serial: SERIAL_TORRE },
    select: { codigo_barras: true },
  });
  if (serialTorreExistente && serialTorreExistente.codigo_barras !== CODIGO_TORRE) {
    throw new Error(
      `El serial ${SERIAL_TORRE} ya pertenece al activo ${serialTorreExistente.codigo_barras}. ` +
        'No se modificó.',
    );
  }

  const torre = await prisma.activo.upsert({
    where: { codigo_barras: CODIGO_TORRE },
    update: {
      tipo: 'torre',
      marca: 'HP',
      modelo: 'Z4 G4T Workstation',
      serial: SERIAL_TORRE,
      estado_actual: ESTADO_ACTIVO_DISPONIBLE,
      id_ambiente_actual: ambiente412.id_ambiente,
    },
    create: {
      codigo_barras: CODIGO_TORRE,
      tipo: 'torre',
      marca: 'HP',
      modelo: 'Z4 G4T Workstation',
      serial: SERIAL_TORRE,
      estado_actual: ESTADO_ACTIVO_DISPONIBLE,
      id_ambiente_actual: ambiente412.id_ambiente,
    },
    select: {
      id_activo: true,
      codigo_barras: true,
      tipo: true,
      estado_actual: true,
      id_ambiente_actual: true,
    },
  });
  console.log(
    `[OK] Torre: ${torre.codigo_barras} (id_activo=${torre.id_activo}, ambiente=${ambiente412.codigo})`,
  );

  const monitor = await asegurarPerifericoEnAmbiente(
    {
      codigo_barras: '93031023538',
      tipo: 'monitor',
      marca: 'HP',
      modelo: 'LED 23"',
      serial: '1cr931041g',
    },
    ambiente412.id_ambiente,
  );

  const teclado = await asegurarPerifericoEnAmbiente(
    {
      codigo_barras: '93031023539',
      tipo: 'teclado',
      marca: 'HP',
      modelo: '.',
      serial: 'bexjl0bvbci5e1',
    },
    ambiente412.id_ambiente,
  );

  const mouse = await asegurarPerifericoEnAmbiente(
    {
      codigo_barras: '93031023540',
      tipo: 'mouse',
      marca: 'HP',
      modelo: '.',
      serial: 'fcmhh0akzchq9x',
    },
    ambiente412.id_ambiente,
  );

  console.log(
    `[OK] Periféricos evaluados: monitor=${monitor ? 'sí' : 'omitido'}, ` +
      `teclado=${teclado ? 'sí' : 'omitido'}, mouse=${mouse ? 'sí' : 'omitido'}`,
  );

  // ---------------------------------------------------------------------------
  // 5. Clase de hoy para la ficha 2875123 y el instructor 1000000002
  // ---------------------------------------------------------------------------

  const fechaHoy = obtenerFechaHoyBogota();

  // clase_formacion no tiene una clave única para (fecha, ficha, instructor),
  // por lo que Prisma no permite un upsert directo. Se verifica primero y solo
  // se crea si no existe, tal como se solicitó.
  const claseExistente = await prisma.clase_formacion.findFirst({
    where: {
      fecha: fechaHoy,
      estado: ESTADO_CLASE_EN_CURSO,
      id_ficha: ficha.id_ficha,
      id_instructor: instructor.id_usuario,
    },
    select: {
      id_clase: true,
      fecha: true,
      hora_inicio: true,
      hora_fin: true,
      estado: true,
      generada_automaticamente: true,
      id_instructor: true,
      id_ficha: true,
      id_ambiente: true,
    },
  });

  let clase: NonNullable<typeof claseExistente>;

  if (claseExistente) {
    clase = claseExistente;
    console.log(
      `[OK] Ya existe una clase "En Curso" para hoy: id_clase=${clase.id_clase}. No se duplicó.`,
    );
  } else {
    clase = await prisma.clase_formacion.create({
      data: {
        fecha: fechaHoy,
        hora_inicio: new Date('1970-01-01T00:00:00.000Z'),
        hora_fin: new Date('1970-01-01T23:59:59.000Z'),
        estado: ESTADO_CLASE_EN_CURSO,
        generada_automaticamente: true,
        id_instructor: instructor.id_usuario,
        id_ficha: ficha.id_ficha,
        id_ambiente: ambiente412.id_ambiente,
      },
      select: {
        id_clase: true,
        fecha: true,
        hora_inicio: true,
        hora_fin: true,
        estado: true,
        generada_automaticamente: true,
        id_instructor: true,
        id_ficha: true,
        id_ambiente: true,
      },
    });
    console.log(
      `[OK] Clase creada: id_clase=${clase.id_clase}, fecha=${fechaHoy.toISOString().slice(0, 10)}, ` +
        `ambiente=${ambiente412.codigo}`,
    );
  }

  // ---------------------------------------------------------------------------
  // Resumen final para la demo
  // ---------------------------------------------------------------------------

  const filasComponentes = [
    { componente: 'Torre', codigo_barras: torre.codigo_barras, id_activo: torre.id_activo },
    ...(monitor
      ? [{ componente: 'Monitor', codigo_barras: monitor.codigo_barras, id_activo: monitor.id_activo }]
      : []),
    ...(teclado
      ? [{ componente: 'Teclado', codigo_barras: teclado.codigo_barras, id_activo: teclado.id_activo }]
      : []),
    ...(mouse
      ? [{ componente: 'Mouse', codigo_barras: mouse.codigo_barras, id_activo: mouse.id_activo }]
      : []),
  ];

  console.log(`\n${'='.repeat(72)}`);
  console.log('SEED COMPLETADO — CREDENCIALES DE DEMO');
  console.log('='.repeat(72));
  console.table([
    {
      rol: admin.rol,
      documento: admin.documento,
      email: admin.email,
      contraseña: '123456',
    },
    {
      rol: instructor.rol,
      documento: instructor.documento,
      email: instructor.email,
      contraseña: '123456',
    },
    {
      rol: aprendiz.rol,
      documento: aprendiz.documento,
      email: aprendiz.email,
      contraseña: '123456',
    },
  ]);

  console.log(`\n${'='.repeat(72)}`);
  console.log(`PUESTO COMPLETO — AMBIENTE ${ambiente412.codigo}`);
  console.log('='.repeat(72));
  console.table(filasComponentes);

  console.log(
    `Clase de hoy: id_clase=${clase.id_clase}, fecha=${fechaHoy.toISOString().slice(0, 10)}, ` +
      `estado="${clase.estado}", id_ambiente=${clase.id_ambiente}`,
  );

  if (filasComponentes.length === 4) {
    console.log('\n✅ 4/4 códigos de barras reales listos para la demo.');
  } else {
    console.warn(
      `\n⚠️ Solo hay ${filasComponentes.length}/4 componentes listos. Revisa los activos omitidos.`,
    );
  }
}

main()
  .catch((error) => {
    console.error('\n❌ Error ejecutando el seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
