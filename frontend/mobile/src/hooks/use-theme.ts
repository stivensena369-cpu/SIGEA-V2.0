import { Colors } from '@/constants/theme';

/**
 * SIGEA móvil mantiene el modo claro fijo. El hook se conserva para que todos
 * los componentes compartan la misma paleta institucional.
 */
export function useTheme() {
  return Colors.light;
}
