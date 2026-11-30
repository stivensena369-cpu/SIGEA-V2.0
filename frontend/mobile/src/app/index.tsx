import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AprendizDashboard } from '@/components/aprendiz-dashboard';
import { InstructorDashboard } from '@/components/instructor-dashboard';
import { LoginScreen } from '@/components/login-screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { normalizarRol } from '@/types';

export default function IndexScreen() {
  const theme = useTheme();
  const { usuario, cargando } = useAuth();

  if (cargando) {
    return (
      <View style={[styles.loading, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.brand} size="large" />
        <ThemedText type="small" themeColor="textSecondary">
          Cargando sesión...
        </ThemedText>
      </View>
    );
  }

  if (!usuario) {
    return <LoginScreen />;
  }

  const rol = normalizarRol(usuario.rol);

  if (rol === 'instructor') {
    return <InstructorDashboard />;
  }

  if (rol === 'aprendiz') {
    return <AprendizDashboard />;
  }

  return <LoginScreen />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
});
