// backend/src/service/auth.service.ts
import { sign } from 'jsonwebtoken';
import { AppError } from '../middlewares/errorHandler';
import { authRepository } from '../repository/auth.repository';

// Expiración solicitada para el token de acceso.
const JWT_EXPIRATION = '8h' as const;

export interface ConsentimientoLogin {
  aceptoTerminos?: boolean;
  aceptoPrivacidad?: boolean;
  origen?: string | null;
}

export class AuthService {
  /**
   * Valida las credenciales y genera un JWT de acceso.
   *
   * Reglas de seguridad:
   * - No se revela si el documento existe o no: ambos casos responden con el
   *   mismo error de credenciales inválidas.
   * - Un usuario inactivo tampoco puede iniciar sesión.
   * - El password_hash nunca se incluye en el objeto de respuesta.
   * - Cuando el cliente envía el consentimiento legal (`aceptoTerminos` o
   *   `aceptoPrivacidad` en true), se persiste la marca de tiempo del servidor y el
   *   origen del consentimiento (`WEB` o `MOBILE`) en el registro del usuario.
   */
  async login(
    documento: unknown,
    password: unknown,
    consentimiento?: ConsentimientoLogin,
  ) {
    // Validación de entrada: ambos campos son obligatorios y deben ser texto.
    if (
      typeof documento !== 'string' ||
      documento.trim() === '' ||
      typeof password !== 'string' ||
      password.trim() === ''
    ) {
      throw new AppError('El documento y la contraseña son obligatorios', 400);
    }

    const usuario = await authRepository.buscarUsuarioPorDocumento(documento.trim());

    // Mismo mensaje para usuario inexistente, inactivo o contraseña incorrecta.
    if (!usuario || usuario.activo === false) {
      throw new AppError('Credenciales inválidas', 401);
    }

    let passwordValida = false;
    try {
      passwordValida = await Bun.password.verify(password, usuario.password_hash);
    } catch {
      // Un hash corrupto o con formato inválido también se trata como credencial inválida.
      passwordValida = false;
    }

    if (!passwordValida) {
      throw new AppError('Credenciales inválidas', 401);
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      // Error de configuración del servidor, no de las credenciales del usuario.
      throw new AppError('La configuración de autenticación no está disponible', 500, false);
    }

    // El payload solo contiene los datos mínimos necesarios para autorizar.
    const accessToken = sign(
      {
        id_usuario: usuario.id_usuario,
        documento: usuario.documento,
        rol: usuario.rol,
      },
      jwtSecret,
      { expiresIn: JWT_EXPIRATION },
    );

    // Se aplica el consentimiento legal cuando el cliente lo envía como aceptado.
    let usuarioBase = usuario;

    if (consentimiento?.aceptoTerminos || consentimiento?.aceptoPrivacidad) {
      const consentimientoActualizado = await authRepository.registrarAceptacion(usuario.id_usuario, {
        aceptoTerminosAt: consentimiento.aceptoTerminos ? new Date() : undefined,
        aceptoPrivacidadAt: consentimiento.aceptoPrivacidad ? new Date() : undefined,
        consentimientoOrigen: consentimiento.origen ?? undefined,
      });

      usuarioBase = consentimientoActualizado;
    }

    // Se elimina estrictamente password_hash antes de retornar el usuario.
    const { password_hash: _passwordHash, ...usuarioSinPassword } = usuarioBase;

    return {
      accessToken,
      usuario: usuarioSinPassword,
    };
  }
}

// Instancia única del service para ser usada por el controller.
export const authService = new AuthService();
