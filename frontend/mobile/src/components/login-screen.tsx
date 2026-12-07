import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedbackBanner } from '@/components/feedback-banner';
import { LegalModal, type TipoDocumentoLegal } from '@/components/legal-modal';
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

  const passwordRef = useRef<TextInputInstance>(null);

  const [aceptoTerminos, setAceptoTerminos] = useState(false);
  const [aceptoPrivacidad, setAceptoPrivacidad] = useState(false);
  const [fechaAceptacionTerminos, setFechaAceptacionTerminos] = useState<string | null>(null);
  const [fechaAceptacionPrivacidad, setFechaAceptacionPrivacidad] = useState<string | null>(null);
  const [tipoLegal, setTipoLegal] = useState<TipoDocumentoLegal | null>(null);

  useEffect(() => {
    let montado = true;

    const restaurarAceptaciones = async () => {
      try {
        const [terminosGuardados, privacidadGuardados] = await Promise.all([
          AsyncStorage.getItem('sigea_aceptacion_termines'),
          AsyncStorage.getItem('sigea_aceptacion_privacidad'),
        ]);

        if (!montado) return;

        if (terminosGuardados) {
          setAceptoTerminos(true);
          setFechaAceptacionTerminos(terminosGuardados);
        }

        if (privacidadGuardados) {
          setAceptoPrivacidad(true);
          setFechaAceptacionPrivacidad(privacidadGuardados);
        }
      } catch {
        // Si AsyncStorage falla, se continúa sin aceptaciones previas.
      }
    };

    void restaurarAceptaciones();

    return () => {
      montado = false;
    };
  }, []);

  const enviar = async () => {
    if (cargando) return;

    const documentoVacio = documento.trim().length === 0;
    const passwordVacio = password.length === 0;

    setErrorDocumento(documentoVacio);
    setErrorPassword(passwordVacio);
    setError('');

    if (documentoVacio || passwordVacio) return;

    // Validación legal: se exige aceptar ambos documentos por separado.
    if (!aceptoTerminos || !aceptoPrivacidad) {
      setError(
        'Debes aceptar ambos documentos por separado para iniciar sesión: marca la casilla de Términos y Condiciones de Uso y la casilla de autorización del tratamiento de datos según la Política de Privacidad.',
      );
      return;
    }

    setCargando(true);

    try {
      await login(documento, password, { aceptoTerminos: true, aceptoPrivacidad: true, origen: 'MOBILE' });
      await Promise.all([
        AsyncStorage.setItem('sigea_aceptacion_termines', new Date().toISOString()),
        AsyncStorage.setItem('sigea_aceptacion_privacidad', new Date().toISOString()),
      ]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.content}>
            <View style={styles.brandHeader}>
              <Image
                source={require('@/assets/images/logo-sigea.png')}
                style={styles.logo}
                resizeMode="contain"
                accessibilityLabel="Logo oficial de SIGEA"
              />
              <Text style={[styles.title, { color: theme.brand }]}>SIGEA</Text>
              <Text style={[styles.subtitle, { color: theme.accent }]}>
                SISTEMA INTEGRAL DE GESTIÓN DE ENTORNOS Y ACTIVOS
              </Text>
              <Text style={[styles.description, { color: theme.textSecondary }]}>
                Control de sesiones de formación y trazabilidad de activos
                tecnológicos por código de barras
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              {error ? (
                <FeedbackBanner
                  tone="error"
                  message={error}
                  onClose={() => setError('')}
                />
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.slate700 }]}>
                  Número de Documento (Identificación)
                </Text>
                <TextInput
                  value={documento}
                  onChangeText={(valor) => {
                    setDocumento(valor);
                    if (errorDocumento) setErrorDocumento(false);
                  }}
                  placeholder="Ej. 1000000003"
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
                      borderColor: errorDocumento
                        ? theme.dangerBorder
                        : theme.inputBorder,
                      color: theme.text,
                    },
                    errorDocumento && { backgroundColor: '#FEF2F2' },
                  ]}
                />
                {errorDocumento ? (
                  <Text style={[styles.inputError, { color: theme.danger }]}>
                    El número de documento es obligatorio.
                  </Text>
                ) : null}
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.slate700 }]}>
                  Contraseña Institucional
                </Text>
                <TextInput
                  ref={passwordRef}
                  value={password}
                  onChangeText={(valor) => {
                    setPassword(valor);
                    if (errorPassword) setErrorPassword(false);
                  }}
                  placeholder="••••••••"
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
                      borderColor: errorPassword
                        ? theme.dangerBorder
                        : theme.inputBorder,
                      color: theme.text,
                    },
                    errorPassword && { backgroundColor: '#FEF2F2' },
                  ]}
                />
                {errorPassword ? (
                  <Text style={[styles.inputError, { color: theme.danger }]}>
                    La contraseña es obligatoria.
                  </Text>
                ) : null}
              </View>

              <View style={styles.legalChecks}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Casilla de aceptación de Términos y Condiciones de Uso"
                  accessibilityState={{ checked: aceptoTerminos }}
                  onPress={() => setAceptoTerminos((valor) => !valor)}
                  style={[
                    styles.legalCheckRow,
                    aceptoTerminos ? styles.legalCheckRowActivo : null,
                  ]}>
                  <View style={[styles.legalCheckBox, aceptoTerminos ? styles.legalCheckBoxActivo : null]}>
                    {aceptoTerminos ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
                  </View>
                  <Text style={[styles.legalCheckText, { color: theme.textSecondary }]}>
                    {'He leído y acepto los '}
                    {' '}
                    <Text
                      onPress={() => setTipoLegal('terminos')}
                      style={styles.legalCheckLink}>
                      Términos y Condiciones de Uso
                    </Text>
                  </Text>
                </Pressable>
                {aceptoTerminos && fechaAceptacionTerminos ? (
                  <Text style={[styles.legalCheckFecha, { color: theme.textMuted }]}>
                    Aceptación registrada el {fechaAceptacionTerminos}.
                  </Text>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Casilla de autorización del tratamiento de datos personales"
                  accessibilityState={{ checked: aceptoPrivacidad }}
                  onPress={() => setAceptoPrivacidad((valor) => !valor)}
                  style={[
                    styles.legalCheckRow,
                    aceptoPrivacidad ? styles.legalCheckRowActivo : null,
                  ]}>
                  <View style={[styles.legalCheckBox, aceptoPrivacidad ? styles.legalCheckBoxActivo : null]}>
                    {aceptoPrivacidad ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
                  </View>
                  <Text style={[styles.legalCheckText, { color: theme.textSecondary }]}>
                    {'Autorizo el tratamiento de mis datos personales según la '}
                    {' '}
                    <Text
                      onPress={() => setTipoLegal('privacidad')}
                      style={styles.legalCheckLink}>
                      Política de Privacidad
                    </Text>
                  </Text>
                </Pressable>
                {aceptoPrivacidad && fechaAceptacionPrivacidad ? (
                  <Text style={[styles.legalCheckFecha, { color: theme.textMuted }]}>
                    Aceptación registrada el {fechaAceptacionPrivacidad}.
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
                    <ActivityIndicator color="#34D399" size="small" />
                    <Text style={styles.submitText}>Cargando...</Text>
                  </View>
                ) : (
                  <View style={styles.loadingRow}>
                    <Text style={styles.submitText}>Ingresar al Sistema</Text>
                    <Ionicons name="arrow-forward" size={16} color="#34D399" />
                  </View>
                )}
              </Pressable>
            </View>

            <View
              style={[
                styles.infoCard,
                {
                  backgroundColor: 'rgba(255,255,255,0.75)',
                  borderColor: theme.border,
                },
              ]}>
              <View style={styles.infoTitleRow}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={15}
                  color={theme.accent}
                />
                <Text style={[styles.infoTitle, { color: theme.slate700 }]}>
                  Acceso conectado a la API y a PostgreSQL
                </Text>
              </View>
              <Text style={[styles.infoText, { color: theme.textSecondary }]}>
                Perfiles habilitados en móvil: aprendiz e instructor. El perfil
                administrador debe ingresar desde el Panel Web de SIGEA.
              </Text>
            </View>

            <View style={styles.legalLinks}>
              <Text style={[styles.legalLinksLabel, { color: theme.textMuted }]}>
                Documentos legales
              </Text>
              <View style={styles.legalLinksRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setTipoLegal('terminos')}>
                  <Text style={[styles.legalLink, { color: theme.brand }]}>Términos</Text>
                </Pressable>
                <Text style={[styles.legalLinksSeparator, { color: theme.borderStrong }]}>·</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setTipoLegal('privacidad')}>
                  <Text style={[styles.legalLink, { color: theme.brand }]}>Privacidad</Text>
                </Pressable>
                <Text style={[styles.legalLinksSeparator, { color: theme.borderStrong }]}>·</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setTipoLegal('cookies')}>
                  <Text style={[styles.legalLink, { color: theme.brand }]}>Cookies</Text>
                </Pressable>
              </View>
            </View>

            <Text style={[styles.footer, { color: theme.textMuted }]}>
              SIGEA · Registro y supervisión de puestos de trabajo
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LegalModal key={tipoLegal ?? 'privacidad'} tipo={tipoLegal} onClose={() => setTipoLegal(null)} />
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
  brandHeader: {
    alignItems: 'center',
    gap: 2,
  },
  logo: {
    width: 112,
    height: 112,
    marginBottom: Spacing.one,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 0.7,
    textAlign: 'center',
    textTransform: 'uppercase',
    maxWidth: 330,
    marginTop: 2,
  },
  description: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    maxWidth: 300,
    marginTop: Spacing.one,
  },
  card: {
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.three,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  field: {
    gap: 5,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Platform.OS === 'ios' ? 14 : 11,
    fontSize: 14,
    fontWeight: '600',
  },
  inputError: {
    fontSize: 10,
    fontWeight: '700',
  },
  submitButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.one,
    shadowColor: '#13223B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonPressed: {
    opacity: 0.86,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  infoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  infoTitle: {
    fontSize: 11,
    fontWeight: '800',
  },
  infoText: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '500',
  },
  footer: {
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'center',
  },
  legalChecks: {
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  legalCheckRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  legalCheckRowActivo: {},
  legalCheckBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  legalCheckBoxActivo: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  legalCheckContent: {
    flex: 1,
    gap: 2,
  },
  legalCheckText: {
    fontSize: 11,
    fontWeight: '600',
  },
  legalCheckLink: {
    fontSize: 11,
    fontWeight: '800',
    color: '#13223B',
    textDecorationLine: 'underline',
  },
  legalCheckFecha: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: -6,
  },
  legalLinks: {
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.two,
  },
  legalLinksLabel: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  legalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legalLink: {
    fontSize: 10,
    fontWeight: '800',
  },
  legalLinksSeparator: {
    fontSize: 9,
    fontWeight: '700',
  },
});
