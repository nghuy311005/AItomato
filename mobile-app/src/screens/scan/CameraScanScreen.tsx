import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  diagnoseTomatoLeaf,
  InvalidLeafImageError,
  SAMPLE_LEAF_PRESETS,
  SampleLeafPreset,
} from '../../api/diagnosisApi';
import { LeafPreview } from '../../components/DiagnosisCard';
import { LoadingOverlay } from '../../components/LoadingOverlay';
import { COLORS, LAYOUT } from '../../config/constants';
import { useGarden } from '../../context/GardenContext';
import { MainTabParamList, RootStackParamList } from '../../types';

type ScanNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'ScanTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export const CameraScanScreen: React.FC = () => {
  const navigation = useNavigation<ScanNavProp>();
  const insets = useSafeAreaInsets();
  const { recordScan } = useGarden();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [flashOn, setFlashOn] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [sampleModalVisible, setSampleModalVisible] = useState(false);

  const runDiagnosis = async (
    imageUri: string,
    preset?: SampleLeafPreset,
    cropCenterSquare = false
  ) => {
    setIsAnalyzing(true);
    try {
      const result = await diagnoseTomatoLeaf({
        imageUri,
        preset,
        cropCenterSquare,
      });
      await recordScan(result);
      navigation.navigate('ScanResult', { result });
    } catch (error) {
      if (error instanceof InvalidLeafImageError) {
        Alert.alert('Không nhận diện được lá cà chua', error.message);
      } else {
        Alert.alert(
          'Lỗi phân tích',
          'Không thể phân tích ảnh lá lúc này. Vui lòng thử lại.'
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCapturePhoto = async () => {
    if (!cameraRef.current) {
      setSampleModalVisible(true);
      return;
    }
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.9,
      });
      if (photo?.uri) {
        await runDiagnosis(photo.uri, undefined, true);
      }
    } catch {
      Alert.alert(
        'Camera không khả dụng',
        'Thiết bị giả lập chưa hỗ trợ chụp trực tiếp. Bạn có thể chọn ảnh từ thư viện hoặc dùng ảnh mẫu thử nghiệm.',
        [
          { text: 'Đóng', style: 'cancel' },
          {
            text: 'Dùng ảnh mẫu',
            onPress: () => setSampleModalVisible(true),
          },
        ]
      );
    }
  };

  const handlePickFromGallery = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Cần quyền thư viện ảnh',
          'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh lá cà chua.'
        );
        return;
      }

      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.85,
      });

      if (!picked.canceled && picked.assets[0]?.uri) {
        await runDiagnosis(picked.assets[0].uri);
      }
    } catch {
      Alert.alert(
        'Không mở được thư viện ảnh',
        'Vui lòng thử lại hoặc sử dụng Ảnh mẫu thử nghiệm.'
      );
    }
  };

  const handleSelectSample = async (preset: SampleLeafPreset) => {
    setSampleModalVisible(false);
    await runDiagnosis(preset.sampleUri, preset);
  };

  const hasCameraPermission = permission?.granted === true;

  return (
    <View style={styles.container}>
      <LoadingOverlay
        visible={isAnalyzing}
        message="Đang phân tích mô bệnh học bằng AI..."
      />

      {/* Camera Layer or Permission Fallback */}
      {hasCameraPermission ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          flash={flashOn ? 'on' : 'off'}
        />
      ) : (
        <View
          style={[
            styles.permissionFallbackContainer,
            {
              paddingTop: insets.top + 84,
              paddingBottom: Math.max(insets.bottom, 14) + 165,
            },
          ]}
        >
          <View style={styles.permissionFallback}>
            <View style={styles.fallbackIcon}>
              <Ionicons name="camera-outline" size={44} color={COLORS.primary} />
            </View>
            <Text style={styles.fallbackTitle}>
              {permission?.canAskAgain === false
                ? 'Quyền Camera đã bị tắt'
                : 'Cấp quyền Camera để chụp lá trực tiếp'}
            </Text>
            <Text style={styles.fallbackDesc}>
              Bạn vẫn có thể chọn ảnh từ thư viện hoặc dùng ảnh mẫu thử nghiệm ngay
              trên máy ảo.
            </Text>
            <TouchableOpacity
              style={styles.permissionBtn}
              onPress={requestPermission}
            >
              <Ionicons name="videocam" size={18} color={COLORS.white} />
              <Text style={styles.permissionBtnText}>Cho phép dùng Camera</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Leaf Framing Guide Overlay (Sibling View) */}
      {hasCameraPermission ? (
        <View style={styles.guideOverlay} pointerEvents="none">
          <View style={styles.guideFrame}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            <Ionicons
              name="leaf-outline"
              size={44}
              color="rgba(255,255,255,0.55)"
            />
            <Text style={styles.guideText}>
              Căn chỉnh vết bệnh vào giữa khung
            </Text>
          </View>
        </View>
      ) : null}

      {/* Top Header Overlay (Sibling View) */}
      <View style={[styles.topBarOverlay, { paddingTop: insets.top + 10 }]}>
        <View style={styles.topBarTextWrap}>
          <Text style={styles.screenTitle}>Quét AI Chẩn đoán Bệnh</Text>
          <Text style={styles.screenSubtitle}>
            Đưa lá cà chua vào giữa khung ngắm nơi đủ ánh sáng
          </Text>
        </View>
        {hasCameraPermission ? (
          <TouchableOpacity
            style={styles.flashBtn}
            onPress={() => setFlashOn((f) => !f)}
          >
            <Ionicons
              name={flashOn ? 'flash' : 'flash-off'}
              size={20}
              color={COLORS.white}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Bottom Controls Overlay (Sibling View) */}
      <View
        style={[
          styles.controlsOverlay,
          { paddingBottom: Math.max(insets.bottom, 12) + 6 },
        ]}
      >
        <View style={styles.secondaryActionsRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handlePickFromGallery}
            activeOpacity={0.85}
          >
            <Ionicons name="images-outline" size={20} color={COLORS.primary} />
            <Text style={styles.secondaryBtnText}>Chọn ảnh từ thư viện</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, styles.sampleBtn]}
            onPress={() => setSampleModalVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="flask-outline" size={20} color={COLORS.accent} />
            <Text style={styles.secondaryBtnText}>Dùng ảnh mẫu thử nghiệm</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.shutterRow}>
          <TouchableOpacity
            style={[
              styles.shutterOuter,
              !hasCameraPermission && styles.shutterDisabled,
            ]}
            onPress={handleCapturePhoto}
            activeOpacity={0.8}
          >
            <View style={styles.shutterInner}>
              <Ionicons name="scan" size={28} color={COLORS.white} />
            </View>
          </TouchableOpacity>
          <Text style={styles.shutterHint}>
            {hasCameraPermission
              ? 'Nhấn để chụp & phân tích lá'
              : 'Nhấn để quét bằng ảnh mẫu'}
          </Text>
        </View>
      </View>

      {/* Sample Leaf Preset Modal */}
      <Modal
        visible={sampleModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSampleModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Chọn ảnh mẫu thử nghiệm</Text>
                <Text style={styles.modalSub}>
                  Dùng kiểm thử nhanh luồng chẩn đoán AI & phác đồ VietGAP
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSampleModalVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.presetList}>
              {SAMPLE_LEAF_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset.id}
                  style={styles.presetCard}
                  onPress={() => handleSelectSample(preset)}
                  activeOpacity={0.85}
                >
                  <LeafPreview
                    imageUri={preset.sampleUri}
                    diseaseId={preset.diseaseId}
                    style={styles.presetThumb}
                    compact
                  />
                  <View style={styles.presetInfo}>
                    <Text style={styles.presetTitle}>{preset.title}</Text>
                    <Text style={styles.presetSubtitle}>{preset.subtitle}</Text>
                  </View>
                  <Ionicons
                    name="arrow-forward-circle"
                    size={24}
                    color={COLORS.primary}
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0E1F10',
  },
  topBarOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: 'rgba(14, 31, 16, 0.72)',
  },
  topBarTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.white,
  },
  screenSubtitle: {
    fontSize: 12.5,
    color: '#C8E6C9',
    marginTop: 2,
  },
  flashBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  guideOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 90,
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  guideFrame: {
    width: '74%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: '#66BB6A',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 12,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 12,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 12,
  },
  guideText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  permissionFallbackContainer: {
    flex: 1,
    paddingHorizontal: 14,
  },
  permissionFallback: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 10,
  },
  fallbackIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.softTint,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  fallbackTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  fallbackDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  permissionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    gap: 8,
    marginTop: 6,
  },
  permissionBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  controlsOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    paddingTop: 14,
    gap: 14,
    backgroundColor: 'rgba(14, 31, 16, 0.78)',
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 10,
    gap: 6,
  },
  sampleBtn: {
    backgroundColor: COLORS.softTint,
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
    flexShrink: 1,
  },
  shutterRow: {
    alignItems: 'center',
    gap: 6,
  },
  shutterOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shutterDisabled: {
    borderColor: '#A5D6A7',
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shutterHint: {
    fontSize: 12,
    color: '#D8F3DC',
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    maxHeight: '78%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modalSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  presetList: {
    gap: 10,
    paddingBottom: 18,
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7FAF7',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    ...LAYOUT.cardShadow,
  },
  presetThumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
  },
  presetInfo: {
    flex: 1,
    gap: 3,
  },
  presetTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  presetSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
