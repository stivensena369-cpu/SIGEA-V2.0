import { Ionicons } from '@expo/vector-icons';
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
  type BarcodeType,
} from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const TIPOS_CODIGO: BarcodeType[] = [
  'qr',
  'ean13',
  'ean8',
  'code128',
  'code39',
  'code93',
  'itf14',
  'codabar',
  'upc_a',
  'upc_e',
  'pdf417',
  'datamatrix',
  'aztec',
];

const BLOQUEO_MS = 2000;

interface ScannerModalProps {
  visible: boolean;
  etiqueta: string;
  onClose: () => void;
  onScan: (codigo: string) => void;
}

export function ScannerModal({ visible, etiqueta, onClose, onScan }: ScannerModalProps) {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [bloqueado, setBloqueado] = useState(false);
  const [torch, setTorch] = useState(false);
  const [errorCamara, setErrorCamara] = useState('');
  const bloqueadoRef = useRef(false);
  const temporizadorRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) {
      bloqueadoRef.current = false;
      setBloqueado(false);
      setTorch(false);
      setErrorCamara('');
    }

    return () => {
      if (temporizadorRef.current) {
        clearTimeout(temporizadorRef.current);
        temporizadorRef.current = null;
      }
    };
  }, [visible]);

  const manejarCodigo = (resultado: BarcodeScanningResult) => {
    if (bloqueadoRef.current) return;

    const codigo = resultado.data?.trim();
    if (!codigo) return;

    bloqueadoRef.current = true;
    setBloqueado(true);
    onScan(codigo);

    temporizadorRef.current = setTimeout(() => {
      bloqueadoRef.current = false;
      setBloqueado(false);
    }, BLOQUEO_MS);
  };

  const solicitarPermiso = () => {
    if (permission?.canAskAgain === false) {
      void Linking.openSettings();
      return;
    }

    void requestPermission();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.container}>
        {permission?.granted ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torch}
              barcodeScannerSettings={{ barcodeTypes: TIPOS_CODIGO }}
              onBarcodeScanned={bloqueado ? undefined : manejarCodigo}
              onMountError={(evento) => setErrorCamara(evento.message)}
            />

            <View style={styles.overlay} pointerEvents="box-none">
              <SafeAreaView style={styles.safeOverlay} pointerEvents="box-none">
                <View style={styles.topBar}>
                  <View style={styles.topBarText}>
                    <Text style={styles.eyebrow}>Escanear {etiqueta}</Text>
                    <Text style={styles.title}>Apunta al código de barras</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar escáner"
                    onPress={onClose}
                    hitSlop={10}
                    style={styles.closeButton}>
                    <Ionicons name="close" size={19} color="#FFFFFF" />
                  </Pressable>
                </View>

                <View style={styles.frameArea} pointerEvents="none">
                  <View style={styles.frame}>
                    <View style={[styles.corner, styles.cornerTopLeft]} />
                    <View style={[styles.corner, styles.cornerTopRight]} />
                    <View style={[styles.corner, styles.cornerBottomLeft]} />
                    <View style={[styles.corner, styles.cornerBottomRight]} />
                  </View>

                  {errorCamara ? (
                    <View style={styles.errorBox}>
                      <Text style={styles.errorText}>{errorCamara}</Text>
                    </View>
                  ) : bloqueado ? (
                    <View style={styles.lockedBox}>
                      <Ionicons name="checkmark-circle" size={15} color="#FFFFFF" />
                      <Text style={styles.lockedText}>
                        Código detectado · espera 2 segundos
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.hintPill}>
                      <Ionicons name="scan-outline" size={14} color="#A7F3D0" />
                      <Text style={styles.frameHint}>
                        Ubica el código dentro del recuadro
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.bottomBar}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setTorch((valor) => !valor)}
                    style={[
                      styles.torchButton,
                      torch && styles.torchButtonActive,
                    ]}>
                    <Ionicons
                      name={torch ? 'flash' : 'flash-outline'}
                      size={14}
                      color={torch ? '#13223B' : '#FFFFFF'}
                    />
                    <Text
                      style={[
                        styles.torchText,
                        torch && styles.torchTextActive,
                      ]}>
                      {torch ? 'Linterna activa' : 'Activar linterna'}
                    </Text>
                  </Pressable>
                  <Text style={styles.bottomHint}>
                    La lectura se bloquea 2 s para evitar códigos repetidos.
                  </Text>
                </View>
              </SafeAreaView>
            </View>
          </>
        ) : (
          <SafeAreaView
            style={[styles.permissionSafe, { backgroundColor: theme.background }]}>
            <View
              style={[
                styles.permissionCard,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              <View
                style={[
                  styles.permissionIcon,
                  { backgroundColor: theme.accentSoft },
                ]}>
                <Ionicons
                  name="camera-outline"
                  size={30}
                  color={theme.accentDark}
                />
              </View>
              <Text style={[styles.permissionTitle, { color: theme.brand }]}>
                Permiso de cámara requerido
              </Text>
              <Text style={[styles.permissionText, { color: theme.textSecondary }]}>
                SIGEA necesita la cámara para leer el código de barras del{' '}
                {etiqueta.toLowerCase()} y vincularlo a tu puesto.
              </Text>

              {permission === null ? (
                <ActivityIndicator color={theme.brand} />
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={solicitarPermiso}
                  style={[styles.permissionButton, { backgroundColor: theme.brand }]}>
                  <Ionicons name="camera" size={16} color="#FFFFFF" />
                  <Text style={styles.permissionButtonText}>
                    {permission.canAskAgain === false
                      ? 'Abrir ajustes'
                      : 'Permitir cámara'}
                  </Text>
                </Pressable>
              )}

              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                style={styles.cancelButton}>
                <Text style={[styles.cancelText, { color: theme.textSecondary }]}>
                  Cancelar
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  safeOverlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    backgroundColor: 'rgba(19,34,59,0.94)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(39,78,93,0.8)',
  },
  topBarText: {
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
    fontSize: 17,
    fontWeight: '900',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  frameArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  frame: {
    width: '100%',
    maxWidth: 320,
    aspectRatio: 1.4,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  corner: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderColor: '#10B981',
  },
  cornerTopLeft: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 16,
  },
  cornerTopRight: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 16,
  },
  cornerBottomLeft: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 16,
  },
  cornerBottomRight: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 16,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(19,34,59,0.72)',
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: 7,
  },
  frameHint: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  lockedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16,185,129,0.95)',
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  lockedText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  errorBox: {
    backgroundColor: 'rgba(185,28,28,0.94)',
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomBar: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    backgroundColor: 'rgba(19,34,59,0.94)',
    alignItems: 'center',
    gap: Spacing.two,
    borderTopWidth: 1,
    borderTopColor: 'rgba(39,78,93,0.8)',
  },
  torchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    borderRadius: 999,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  torchButtonActive: {
    backgroundColor: '#FBBF24',
    borderColor: '#FBBF24',
  },
  torchText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  torchTextActive: {
    color: '#13223B',
  },
  bottomHint: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 9,
    textAlign: 'center',
  },
  permissionSafe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  permissionCard: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: Spacing.four,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
  },
  permissionIcon: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '500',
  },
  permissionButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    paddingVertical: 13,
  },
  permissionButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  cancelButton: {
    paddingVertical: Spacing.one,
  },
  cancelText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
