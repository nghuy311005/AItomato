import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ALL_DISEASES } from '../../api/client';
import { SeverityBadge } from '../../components/SeverityBadge';
import { COLORS, LAYOUT } from '../../config/constants';
import {
  DiseaseCategory,
  DiseaseInfo,
  MainTabParamList,
  RootStackParamList,
} from '../../types';

type LibraryNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'LibraryTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const CATEGORIES: ('Tất cả' | DiseaseCategory)[] = [
  'Tất cả',
  'Nấm bệnh',
  'Vi khuẩn',
  'Côn trùng',
  'Virus',
  'Khỏe mạnh',
];

export const LibraryScreen: React.FC = () => {
  const navigation = useNavigation<LibraryNavProp>();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    'Tất cả' | DiseaseCategory
  >('Tất cả');

  const filteredDiseases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_DISEASES.filter((item) => {
      const matchCategory =
        selectedCategory === 'Tất cả' || item.category === selectedCategory;
      if (!matchCategory) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.name_vi.toLowerCase().includes(q) ||
        item.name_en.toLowerCase().includes(q) ||
        item.pathogen.toLowerCase().includes(q) ||
        item.vietgap_protocol.primary_medicine.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  const renderDiseaseItem = ({ item }: { item: DiseaseInfo }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() =>
        navigation.navigate('DiseaseDetail', { diseaseId: item.id })
      }
      activeOpacity={0.85}
    >
      <View style={styles.cardTopRow}>
        <View style={styles.categoryChip}>
          <Text style={styles.categoryChipText}>{item.category}</Text>
        </View>
        <SeverityBadge value={item.risk_level} size="sm" />
      </View>

      <Text style={styles.diseaseName}>{item.name_vi}</Text>
      <Text style={styles.pathogenText} numberOfLines={1}>
        {item.name_en} • {item.pathogen}
      </Text>

      <View style={styles.medicineBox}>
        <View style={styles.medicineRow}>
          <Ionicons name="medkit-outline" size={15} color={COLORS.primary} />
          <Text style={styles.medicineText} numberOfLines={1}>
            {item.vietgap_protocol.primary_medicine}
          </Text>
        </View>
        <View style={styles.phiRow}>
          <Ionicons name="time-outline" size={14} color={COLORS.warning} />
          <Text style={styles.phiText}>
            Cách ly (PHI): {item.vietgap_protocol.phi_days} ngày
          </Text>
          <View style={styles.spacer} />
          <Text style={styles.detailLink}>Xem phác đồ</Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.primary} />
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Thư viện Bệnh & Thuốc VietGAP</Text>
        <Text style={styles.subtitle}>
          Tra cứu 10 trạng thái lá cà chua, liều lượng bình 20L & ngày cách ly
        </Text>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={19} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Tìm tên bệnh, tác nhân hoặc tên thuốc..."
            placeholderTextColor={COLORS.textMuted}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={19} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <TouchableOpacity
                key={category}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setSelectedCategory(category)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {category}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredDiseases}
        keyExtractor={(item) => item.id}
        renderItem={renderDiseaseItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="search-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Không tìm thấy bệnh phù hợp</Text>
            <Text style={styles.emptySub}>
              Thử từ khóa khác như "Mốc sương", "Nhện đỏ", "Ridomil" hoặc chọn Tất cả.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: LAYOUT.screenPadding,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: -6,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
    ...LAYOUT.cardShadow,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: COLORS.white,
  },
  listContent: {
    padding: LAYOUT.screenPadding,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: LAYOUT.cardRadius,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
    ...LAYOUT.cardShadow,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryChip: {
    backgroundColor: COLORS.softTint,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  categoryChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  diseaseName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  pathogenText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  medicineBox: {
    marginTop: 6,
    backgroundColor: '#F7FAF7',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  medicineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  medicineText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  phiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  phiText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.warning,
  },
  spacer: {
    flex: 1,
  },
  detailLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
});
