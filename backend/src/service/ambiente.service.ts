// backend/src/service/ambiente.service.ts
import { ambienteRepository } from '../repository/ambiente.repository';
import { Prisma } from '@prisma/client';

export class AmbienteService {
  
  // Registra un ambiente aplicando validaciones previas de negocio
  async registrarAmbiente(data: Prisma.ambienteUncheckedCreateInput) {
    return ambienteRepository.crearAmbiente(data);
  }

  // Retorna el listado completo de ambientes
  async obtenerAmbientes() {
    return ambienteRepository.obtenerTodosLosAmbientes();
  }

  // Busca un ambiente específico y valida su existencia en el sistema
  async obtenerAmbientePorId(id_ambiente: number) {
    const ambiente = await ambienteRepository.obtenerAmbientePorId(id_ambiente);
    if (!ambiente) {
      throw new Error(`El ambiente con ID ${id_ambiente} no se encuentra registrado.`);
    }
    return ambiente;
  }

  // Modifica los datos de un ambiente asegurando que exista
  async actualizarAmbiente(id_ambiente: number, data: Prisma.ambienteUncheckedUpdateInput) {
    await this.obtenerAmbientePorId(id_ambiente);
    return ambienteRepository.actualizarAmbiente(id_ambiente, data);
  }

  // Da de baja o elimina un ambiente asegurando su existencia
  async eliminarAmbiente(id_ambiente: number) {
    await this.obtenerAmbientePorId(id_ambiente);
    return ambienteRepository.eliminarAmbiente(id_ambiente);
  }
}

export const ambienteService = new AmbienteService();   