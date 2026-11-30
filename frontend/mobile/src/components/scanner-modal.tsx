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
                    <Text style={styles.closeText}>✕</Text>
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
                      <Text style={styles.lockedText}>
                        Código detectado · espera 2 segundos
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.frameHint}>
                      Ubica el código dentro del recuadro
                    </Text>
                  )}
                </View>

                <View style={styles.bottomBar}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setTorch((valor) => !valor)}
                    style={[styles.torchButton, torch && styles.torchButtonActive]}>
                    <Text style={styles.torchText}>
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
          <SafeAreaView style={[styles.permissionSafe, { backgroundColor: theme.background }]}>
            <View
              style={[
                styles.permissionCard,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              <Text style={[styles.permissionTitle, { color: theme.text }]}>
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
                  <Text style={[styles.permissionButtonText, { color: theme.brandText }]}>
                    {permission.canAskAgain === false ? 'Abrir ajustes' : 'Permitir cámara'}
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
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  topBarText: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    color: '#A7F3D0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  closeText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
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
    borderColor: '#34D399',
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
  frameHint: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  lockedBox: {
    backgroundColor: 'rgba(5,150,105,0.92)',
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  lockedText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  errorBox: {
    backgroundColor: 'rgba(185,28,28,0.92)',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomBar: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    gap: Spacing.two,
  },
  torchButton: {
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
    fontSize: 12,
    fontWeight: '800',
  },
  bottomHint: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 10,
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
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  permissionButton: {
    width: '100%',
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  permissionButtonText: {
    fontSize: 14,
    fontWeight: '800',
  },
  cancelButton: {
    paddingVertical: Spacing.one,
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
