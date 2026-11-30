import { DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider } from '@/context/auth-context';

SplashScreen.preventAutoHideAsync();

/**
 * Tema de navegación alineado al panel Web. Se usa siempre la variante clara
 * para cumplir el requisito de modo claro fijo en la aplicación móvil.
 */
const SigeaLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: '#13223B',
    background: '#F1F5F9',
    card: '#FFFFFF',
    text: '#0F172A',
    border: '#E2E8F0',
    notification: '#0D9488',
  },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={SigeaLightTheme}>
      <AuthProvider>
        <AnimatedSplashOverlay />
        <Stack screenOptions={{ headerShown: false }} />
      </AuthProvider>
    </ThemeProvider>
  );
}
