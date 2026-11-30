import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedbackBanner } from '@/components/feedback-banner';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { getErrorMessage } from '@/utils/format';

export function LoginScreen() {
  const theme = useTheme();
  const { login } = useAuth();

  const [documento, setDocumento] = useState('');
  const [password, setPassword] = useState('');
  const [errorDocumento, setErrorDocumento] = useState(false);
  const [errorPassword, setErrorPassword] = useState(false);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const passwordRef = useRef<TextInput>(null);

  const enviar = async () => {
    if (cargando) return;

    const documentoVacio = documento.trim().length === 0;
    const passwordVacio = password.length === 0;

    setErrorDocumento(documentoVacio);
    setErrorPassword(passwordVacio);
    setError('');

    if (documentoVacio || passwordVacio) {
      Alert.alert(
        'Campos obligatorios',
        'Ingresa tu documento y contraseña para continuar.',
      );
      return;
    }

    setCargando(true);

    try {
      await login(documento, password);
    } catch (err) {
      const mensaje = getErrorMessage(err);
      setError(mensaje);
      Alert.alert('No se pudo iniciar sesión', mensaje);
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.content}>
            <View style={styles.brandRow}>
              <View style={[styles.logo, { backgroundColor: theme.brand }]}>
                <Text style={[styles.logoText, { color: theme.brandText }]}>S</Text>
              </View>
              <View style={styles.brandText}>
                <Text style={[styles.brandName, { color: theme.text }]}>SIGEA</Text>
                <Text style={[styles.brandSubtitle, { color: theme.textSecondary }]}>
                  Sistema de Gestión de Ambientes
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              <View style={styles.cardHeader}>
                <Text style={[styles.title, { color: theme.text }]}>Iniciar sesión</Text>
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                  Ingresa con tu documento y contraseña institucional para registrar o
                  supervisar puestos de trabajo.
                </Text>
              </View>

              {error ? (
                <FeedbackBanner
                  tone="error"
                  message={error}
                  onClose={() => setError('')}
                />
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>Documento</Text>
                <TextInput
                  value={documento}
                  onChangeText={(valor) => {
                    setDocumento(valor);
                    if (errorDocumento) setErrorDocumento(false);
                  }}
                  placeholder="Número de documento"
                  placeholderTextColor={theme.placeholder}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  editable={!cargando}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.input,
                      borderColor: errorDocumento ? theme.danger : theme.border,
                      color: theme.text,
                    },
                  ]}
                />
                {errorDocumento ? (
                  <Text style={[styles.inputError, { color: theme.danger }]}>
                    Ingresa tu documento.
                  </Text>
                ) : null}
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>Contraseña</Text>
                <TextInput
                  ref={passwordRef}
                  value={password}
                  onChangeText={(valor) => {
                    setPassword(valor);
                    if (errorPassword) setErrorPassword(false);
                  }}
                  placeholder="Contraseña"
                  placeholderTextColor={theme.placeholder}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="go"
                  onSubmitEditing={() => void enviar()}
                  editable={!cargando}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.input,
                      borderColor: errorPassword ? theme.danger : theme.border,
                      color: theme.text,
                    },
                  ]}
                />
                {errorPassword ? (
                  <Text style={[styles.inputError, { color: theme.danger }]}>
                    Ingresa tu contraseña.
                  </Text>
                ) : null}
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: cargando, busy: cargando }}
                disabled={cargando}
                onPress={() => void enviar()}
                style={({ pressed }) => [
                  styles.submitButton,
                  { backgroundColor: theme.brand },
                  (pressed || cargando) && styles.submitButtonPressed,
                ]}>
                {cargando ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator color={theme.brandText} size="small" />
                    <Text style={[styles.submitText, { color: theme.brandText }]}>
                      Cargando...
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.submitText, { color: theme.brandText }]}>
                    Ingresar
                  </Text>
                )}
              </Pressable>

              <Text style={[styles.note, { color: theme.textSecondary }]}>
                Perfiles habilitados en móvil: aprendiz e instructor. El perfil
                administrador debe usar el Panel Web.
              </Text>
            </View>

            <Text style={[styles.footer, { color: theme.textSecondary }]}>
              SIGEA · Registro y supervisión de puestos de trabajo
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  keyboard: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.five,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 28,
    fontWeight: '900',
  },
  brandText: {
    flex: 1,
    gap: 2,
  },
  brandName: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1,
  },
  brandSubtitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  cardHeader: {
    gap: Spacing.one,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  field: {
    gap: Spacing.one,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 15,
    fontWeight: '600',
  },
  inputError: {
    fontSize: 11,
    fontWeight: '700',
  },
  submitButton: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.one,
  },
  submitButtonPressed: {
    opacity: 0.82,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  submitText: {
    fontSize: 15,
    fontWeight: '900',
  },
  note: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  footer: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
});
