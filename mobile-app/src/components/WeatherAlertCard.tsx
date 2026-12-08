import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, LAYOUT } from '../config/constants';
import { WeatherAlertData } from '../types';
import { SeverityBadge } from './SeverityBadge';

interface WeatherAlertCardProps {
  weather: WeatherAlertData;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  onPressDisease?: (diseaseId: string) => void;
}

export const WeatherAlertCard: React.FC<WeatherAlertCardProps> = ({
  weather,
  isRefreshing = false,
  onRefresh,
  onPressDisease,
}) => {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.locationWrap}>
          <Ionicons name="location" size={16} color={COLORS.primary} />
          <Text style={styles.locationText}>{weather.location}</Text>
        </View>
        <View style={styles.topRight}>
          <SeverityBadge value={weather.fungalRiskLevel} size="sm" prefix="Nguy cơ nấm" />
          {onRefresh ? (
            <TouchableOpacity
              onPress={onRefresh}
              disabled={isRefreshing}
              style={styles.refreshBtn}
              accessibilityLabel="Cập nhật thời tiết"
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Ionicons name="refresh" size={16} color={COLORS.primary} />
              )}
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metricBox}>
          <Ionicons name="thermometer-outline" size={20} color={COLORS.warning} />
          <View style={styles.metricTextWrap}>
            <Text style={styles.metricValue}>{weather.temperatureC}°C</Text>
            <Text style={styles.metricLabel}>Nhiệt độ</Text>
          </View>
        </View>

        <View style={styles.metricDivider} />

        <View style={styles.metricBox}>
          <Ionicons name="water-outline" size={20} color={COLORS.danger} />
          <View style={styles.metricTextWrap}>
            <Text style={[styles.metricValue, { color: COLORS.danger }]}>
              {weather.humidityPercent}%
            </Text>
            <Text style={styles.metricLabel}>Độ ẩm (Cao)</Text>
          </View>
        </View>

        <View style={styles.metricDivider} />

        <View style={styles.metricBox}>
          <Ionicons name="leaf-outline" size={20} color={COLORS.accent} />
          <View style={styles.metricTextWrap}>
            <Text style={styles.metricValue}>{weather.windSpeedKmh} km/h</Text>
            <Text style={styles.metricLabel}>Gió nhẹ</Text>
          </View>
        </View>
      </View>

      <View style={styles.alertBanner}>
        <View style={styles.alertHeader}>
          <Ionicons name="warning" size={18} color={COLORS.danger} />
          <Text style={styles.alertTitle}>{weather.alertTitle}</Text>
        </View>
        <Text style={styles.alertDesc}>{weather.alertMessage}</Text>
        <Text style={styles.recommendationText}>
          Khuyến cáo: {weather.recommendation}
        </Text>

        {onPressDisease ? (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => onPressDisease(weather.targetDiseaseId)}
            activeOpacity={0.85}
          >
            <Text style={styles.actionButtonText}>
              Xem phác đồ phòng {weather.targetDiseaseName}
            </Text>
            <Ionicons name="arrow-forward" size={15} color={COLORS.white} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: LAYOUT.cardRadius,
    padding: 15,
    borderWidth: 1,
    borderColor: '#FCE4E4',
    ...LAYOUT.cardShadow,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  locationWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  locationText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  refreshBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.softTint,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAF8',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  metricBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  metricTextWrap: {
    alignItems: 'flex-start',
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  metricLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  metricDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.border,
  },
  alertBanner: {
    backgroundColor: COLORS.dangerTint,
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.danger,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.danger,
    flex: 1,
  },
  alertDesc: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
    lineHeight: 18,
    marginBottom: 6,
  },
  recommendationText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
    fontStyle: 'italic',
    marginBottom: 10,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.danger,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    gap: 6,
  },
  actionButtonText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
