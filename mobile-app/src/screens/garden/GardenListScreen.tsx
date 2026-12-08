import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SeverityBadge } from '../../components/SeverityBadge';
import { COLORS, LAYOUT } from '../../config/constants';
import { useGarden } from '../../context/GardenContext';
import { GardenPlot, MainTabParamList, RootStackParamList } from '../../types';
import { formatDateVi, getRemainingPhiDays } from '../../utils/formatters';

type GardenNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'GardenTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export const GardenListScreen: React.FC = () => {
  const navigation = useNavigation<GardenNavProp>();
  const { plots, addPlot } = useGarden();
  const [modalVisible, setModalVisible] = useState(false);

  const [name, setName] = useState('');
  const [variety, setVariety] = useState('Cà chua Beef');
  const [areaSqm, setAreaSqm] = useState('250');
  const [plantCount, setPlantCount] = useState('600');
  const [growthStage, setGrowthStage] = useState('Sinh trưởng thân lá');

  const handleCreatePlot = async () => {
    if (!name.trim()) {
      Alert.alert('Thiếu tên luống', 'Vui lòng nhập tên luống hoặc nhà kính.');
      return;
    }

    await addPlot({
      name,
      variety,
      areaSqm: Number(areaSqm) || 200,
      plantCount: Number(plantCount) || 500,
      growthStage,
    });

    setName('');
    setVariety('Cà chua Beef');
    setAreaSqm('250');
    setPlantCount('600');
    setGrowthStage('Sinh trưởng thân lá');
    setModalVisible(false);
  };

  const renderPlotCard = ({ item }: { item: GardenPlot }) => {
    const latestSpray = item.sprayLogs[0];
    const remainingPhi = latestSpray
      ? getRemainingPhiDays(latestSpray.safeHarvestDate)
      : 0;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('PlotDetail', { plotId: item.id })}
        activeOpacity={0.85}
      >
        <View style={styles.cardTop}>
          <View style={styles.titleRow}>
            <View style={styles.plotIcon}>
              <Ionicons name="leaf" size={20} color={COLORS.primary} />
            </View>
            <View style={styles.titleTextWrap}>
              <Text style={styles.plotTitle}>{item.name}</Text>
              <Text style={styles.plotVariety}>{item.variety}</Text>
            </View>
          </View>
          <SeverityBadge value={item.healthStatus} size="sm" />
        </View>

        <View style={styles.statsGrid}>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{item.areaSqm} m²</Text>
            <Text style={styles.statLabel}>Diện tích</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>
              {item.plantCount.toLocaleString('vi-VN')}
            </Text>
            <Text style={styles.statLabel}>Số gốc</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{item.scans.length}</Text>
            <Text style={styles.statLabel}>Lần quét AI</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{item.sprayLogs.length}</Text>
            <Text style={styles.statLabel}>Lần phun</Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.stageTag}>
            <Ionicons name="sparkles-outline" size={13} color={COLORS.accent} />
            <Text style={styles.stageText}>{item.growthStage}</Text>
          </View>

          {remainingPhi > 0 ? (
            <View style={styles.phiWarning}>
              <Ionicons name="time" size={13} color={COLORS.warning} />
              <Text style={styles.phiWarningText}>
                Còn {remainingPhi} ngày cách ly
              </Text>
            </View>
          ) : (
            <Text style={styles.plantedDate}>
              Trồng: {formatDateVi(item.plantedDate)}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.screenTitle}>Quản lý Vườn cây</Text>
          <Text style={styles.screenSub}>
            Theo dõi sức khỏe luống trồng & nhật ký cách ly VietGAP
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={20} color={COLORS.white} />
          <Text style={styles.addBtnText}>Thêm luống</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={plots}
        keyExtractor={(item) => item.id}
        renderItem={renderPlotCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* Add Plot Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Thêm luống / nhà kính mới</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Tên luống / Nhà kính *</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Ví dụ: Nhà kính C - Cà chua Rita"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Giống cà chua</Text>
                <TextInput
                  style={styles.input}
                  value={variety}
                  onChangeText={setVariety}
                  placeholder="Ví dụ: Cà chua Beef / Cà chua Bi"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>

              <View style={styles.rowInputs}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Diện tích (m²)</Text>
                  <TextInput
                    style={styles.input}
                    value={areaSqm}
                    onChangeText={setAreaSqm}
                    keyboardType="numeric"
                    placeholder="250"
                    placeholderTextColor={COLORS.textMuted}
                  />
                </View>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Số lượng cây</Text>
                  <TextInput
                    style={styles.input}
                    value={plantCount}
                    onChangeText={setPlantCount}
                    keyboardType="numeric"
                    placeholder="600"
                    placeholderTextColor={COLORS.textMuted}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Giai đoạn sinh trưởng</Text>
                <TextInput
                  style={styles.input}
                  value={growthStage}
                  onChangeText={setGrowthStage}
                  placeholder="Ví dụ: Ra hoa rộ / Đậu quả"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleCreatePlot}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark-circle" size={20} color={COLORS.white} />
                <Text style={styles.submitBtnText}>Lưu luống cây</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: LAYOUT.screenPadding,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  headerLeft: {
    flex: 1,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  screenSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
    gap: 4,
    ...LAYOUT.cardShadow,
  },
  addBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    padding: LAYOUT.screenPadding,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    ...LAYOUT.cardShadow,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  plotIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.softTint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleTextWrap: {
    flex: 1,
  },
  plotTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  plotVariety: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    backgroundColor: '#F7FAF7',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  stageTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.softTint,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stageText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  phiWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.warningTint,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  phiWarningText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.warning,
  },
  plantedDate: {
    fontSize: 12,
    color: COLORS.textMuted,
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
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  formContent: {
    gap: 12,
    paddingBottom: 20,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  fieldGroup: {
    gap: 6,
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
    height: 46,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 50,
    gap: 8,
    marginTop: 6,
  },
  submitBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
});
