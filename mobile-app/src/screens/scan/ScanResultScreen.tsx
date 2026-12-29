import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getDiseaseById } from '../../api/client';
import { LeafPreview } from '../../components/DiagnosisCard';
import { SeverityBadge } from '../../components/SeverityBadge';
import { COLORS, LAYOUT } from '../../config/constants';
import { useGarden } from '../../context/GardenContext';
import { RootStackParamList } from '../../types';
import { formatConfidence, formatDateTimeVi } from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'ScanResult'>;

export const ScanResultScreen: React.FC<Props> = ({ route, navigation }) => {
  const { result } = route.params;
  const { plots, saveScanToPlot } = useGarden();
  const [savedPlotId, setSavedPlotId] = useState<string | undefined>(
    result.plotId
  );
  const [savedPlotName, setSavedPlotName] = useState<string | undefined>(
    result.plotName
  );
  const [plotPickerVisible, setPlotPickerVisible] = useState(false);

  const disease = getDiseaseById(result.diseaseId);
  const { vietgap_protocol: proto } = disease;
  const isHealthy = disease.id === 'Tomato_healthy';

  const boxColor = isHealthy
    ? COLORS.safe
    : result.severity === 'Nặng'
    ? COLORS.danger
    : COLORS.warning;

  const handleSaveToPlot = async (plotId: string, plotName: string) => {
    await saveScanToPlot(plotId, result);
    setSavedPlotId(plotId);
    setSavedPlotName(plotName);
    setPlotPickerVisible(false);
    Alert.alert(
      'Đã lưu vào luống cây',
      `Kết quả "${disease.name_vi}" đã được lưu vào "${plotName}".`
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Image + Simulated Bounding Box Overlay */}
      <View style={styles.imageCard}>
        <View style={styles.imageFrame}>
          <LeafPreview
            imageUri={result.imageUri}
            diseaseId={result.diseaseId}
            style={styles.previewImage}
          />

          <View
            style={[
              styles.boundingBox,
              {
                left: `${result.boundingBox.x}%`,
                top: `${result.boundingBox.y}%`,
                width: `${result.boundingBox.width}%`,
                height: `${result.boundingBox.height}%`,
                borderColor: boxColor,
              },
            ]}
          >
            <View style={[styles.boxLabelPill, { backgroundColor: boxColor }]}>
              <Text style={styles.boxLabelText} numberOfLines={1}>
                {result.boundingBox.label}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.resultHeader}>
          <View style={styles.titleWrap}>
            <Text style={styles.diseaseTitle}>{disease.name_vi}</Text>
            <Text style={styles.diseaseSub}>
              {disease.name_en} • {formatDateTimeVi(result.timestamp)}
            </Text>
          </View>
          <View style={styles.confidenceBadge}>
            <Text style={styles.confidenceLabel}>Độ tin cậy</Text>
            <Text style={styles.confidenceValue}>
              {formatConfidence(result.confidence)}
            </Text>
          </View>
        </View>

        <View style={styles.metricsRow}>
          <SeverityBadge value={result.severity} prefix="Mức độ" />
          <View style={styles.areaPill}>
            <Ionicons name="analytics-outline" size={14} color={COLORS.primary} />
            <Text style={styles.areaText}>
              Vùng bệnh: {result.affectedAreaPercent.toFixed(1)}%
            </Text>
          </View>
        </View>

        {result.notes ? (
          <View style={styles.offlineNoticeBanner}>
            <Ionicons name="cloud-offline-outline" size={18} color={COLORS.warning} />
            <Text style={styles.offlineNoticeText}>{result.notes}</Text>
          </View>
        ) : null}

        {savedPlotName ? (
          <TouchableOpacity
            style={styles.savedBanner}
            onPress={() =>
              savedPlotId && navigation.navigate('PlotDetail', { plotId: savedPlotId })
            }
          >
            <Ionicons name="checkmark-circle" size={18} color={COLORS.safe} />
            <Text style={styles.savedBannerText}>
              Đã lưu vào: <Text style={{ fontWeight: '800' }}>{savedPlotName}</Text>
            </Text>
            <Ionicons name="chevron-forward" size={16} color={COLORS.safe} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* VietGAP Treatment Card */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleGroup}>
            <Ionicons name="medkit" size={20} color={COLORS.primary} />
            <Text style={styles.cardTitle}>Phác đồ xử lý VietGAP</Text>
          </View>
          <View style={styles.phiPill}>
            <Text style={styles.phiPillText}>
              PHI: {proto.phi_days} ngày
            </Text>
          </View>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.infoLabel}>Thuốc khuyến nghị</Text>
          <Text style={styles.infoPrimary}>{proto.primary_medicine}</Text>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.infoLabel}>Liều lượng pha (Bình 20 lít)</Text>
          <Text style={styles.infoBody}>{proto.dosage}</Text>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.infoLabel}>Hướng dẫn phun</Text>
          <Text style={styles.infoBody}>{proto.spraying_technique}</Text>
        </View>

        <View style={styles.infoBlock}>
          <Text style={styles.infoLabel}>Cách ly an toàn thu hoạch (PHI)</Text>
          <Text style={styles.infoBody}>{proto.phi_note}</Text>
        </View>

        <TouchableOpacity
          style={styles.detailButton}
          onPress={() =>
            navigation.navigate('DiseaseDetail', { diseaseId: disease.id })
          }
        >
          <Text style={styles.detailButtonText}>
            Xem đầy đủ triệu chứng & thuốc luân phiên
          </Text>
          <Ionicons name="arrow-forward" size={16} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsWrap}>
        <TouchableOpacity
          style={styles.savePlotBtn}
          onPress={() => setPlotPickerVisible(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="bookmark" size={20} color={COLORS.white} />
          <Text style={styles.savePlotBtnText}>
            {savedPlotId ? 'Lưu sang luống cây khác' : 'Lưu vào luống cây'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.rescanBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.85}
        >
          <Ionicons name="camera-outline" size={19} color={COLORS.primary} />
          <Text style={styles.rescanBtnText}>Quét lá khác</Text>
        </TouchableOpacity>
      </View>

      {/* Plot Picker Modal */}
      <Modal
        visible={plotPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPlotPickerVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chọn luống cây để lưu kết quả</Text>
              <TouchableOpacity onPress={() => setPlotPickerVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.plotList}>
              {plots.map((plot) => (
                <TouchableOpacity
                  key={plot.id}
                  style={styles.plotOption}
                  onPress={() => handleSaveToPlot(plot.id, plot.name)}
                >
                  <View style={styles.plotIcon}>
                    <Ionicons name="leaf" size={20} color={COLORS.primary} />
                  </View>
                  <View style={styles.plotInfo}>
                    <Text style={styles.plotName}>{plot.name}</Text>
                    <Text style={styles.plotMeta}>
                      {plot.variety} • {plot.plantCount} cây • {plot.areaSqm}m²
                    </Text>
                  </View>
                  <SeverityBadge value={plot.healthStatus} size="sm" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: LAYOUT.screenPadding,
    paddingBottom: 32,
    gap: 14,
  },
  imageCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    ...LAYOUT.cardShadow,
  },
  imageFrame: {
    width: '100%',
    height: 230,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E9F2EA',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  boundingBox: {
    position: 'absolute',
    borderWidth: 2.5,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  boxLabelPill: {
    position: 'absolute',
    top: -22,
    left: -2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    maxWidth: 210,
  },
  boxLabelText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleWrap: {
    flex: 1,
  },
  diseaseTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  diseaseSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  confidenceBadge: {
    backgroundColor: COLORS.softTint,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: 'center',
  },
  confidenceLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  confidenceValue: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.primary,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  areaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5F8F5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  areaText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.safeTint,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  offlineNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warningTint,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  offlineNoticeText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.warning,
  },
  savedBannerText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.primary,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    ...LAYOUT.cardShadow,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  phiPill: {
    backgroundColor: COLORS.warningTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  phiPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.warning,
  },
  infoBlock: {
    backgroundColor: '#F8FAF8',
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  infoLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  infoPrimary: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primary,
  },
  infoBody: {
    fontSize: 13.5,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  detailButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.softTint,
    borderRadius: 10,
    paddingVertical: 11,
    gap: 6,
  },
  detailButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  actionsWrap: {
    gap: 10,
  },
  savePlotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    gap: 8,
    ...LAYOUT.cardShadow,
  },
  savePlotBtnText: {
    color: COLORS.white,
    fontSize: 15.5,
    fontWeight: '800',
  },
  rescanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 13,
    gap: 8,
  },
  rescanBtnText: {
    color: COLORS.primary,
    fontSize: 14.5,
    fontWeight: '700',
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
    maxHeight: '72%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  plotList: {
    gap: 10,
    paddingBottom: 20,
  },
  plotOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7FAF7',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  plotIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.softTint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  plotInfo: {
    flex: 1,
    gap: 2,
  },
  plotName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  plotMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
