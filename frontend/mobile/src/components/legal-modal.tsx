import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TipoDocumentoLegal = 'privacidad' | 'terminos' | 'cookies';

export const TIPOS_DOCUMENTOS_LEGALES: TipoDocumentoLegal[] = ['privacidad', 'terminos', 'cookies'];

const FECHA_ULTIMA_ACTUALIZACION = '7 de diciembre de 2026';

interface SeccionLegal {
  titulo: string;
  texto: string;
}

const SECCIONES_PRIVACIDAD: SeccionLegal[] = [
  {
    titulo: '1. Responsable y Alcance',
    texto:
      'SIGEA es la plataforma institucional de gestión de ambientes de formación y activos tecnológicos del SENA. La información personal se trata bajo la Ley 1581 de 2012 y el Decreto 1377 de 2013.',
  },
  {
    titulo: '2. Datos Personales Recolectados y Finalidad',
    texto:
      'Se recolectan el número de documento, nombres, apellidos, correo electrónico institucional, ficha académica, programa de formación y los registros de préstamo, devolución y novedades de equipos. Estos datos se tratan exclusivamente para el control de inventario, la asignación automática de clases y la auditoría académica.',
  },
  {
    titulo: '3. Minimización de Datos (Qué NO recolectamos)',
    texto:
      'SIGEA no rastrea la ubicación GPS en tiempo real, no captura datos biométricos ni realiza reconocimiento facial, no accede a la galería ni a archivos personales del dispositivo (la cámara se activa únicamente bajo demanda para leer códigos de barras o adjuntar evidencia fotográfica de fallas de hardware) y no comercializa ni cede datos a terceros.',
  },
  {
    titulo: '4. Infraestructura y Sub-procesadores Técnicos',
    texto:
      'El procesamiento se realiza en una base de datos relacional PostgreSQL, con servidor API REST y alojamiento web/móvil bajo canales cifrados.',
  },
  {
    titulo: '5. Seguridad y Conservación (Arquitectura Append-Only)',
    texto:
      'Las contraseñas se almacenan cifradas unidireccionalmente con el algoritmo bcrypt. El acceso está restringido mediante control de roles (RBAC: Aprendiz, Instructor, Administrador) y se conservan íntegros los registros históricos de trazabilidad para auditoría institucional.',
  },
  {
    titulo: '6. Derechos del Titular (ARCO) y Contacto',
    texto:
      'Todo aprendiz, instructor o funcionario puede ejercer sus derechos de conocer, actualizar, rectificar y consultar su historial personal ante el Administrador del Centro de Formación.',
  },
];

const SECCIONES_TERMINOS: SeccionLegal[] = [
  {
    titulo: '1. Aceptación y Objeto',
    texto:
      'El acceso y uso de SIGEA en los ambientes de formación implica la aceptación de las condiciones y responsabilidades descritas en este documento.',
  },
  {
    titulo: '2. Obligaciones por Rol',
    texto:
      'Aprendiz: escanear únicamente los activos físicos reales de su puesto de trabajo, verificar su estado inicial y final y reportar novedades verídicas, manteniendo la confidencialidad de sus credenciales. Instructor: supervisar el desarrollo de la clase activa, validar físicamente los equipos y registrar justificaciones veraces al autorizar cambios de puesto o cierres anticipados. Administrador: gestionar con diligencia el inventario, usuarios, programación académica y consultas de auditoría global.',
  },
  {
    titulo: '3. Prohibiciones y Propiedad Intelectual',
    texto:
      'Queda prohibida la suplantación de identidad, la manipulación de códigos de barras y los intentos de acceso no autorizado a los endpoints restringidos. Los derechos sobre el software e iconografía institucional pertenecen a SIGEA.',
  },
];

