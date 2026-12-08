import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ALL_DISEASES } from '../../api/client';
import { DiagnosisCard } from '../../components/DiagnosisCard';
import { SeverityBadge } from '../../components/SeverityBadge';
import { COLORS, LAYOUT } from '../../config/constants';
import { useGarden } from '../../context/GardenContext';
import { RootStackParamList } from '../../types';
import {
  formatDateTimeVi,
  formatDateVi,
  getRemainingPhiDays,
} from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'PlotDetail'>;

export const PlotDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { plotId } = route.params;
  const { getPlotById, logSprayToPlot } = useGarden();
  const plot = getPlotById(plotId);

  const [activeTab, setActiveTab] = useState<'scans' | 'sprays'>('scans');
  const [sprayModalVisible, setSprayModalVisible] = useState(false);

  const [selectedDiseaseId, setSelectedDiseaseId] = useState('Late_blight');
  const [medicineName, setMedicineName] = useState(
    'Ridomil Gold 68WG (Metalaxyl-M + Mancozeb)'
  );
  const [dosage, setDosage] = useState('Pha 25g – 30g cho bình 20 lít nước');
  const [phiDays, setPhiDays] = useState('14');
  const [note, setNote] = useState('');

  if (!plot) {
    return (
      <View style={styles.missingWrap}>
        <Text style={styles.missingText}>Không tìm thấy thông tin luống cây.</Text>
      </View>
    );
  }

  const latestSpray = plot.sprayLogs[0];
  const remainingPhi = latestSpray
    ? getRemainingPhiDays(latestSpray.safeHarvestDate)
    : 0;

  const handleSelectDiseasePreset = (diseaseId: string) => {
    setSelectedDiseaseId(diseaseId);
    const info = ALL_DISEASES.find((d) => d.id === diseaseId);
    if (info) {
      setMedicineName(info.vietgap_protocol.primary_medicine);
      setDosage(info.vietgap_protocol.dosage);
      setPhiDays(String(info.vietgap_protocol.phi_days));
    }
  };

  const handleSaveSprayLog = async () => {
    if (!medicineName.trim()) {
      Alert.alert('Thiếu tên thuốc', 'Vui lòng nhập tên thuốc hoặc chế phẩm.');
      return;
    }

    const matchedDisease = ALL_DISEASES.find((d) => d.id === selectedDiseaseId);
    await logSprayToPlot(plot.id, {
      diseaseId: selectedDiseaseId,
      diseaseName: matchedDisease?.name_vi,
      medicineName,
      dosage: dosage || 'Theo hướng dẫn VietGAP',
      phiDays: Number(phiDays) || 0,
      note,
    });

    setNote('');
    setSprayModalVisible(false);
    setActiveTab('sprays');
    Alert.alert('Đã ghi nhận', 'Nhật ký phun thuốc VietGAP đã được lưu.');
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Plot Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.headerTop}>
            <View style={styles.titleWrap}>
              <Text style={styles.plotTitle}>{plot.name}</Text>
              <Text style={styles.plotSub}>
                {plot.variety} • Giai đoạn: {plot.growthStage}
              </Text>
            </View>
            <SeverityBadge value={plot.healthStatus} />
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="resize-outline" size={16} color={COLORS.primary} />
              <Text style={styles.metaText}>{plot.areaSqm} m²</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="leaf-outline" size={16} color={COLORS.primary} />
              <Text style={styles.metaText}>
                {plot.plantCount.toLocaleString('vi-VN')} cây
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons
                name="calendar-outline"
                size={16}
                color={COLORS.primary}
              />
              <Text style={styles.metaText}>
                Trồng {formatDateVi(plot.plantedDate)}
              </Text>
            </View>
          </View>
        </View>

        {/* Active PHI Safety Banner */}
        {latestSpray ? (
          <View
            style={[
              styles.phiCard,
              {
                backgroundColor:
                  remainingPhi > 0 ? COLORS.warningTint : COLORS.safeTint,
                borderColor: remainingPhi > 0 ? '#FFE0B2' : '#C8E6C9',
              },
            ]}
          >
            <Ionicons
              name={remainingPhi > 0 ? 'hourglass' : 'shield-checkmark'}
              size={22}
              color={remainingPhi > 0 ? COLORS.warning : COLORS.safe}
            />
            <View style={styles.phiTextWrap}>
              <Text style={styles.phiTitle}>
                {remainingPhi > 0
                  ? `Đang cách ly VietGAP: Còn ${remainingPhi} ngày`
                  : 'Đủ thời gian cách ly (An toàn thu hoạch)'}
              </Text>
              <Text style={styles.phiSub}>
                Thuốc gần nhất: {latestSpray.medicineName} • Ngày thu hoạch an
                toàn: {formatDateVi(latestSpray.safeHarvestDate)}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Action Bar */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.primaryAction}
            onPress={() => setSprayModalVisible(true)}
          >
            <Ionicons name="medkit-outline" size={18} color={COLORS.white} />
            <Text style={styles.primaryActionText}>Ghi nhận phun thuốc</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryAction}
            onPress={() =>
              navigation.navigate('MainTabs', { screen: 'ScanTab' } as never)
            }
          >
            <Ionicons name="camera-outline" size={18} color={COLORS.primary} />
            <Text style={styles.secondaryActionText}>Quét lá mới</Text>
          </TouchableOpacity>
        </View>

        {/* Segmented Switch */}
        <View style={styles.tabSwitch}>
          <TouchableOpacity
            style={[
              styles.switchItem,
              activeTab === 'scans' && styles.switchItemActive,
            ]}
            onPress={() => setActiveTab('scans')}
          >
            <Text
              style={[
                styles.switchText,
                activeTab === 'scans' && styles.switchTextActive,
              ]}
            >
              Lịch sử quét AI ({plot.scans.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.switchItem,
              activeTab === 'sprays' && styles.switchItemActive,
            ]}
            onPress={() => setActiveTab('sprays')}
          >
            <Text
              style={[
                styles.switchText,
                activeTab === 'sprays' && styles.switchTextActive,
              ]}
            >
              Nhật ký phun thuốc ({plot.sprayLogs.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Content List */}
        {activeTab === 'scans' ? (
          plot.scans.length > 0 ? (
            <View style={styles.listGap}>
              {plot.scans.map((scan) => (
                <DiagnosisCard
                  key={scan.id}
                  scan={scan}
                  onPress={() =>
                    navigation.navigate('ScanResult', { result: scan })
                  }
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="scan-outline" size={34} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>
                Chưa có bản ghi quét AI nào cho luống này.
              </Text>
            </View>
          )
        ) : plot.sprayLogs.length > 0 ? (
          <View style={styles.listGap}>
            {plot.sprayLogs.map((log) => {
              const rem = getRemainingPhiDays(log.safeHarvestDate);
              return (
                <View key={log.id} style={styles.sprayCard}>
                  <View style={styles.sprayTop}>
                    <Text style={styles.sprayMed}>{log.medicineName}</Text>
                    <View
                      style={[
                        styles.phiTag,
                        {
                          backgroundColor:
                            rem > 0 ? COLORS.warningTint : COLORS.safeTint,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.phiTagText,
                          { color: rem > 0 ? COLORS.warning : COLORS.safe },
                        ]}
                      >
                        PHI {log.phiDays} ngày
                      </Text>
                    </View>
                  </View>

                  {log.diseaseName ? (
                    <Text style={styles.sprayTarget}>
                      Mục tiêu: {log.diseaseName}
                    </Text>
                  ) : null}
                  <Text style={styles.sprayDetail}>Liều lượng: {log.dosage}</Text>
                  <Text style={styles.sprayDetail}>
                    Ngày phun: {formatDateTimeVi(log.sprayedAt)}
                  </Text>
                  <Text style={styles.spraySafe}>
                    Thu hoạch an toàn từ: {formatDateVi(log.safeHarvestDate)}
                  </Text>
                  {log.note ? (
                    <Text style={styles.sprayNote}>Ghi chú: {log.note}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Ionicons name="water-outline" size={34} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>
              Chưa có nhật ký phun thuốc nào cho luống này.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Log Spray Modal */}
      <Modal
        visible={sprayModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSprayModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ghi nhật ký phun thuốc VietGAP</Text>
              <TouchableOpacity onPress={() => setSprayModalVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.formGap}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.label}>Chọn nhanh theo bệnh VietGAP</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.presetChipsRow}
              >
                {ALL_DISEASES.filter((d) => d.id !== 'Tomato_healthy').map(
                  (d) => {
                    const active = selectedDiseaseId === d.id;
                    return (
                      <TouchableOpacity
                        key={d.id}
                        style={[
                          styles.presetChip,
                          active && styles.presetChipActive,
                        ]}
                        onPress={() => handleSelectDiseasePreset(d.id)}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            active && styles.presetChipTextActive,
                          ]}
                        >
                          {d.name_vi}
                        </Text>
                      </TouchableOpacity>
                    );
                  }
                )}
              </ScrollView>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Tên thuốc / Chế phẩm *</Text>
                <TextInput
                  style={styles.input}
                  value={medicineName}
                  onChangeText={setMedicineName}
                  placeholder="Ví dụ: Ridomil Gold 68WG"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Liều lượng pha</Text>
                <TextInput
                  style={styles.input}
                  value={dosage}
                  onChangeText={setDosage}
                  placeholder="Ví dụ: Pha 25g/bình 20 lít"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Thời gian cách ly PHI (ngày)</Text>
                <TextInput
                  style={styles.input}
                  value={phiDays}
                  onChangeText={setPhiDays}
                  keyboardType="numeric"
                  placeholder="7"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Ghi chú kỹ thuật</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={note}
                  onChangeText={setNote}
                  placeholder="Phun kỹ mặt dưới lá vào chiều mát..."
                  multiline
                />
              </View>

              <TouchableOpacity
                style={styles.saveSprayBtn}
                onPress={handleSaveSprayLog}
              >
                <Ionicons name="checkmark-circle" size={20} color={COLORS.white} />
                <Text style={styles.saveSprayBtnText}>Lưu nhật ký phun</Text>
              </TouchableOpacity>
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
    backgroundColor: COLORS.background,
  },
  content: {
    padding: LAYOUT.screenPadding,
    paddingBottom: 32,
    gap: 12,
  },
  missingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  missingText: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  headerCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    ...LAYOUT.cardShadow,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  titleWrap: {
    flex: 1,
  },
  plotTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  plotSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#EDF2ED',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  phiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    gap: 10,
  },
  phiTextWrap: {
    flex: 1,
  },
  phiTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  phiSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryAction: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    gap: 6,
    ...LAYOUT.cardShadow,
  },
  primaryActionText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '700',
  },
  secondaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    gap: 6,
  },
  secondaryActionText: {
    color: COLORS.primary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  tabSwitch: {
    flexDirection: 'row',
    backgroundColor: '#E5EDE5',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  switchItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  switchItemActive: {
    backgroundColor: COLORS.card,
    ...LAYOUT.cardShadow,
  },
  switchText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  switchTextActive: {
    color: COLORS.primary,
  },
  listGap: {
    gap: 10,
  },
  sprayCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    ...LAYOUT.cardShadow,
  },
  sprayTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 2,
  },
  sprayMed: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primary,
  },
  phiTag: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  phiTagText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  sprayTarget: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  sprayDetail: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  spraySafe: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.safe,
    marginTop: 2,
  },
  sprayNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontStyle: 'italic',
    marginTop: 2,
  },
  emptyBox: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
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
    maxHeight: '86%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  formGap: {
    gap: 11,
    paddingBottom: 22,
  },
  presetChipsRow: {
    gap: 8,
    paddingVertical: 4,
  },
  presetChip: {
    backgroundColor: '#F2F6F2',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  presetChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  presetChipTextActive: {
    color: COLORS.white,
  },
  fieldGroup: {
    gap: 5,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  input: {
    backgroundColor: '#F8FAF8',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 45,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  textArea: {
    height: 76,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  saveSprayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 48,
    gap: 8,
    marginTop: 4,
  },
  saveSprayBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
});
