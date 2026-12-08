import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getDiseaseById } from '../../api/client';
import { SeverityBadge } from '../../components/SeverityBadge';
import { COLORS, LAYOUT } from '../../config/constants';
import { RootStackParamList } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'DiseaseDetail'>;

export const DiseaseDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { diseaseId } = route.params;
  const disease = getDiseaseById(diseaseId);
  const { vietgap_protocol: proto } = disease;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Header Card */}
      <View style={styles.heroCard}>
        <View style={styles.badgeRow}>
          <SeverityBadge value={disease.risk_level} prefix="Mức nguy hại" />
          <View style={styles.categoryPill}>
            <Text style={styles.categoryText}>{disease.category}</Text>
          </View>
        </View>

        <Text style={styles.titleVi}>{disease.name_vi}</Text>
        <Text style={styles.titleEn}>{disease.name_en}</Text>

        <View style={styles.pathogenBox}>
          <Ionicons name="bug-outline" size={16} color={COLORS.primary} />
          <Text style={styles.pathogenText}>
            Tác nhân: <Text style={styles.pathogenBold}>{disease.pathogen}</Text>
          </Text>
        </View>
      </View>

      {/* PHI Safety Card */}
      <View
        style={[
          styles.phiBanner,
          {
            backgroundColor:
              proto.phi_days >= 10
                ? COLORS.dangerTint
                : proto.phi_days > 0
                ? COLORS.warningTint
                : COLORS.safeTint,
            borderColor:
              proto.phi_days >= 10
                ? '#FFCDD2'
                : proto.phi_days > 0
                ? '#FFE0B2'
                : '#C8E6C9',
          },
        ]}
      >
        <View style={styles.phiIconCircle}>
          <Ionicons
            name="shield-checkmark"
            size={24}
            color={
              proto.phi_days >= 10
                ? COLORS.danger
                : proto.phi_days > 0
                ? COLORS.warning
                : COLORS.safe
            }
          />
        </View>
        <View style={styles.phiTextWrap}>
          <Text style={styles.phiTitle}>
            Thời gian cách ly an toàn (PHI): {proto.phi_days} ngày
          </Text>
          <Text style={styles.phiNote}>{proto.phi_note}</Text>
        </View>
      </View>

      {/* VietGAP Treatment Protocol */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="medkit" size={20} color={COLORS.primary} />
          <Text style={styles.cardTitle}>Phác đồ điều trị chuẩn VietGAP</Text>
        </View>

        <View style={styles.protocolItem}>
          <Text style={styles.protocolLabel}>Thuốc đặc trị ưu tiên</Text>
          <Text style={styles.protocolHighlight}>{proto.primary_medicine}</Text>
        </View>

        <View style={styles.protocolItem}>
          <Text style={styles.protocolLabel}>Liều lượng pha (Bình 20 lít)</Text>
          <Text style={styles.protocolValue}>{proto.dosage}</Text>
        </View>

        <View style={styles.protocolItem}>
          <Text style={styles.protocolLabel}>Kỹ thuật phun thuốc</Text>
          <Text style={styles.protocolValue}>{proto.spraying_technique}</Text>
        </View>

        {proto.rotation_medicines.length > 0 ? (
          <View style={styles.protocolItem}>
            <Text style={styles.protocolLabel}>
              Thuốc luân phiên chống kháng thuốc
            </Text>
            <View style={styles.rotationList}>
              {proto.rotation_medicines.map((med, idx) => (
                <View key={idx} style={styles.rotationChip}>
                  <Ionicons
                    name="swap-horizontal"
                    size={14}
                    color={COLORS.primary}
                  />
                  <Text style={styles.rotationText}>{med}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>

      {/* Symptoms Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="eye" size={20} color={COLORS.warning} />
          <Text style={styles.cardTitle}>Triệu chứng nhận biết trên lá & quả</Text>
        </View>
        {disease.symptoms.map((sym, index) => (
          <View key={index} style={styles.bulletRow}>
            <View style={styles.bulletDot} />
            <Text style={styles.bulletText}>{sym}</Text>
          </View>
        ))}
      </View>

      {/* Prevention Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="leaf" size={20} color={COLORS.safe} />
          <Text style={styles.cardTitle}>Biện pháp phòng ngừa canh tác</Text>
        </View>
        {disease.prevention.map((tip, index) => (
          <View key={index} style={styles.bulletRow}>
            <Ionicons
              name="checkmark-circle"
              size={16}
              color={COLORS.safe}
              style={{ marginTop: 2 }}
            />
            <Text style={styles.bulletText}>{tip}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={styles.ctaButton}
        onPress={() =>
          navigation.navigate('MainTabs', {
            screen: 'AssistantTab',
          } as never)
        }
        activeOpacity={0.85}
      >
        <Ionicons name="chatbubbles" size={19} color={COLORS.white} />
        <Text style={styles.ctaButtonText}>
          Hỏi thêm Kỹ sư AI về bệnh này
        </Text>
      </TouchableOpacity>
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
  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...LAYOUT.cardShadow,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  categoryPill: {
    backgroundColor: COLORS.softTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  titleVi: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  titleEn: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 2,
    marginBottom: 12,
  },
  pathogenBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F6FAF6',
    padding: 10,
    borderRadius: 10,
  },
  pathogenText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  pathogenBold: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontStyle: 'italic',
  },
  phiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  phiIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  phiTextWrap: {
    flex: 1,
  },
  phiTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 3,
  },
  phiNote: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    ...LAYOUT.cardShadow,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  protocolItem: {
    backgroundColor: '#F8FAF8',
    borderRadius: 10,
    padding: 11,
    gap: 4,
  },
  protocolLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  protocolHighlight: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primary,
    lineHeight: 21,
  },
  protocolValue: {
    fontSize: 13.5,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  rotationList: {
    gap: 6,
    marginTop: 4,
  },
  rotationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.softTint,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  rotationText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  bulletDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
    ...LAYOUT.cardShadow,
  },
  ctaButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