const SECCIONES_COOKIES: SeccionLegal[] = [
  {
    titulo: '1. Almacenamiento Técnico Estrictamente Necesario (Activo)',
    texto:
      'SIGEA utiliza únicamente almacenamiento local del navegador (localStorage) y almacenamiento seguro en dispositivo móvil para conservar el token de sesión (JWT), las preferencias de interfaz y la constancia de aceptación legal. Sin este almacenamiento el sistema no puede autenticar al usuario.',
  },
  {
    titulo: '2. Cookies Analíticas y de Rendimiento',
    texto: 'No se utilizan herramientas de analítica comercial ni rastreo de comportamiento de terceros.',
  },
  {
    titulo: '3. Cookies de Marketing y Publicidad',
    texto:
      'No se utilizan cookies publicitarias, redes de anuncios ni píxeles de seguimiento (Meta, Google Ads, TikTok).',
  },
];

interface LegalModalProps {
  /** Documento legal activo. `null` significa que el modal permanece cerrado. */
  tipo: TipoDocumentoLegal | null;
  onClose: () => void;
}

export function LegalModal({ tipo, onClose }: LegalModalProps) {
  const theme = useTheme();
  const [pestana, setPestana] = useState<TipoDocumentoLegal>(tipo ?? 'privacidad');

  if (!tipo) return null;

  const secciones =
    pestana === 'terminos'
      ? SECCIONES_TERMINOS
      : pestana === 'cookies'
        ? SECCIONES_COOKIES
        : SECCIONES_PRIVACIDAD;

  const titulo =
    pestana === 'terminos'
      ? 'Términos y Condiciones de Uso'
      : pestana === 'cookies'
        ? 'Política de Cookies y Almacenamiento Local'
        : 'Política de Privacidad y Tratamiento de Datos';

  const subtitulo =
    pestana === 'terminos'
      ? 'Acceso y uso responsable en ambientes de formación'
      : pestana === 'cookies'
        ? 'Almacenamiento técnico y privacidad de datos'
        : 'Ley 1581 de 2012 · Decreto 1377 de 2013';

  return (
    <Modal
      visible={Boolean(tipo)}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>Documento legal de SIGEA</Text>
            <Text style={styles.title}>{titulo}</Text>
            <Text style={styles.subtitle}>{subtitulo}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
            onPress={onClose}
            hitSlop={10}
            style={styles.closeButton}>
            <Ionicons name="close" size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          <View style={styles.tabs}>
            {TIPOS_DOCUMENTOS_LEGALES.map((tipo) => {
              const activo = pestana === tipo;
              const etiqueta =
                tipo === 'privacidad'
                  ? 'Política de Privacidad'
                  : tipo === 'terminos'
                    ? 'Términos'
                    : 'Cookies';

              return (
                <Pressable
                  key={tipo}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  onPress={() => setPestana(tipo)}
                  style={[styles.tab, activo ? styles.tabActivo : null]}>
                  <Text style={[styles.tabText, activo ? styles.tabTextActivo : null]}>{etiqueta}</Text>
                </Pressable>
              );
            })}
          </View>

          {secciones.map((seccion) => (
            <View
              key={seccion.titulo}
              style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: '#13223B' }]}>{seccion.titulo}</Text>
              <Text style={[styles.cardText, { color: '#0F172A' }]}>{seccion.texto}</Text>
            </View>
          ))}

          <Text style={[styles.fecha, { color: theme.textMuted }]}>
            Fecha de última actualización: {FECHA_ULTIMA_ACTUALIZACION}
          </Text>
        </ScrollView>

        <View
          style={[styles.footer, { backgroundColor: theme.backgroundElement, borderTopColor: theme.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar documento legal"
            onPress={onClose}
            style={styles.closeButtonFooter}>
            <Ionicons name="close" size={16} color="#13223B" />
            <Text style={styles.closeButtonText}>Cerrar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    backgroundColor: '#13223B',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    color: '#5EEAD4',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '600',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  body: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  tabs: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  tab: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActivo: {
    backgroundColor: '#13223B',
    borderColor: '#13223B',
  },
  tabText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  tabTextActivo: {
    color: '#FFFFFF',
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    gap: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cardText: {
    fontSize: 11,
    lineHeight: 17,
    fontWeight: '500',
  },
  fecha: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: Spacing.one,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  closeButtonFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  closeButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#13223B',
  },
});
