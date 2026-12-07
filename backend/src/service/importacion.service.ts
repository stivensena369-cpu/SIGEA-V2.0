// backend/src/service/importacion.service.ts
import {
  ImportacionValidationError,
  ImportacionRepository,
  InstructorListado,
  ResultadoImportacion,
  TipoImportacionMasiva,
} from '../repository/importacion.repository';

import { prisma } from '../database/prisma';
import { AppError } from '../middlewares/errorHandler';

export interface RegistroInstructorInput {
  documento?: string;
  nombres?: string;
  apellidos?: string;
  email?: string;
  password?: string;
}

export class ImportacionService {
  private readonly importacionRepository = new ImportacionRepository();
  /**
   * Procesa la importación masiva de activos, aprendices o programación.
   *
   * La lógica de negocio se ejecuta dentro de una transacción de Prisma para
   * garantizar consistencia en todos los upserts/insertas del proceso.
   */
  async procesarImportacion(
    tipo: TipoImportacionMasiva,
    registros: Record<string, any>[],
  ): Promise<ResultadoImportacion> {
    const tiposValidos: TipoImportacionMasiva[] = ['activos', 'aprendices', 'programacion'];

    if (!tiposValidos.includes(tipo)) {
      throw new Error('El tipo de importación no es válido');
    }

    if (!Array.isArray(registros)) {
      throw new Error('La lista de registros de importación es obligatoria');
    }

    try {
      return await prisma.$transaction(async (tx) =>
        this.importacionRepository.ejecutarImportacion(tx, tipo, registros),
      );
    } catch (error) {
      if (error instanceof ImportacionValidationError) {
        throw new AppError(error.message, 400);
      }
      throw error;
    }
  }

  /**
   * Registra un instructor con contraseña cifrada en bcrypt.
   * La respuesta nunca incluye el hash de la contraseña.
   */
  async registrarInstructor(datos: RegistroInstructorInput): Promise<InstructorListado> {
    const documento = String(datos?.documento ?? '').trim();
    const nombres = String(datos?.nombres ?? '').trim();
    const apellidos = String(datos?.apellidos ?? '').trim();
    const email = String(datos?.email ?? '').trim().toLowerCase();
    const password = String(datos?.password ?? '');

    if (!documento || !nombres || !apellidos || !email || !password) {
      throw new Error('Documento, nombres, apellidos, correo y contraseña son obligatorios');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('El correo institucional no tiene un formato válido');
    }

    if (password.length < 6) {
      throw new Error('La contraseña inicial debe tener al menos 6 caracteres');
    }

    const password_hash = await Bun.password.hash(password, { algorithm: 'bcrypt' });

    try {
      return await this.importacionRepository.crearInstructor({
        documento,
        nombres,
        apellidos,
        email,
        password_hash,
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new Error('Ya existe un usuario registrado con ese documento o correo institucional');
      }

      throw error;
    }
  }

  /** Lista los instructores registrados sin exponer credenciales. */
  async listarInstructores(): Promise<InstructorListado[]> {
    return this.importacionRepository.listarInstructores();
  }
}

export const importacionService = new ImportacionService();
