import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { normalizarRol, nombreCompleto, type Usuario } from '@/types';

interface AppHeaderProps {
  usuario: Usuario | null;
  onLogout: () => void;
}

function etiquetaRol(usuario: Usuario | null): string {
  const rol = normalizarRol(usuario?.rol);

  if (rol === 'instructor') return 'Instructor';
  if (rol === 'aprendiz') return 'Aprendiz';
  if (rol === 'administrador') return 'Administrador';
  return 'Usuario';
}

/**
 * Encabezado institucional compartido por los dashboards móviles.
 * Replica la barra superior y la sub-barra del Header del panel Web.
 */
export function AppHeader({ usuario, onLogout }: AppHeaderProps) {
  const theme = useTheme();

  return (
    <View style={[styles.header, { backgroundColor: theme.brand }]}>
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <View
            style={[
              styles.logoBox,
              {
                backgroundColor: theme.brandSoft,
                borderColor: theme.brandMuted,
              },
            ]}>
            <Image
              source={require('@/assets/images/logo-sigea.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <View style={styles.brandText}>
            <Text style={styles.brandName}>SIGEA</Text>
            <Text style={styles.brandCaption} numberOfLines={1}>
              Gestión de entornos y activos
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión"
          onPress={onLogout}
          hitSlop={8}
          style={({ pressed }) => [styles.logout, pressed && styles.logoutPressed]}>
          <Ionicons name="log-out-outline" size={17} color="#E2E8F0" />
          <Text style={styles.logoutText}>Cerrar Sesión</Text>
        </Pressable>
      </View>

      <View
        style={[
          styles.subBar,
          {
            backgroundColor: theme.brandSoft,
            borderTopColor: 'rgba(39, 78, 93, 0.6)',
          },
        ]}>
        <View style={styles.subLeft}>
          <Ionicons name="person-circle-outline" size={15} color="#94A3B8" />
          <Text style={styles.subName} numberOfLines={1}>
            {nombreCompleto(usuario)}
          </Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{etiquetaRol(usuario)}</Text>
          </View>
        </View>

        <View style={styles.jwt}>
          <View style={styles.jwtDot} />
          <Text style={styles.jwtText}>JWT activo</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 6,
    zIndex: 20,
  },
  topBar: {
    minHeight: 64,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexShrink: 1,
  },
  logoBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  brandText: {
    flexShrink: 1,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  brandCaption: {
    color: '#94A3B8',
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    paddingHorizontal: Spacing.two,
    paddingVertical: 7,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  logoutPressed: {
    backgroundColor: 'rgba(239,68,68,0.20)',
  },
  logoutText: {
    color: '#E2E8F0',
    fontSize: 10,
    fontWeight: '700',
  },
  subBar: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  subLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  subName: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  roleBadge: {
    backgroundColor: '#0D9488',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 0,
  },
  roleText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  jwt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  jwtDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  jwtText: {
    color: '#10B981',
    fontSize: 9,
    fontWeight: '800',
  },
});
