import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ALL_DISEASES } from '../../api/client';
import { DEFAULT_WEATHER_ALERT, fetchWeatherAlert } from '../../api/weatherApi';
import { DiagnosisCard } from '../../components/DiagnosisCard';
import { SeverityBadge } from '../../components/SeverityBadge';
import { WeatherAlertCard } from '../../components/WeatherAlertCard';
import { APP_CONFIG, COLORS, LAYOUT } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useGarden } from '../../context/GardenContext';
import {
  MainTabParamList,
  RootStackParamList,
  WeatherAlertData,
} from '../../types';

type HomeNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'HomeTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const TOP_DISEASE_IDS = [
  'Late_blight',
  'Early_blight',
  'Bacterial_spot',
  'Spider_mites',
  'Tomato_Yellow_Leaf_Curl_Virus',
];

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<HomeNavProp>();
  const { user, logout } = useAuth();
  const { plots, recentScans } = useGarden();
  const [weather, setWeather] = useState<WeatherAlertData>(
    DEFAULT_WEATHER_ALERT
  );
  const [isRefreshingWeather, setIsRefreshingWeather] = useState(false);

  const handleRefreshWeather = useCallback(async () => {
    setIsRefreshingWeather(true);
    const updated = await fetchWeatherAlert(
      user?.location || APP_CONFIG.defaultLocation
    );
    setWeather(updated);
    setIsRefreshingWeather(false);
  }, [user?.location]);

  useEffect(() => {
    void handleRefreshWeather();
  }, [handleRefreshWeather]);

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có muốn thoát khỏi phiên làm việc hiện tại?', [
      { text: 'Ở lại', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const totalPlants = plots.reduce((sum, p) => sum + p.plantCount, 0);
  const alertPlots = plots.filter((p) => p.healthStatus !== 'Khỏe mạnh').length;
  const topDiseases = ALL_DISEASES.filter((d) =>
    TOP_DISEASE_IDS.includes(d.id)
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Greeting Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.greetingText}>
              Xin chào, {user?.name ?? 'Chủ vườn'} 👋
            </Text>
            <View style={styles.farmBadge}>
              <Ionicons name="leaf" size={14} color={COLORS.primary} />
              <Text style={styles.farmText} numberOfLines={1}>
                {user?.farmName ?? 'Trang trại VietGAP'} •{' '}
                {user?.location ?? APP_CONFIG.defaultLocation}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={handleLogout}
            accessibilityLabel="Đăng xuất"
          >
            <Ionicons name="log-out-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        {/* Weather & Fungal Risk Alert */}
        <WeatherAlertCard
          weather={weather}
          isRefreshing={isRefreshingWeather}
          onRefresh={handleRefreshWeather}
          onPressDisease={(diseaseId) =>
            navigation.navigate('DiseaseDetail', { diseaseId })
          }
        />

        {/* Farm Health Summary */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Tổng quan sức khỏe vườn</Text>
          <TouchableOpacity onPress={() => navigation.navigate('GardenTab')}>
            <Text style={styles.sectionLink}>Xem tất cả</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <View style={[styles.summaryIcon, { backgroundColor: COLORS.softTint }]}>
              <Ionicons name="grid" size={18} color={COLORS.primary} />
            </View>
            <Text style={styles.summaryValue}>{plots.length}</Text>
            <Text style={styles.summaryLabel}>Luống đang trồng</Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={[styles.summaryIcon, { backgroundColor: '#E3F2FD' }]}>
              <Ionicons name="nutrition" size={18} color="#1565C0" />
            </View>
            <Text style={styles.summaryValue}>
              {totalPlants.toLocaleString('vi-VN')}
            </Text>
            <Text style={styles.summaryLabel}>Tổng số gốc cây</Text>
          </View>

          <View style={styles.summaryCard}>
            <View
              style={[
                styles.summaryIcon,
                {
                  backgroundColor:
                    alertPlots > 0 ? COLORS.warningTint : COLORS.safeTint,
                },
              ]}
            >
              <Ionicons
                name={alertPlots > 0 ? 'alert-circle' : 'checkmark-circle'}
                size={18}
                color={alertPlots > 0 ? COLORS.warning : COLORS.safe}
              />
            </View>
            <Text
              style={[
                styles.summaryValue,
                { color: alertPlots > 0 ? COLORS.warning : COLORS.safe },
              ]}
            >
              {alertPlots}
            </Text>
            <Text style={styles.summaryLabel}>Luống cần theo dõi</Text>
          </View>
        </View>

        {/* Quick AI Scan Banner */}
        <TouchableOpacity
          style={styles.scanBanner}
          onPress={() => navigation.navigate('ScanTab')}
          activeOpacity={0.88}
        >
          <View style={styles.scanBannerIcon}>
            <Ionicons name="camera" size={26} color={COLORS.white} />
          </View>
          <View style={styles.scanBannerTextWrap}>
            <Text style={styles.scanBannerTitle}>
              Quét lá chẩn đoán bệnh bằng AI
            </Text>
            <Text style={styles.scanBannerSub}>
              Nhận diện 10 bệnh cà chua & đề xuất thuốc VietGAP trong 1 giây
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={COLORS.white} />
        </TouchableOpacity>

        {/* Top Diseases Quick Access */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Bệnh thường gặp mùa này</Text>
          <TouchableOpacity onPress={() => navigation.navigate('LibraryTab')}>
            <Text style={styles.sectionLink}>Thư viện (10)</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
        >
          {topDiseases.map((disease) => (
            <TouchableOpacity
              key={disease.id}
              style={styles.diseaseQuickCard}
              onPress={() =>
                navigation.navigate('DiseaseDetail', { diseaseId: disease.id })
              }
              activeOpacity={0.85}
            >
              <View style={styles.diseaseCardTop}>
                <SeverityBadge value={disease.risk_level} size="sm" />
                <Text style={styles.phiChip}>
                  PHI {disease.vietgap_protocol.phi_days} ngày
                </Text>
              </View>
              <Text style={styles.diseaseCardTitle} numberOfLines={2}>
                {disease.name_vi}
              </Text>
              <Text style={styles.diseaseCardMedicine} numberOfLines={2}>
                Thuốc: {disease.vietgap_protocol.primary_medicine}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Recent Scans */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Lịch sử quét AI gần đây</Text>
          <Text style={styles.countText}>{recentScans.length} bản ghi</Text>
        </View>

        <View style={styles.recentList}>
          {recentScans.slice(0, 4).map((scan) => (
            <DiagnosisCard
              key={scan.id}
              scan={scan}
              onPress={() => navigation.navigate('ScanResult', { result: scan })}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: LAYOUT.screenPadding,
    paddingBottom: 28,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
  },
  greetingText: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  farmBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  farmText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    flex: 1,
  },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionLink: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  countText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: LAYOUT.cardRadius,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...LAYOUT.cardShadow,
  },
  summaryIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  summaryLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  scanBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 15,
    gap: 12,
    ...LAYOUT.cardShadow,
  },
  scanBannerIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanBannerTextWrap: {
    flex: 1,
  },
  scanBannerTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.white,
    marginBottom: 3,
  },
  scanBannerSub: {
    fontSize: 12.5,
    color: '#D8F3DC',
    lineHeight: 17,
  },
  horizontalList: {
    gap: 10,
    paddingRight: 4,
  },
  diseaseQuickCard: {
    width: 215,
    backgroundColor: COLORS.card,
    borderRadius: LAYOUT.cardRadius,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'space-between',
    gap: 8,
    ...LAYOUT.cardShadow,
  },
  diseaseCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  phiChip: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    backgroundColor: COLORS.softTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  diseaseCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  diseaseCardMedicine: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  recentList: {
    gap: 10,
  },
});
