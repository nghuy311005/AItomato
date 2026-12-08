import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Image,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS, LAYOUT } from '../config/constants';
import { DiagnosisResult } from '../types';
import { formatConfidence, formatDateTimeVi } from '../utils/formatters';
import { SeverityBadge } from './SeverityBadge';

interface LeafPreviewProps {
  imageUri: string;
  diseaseId: string;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export const LeafPreview: React.FC<LeafPreviewProps> = ({
  imageUri,
  diseaseId,
  style,
  compact = false,
}) => {
  const isSample = !imageUri || imageUri.startsWith('sample://');
  if (!isSample) {
    return (
      <Image
        source={{ uri: imageUri }}
        style={[styles.realImage, style as any]}
        resizeMode="cover"
      />
    );
  }

  const isHealthy = diseaseId === 'Tomato_healthy';
  const isSevere =
    diseaseId === 'Late_blight' ||
    diseaseId === 'Tomato_Yellow_Leaf_Curl_Virus' ||
    diseaseId === 'Tomato_mosaic_virus';

  const bgColor = isHealthy ? '#DDF3DF' : isSevere ? '#F9E4E4' : '#FBF0DD';
  const leafColor = isHealthy ? '#2E7D32' : isSevere ? '#6D4C41' : '#558B2F';
  const spotColor = isSevere ? '#B71C1C' : '#E65100';

  return (
    <View style={[styles.sampleLeafBox, { backgroundColor: bgColor }, style]}>
      <Ionicons
        name="leaf"
        size={compact ? 30 : 88}
        color={leafColor}
      />
      {!isHealthy ? (
        <View
          style={[
            compact ? styles.lesionDotCompact : styles.lesionDotLarge,
            { backgroundColor: spotColor },
          ]}
        />
      ) : null}
      {!compact ? (
        <View style={styles.sampleTag}>
          <Text style={styles.sampleTagText}>Ảnh mẫu lá cà chua</Text>
        </View>
      ) : null}
    </View>
  );
};

interface DiagnosisCardProps {
  scan: DiagnosisResult;
  onPress: () => void;
}

export const DiagnosisCard: React.FC<DiagnosisCardProps> = ({
  scan,
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <LeafPreview
        imageUri={scan.imageUri}
        diseaseId={scan.diseaseId}
        style={styles.thumbnail}
        compact
      />

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.diseaseName} numberOfLines={1}>
            {scan.diseaseNameVi}
          </Text>
          <Text style={styles.confidenceText}>
            {formatConfidence(scan.confidence)}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <SeverityBadge value={scan.severity} size="sm" />
          {scan.plotName ? (
            <View style={styles.plotPill}>
              <Ionicons name="grid-outline" size={11} color={COLORS.primary} />
              <Text style={styles.plotPillText} numberOfLines={1}>
                {scan.plotName}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.timeText}>{formatDateTimeVi(scan.timestamp)}</Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: LAYOUT.cardRadius,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...LAYOUT.cardShadow,
  },
  thumbnail: {
    width: 58,
    height: 58,
    borderRadius: 12,
  },
  realImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  sampleLeafBox: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    overflow: 'hidden',
  },
  lesionDotCompact: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    top: 16,
    right: 16,
    opacity: 0.85,
  },
  lesionDotLarge: {
    position: 'absolute',
    width: 26,
    height: 22,
    borderRadius: 12,
    top: '38%',
    left: '46%',
    opacity: 0.78,
  },
  sampleTag: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(23, 40, 24, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sampleTagText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    gap: 5,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  diseaseName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  confidenceText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  plotPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.softTint,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    maxWidth: 165,
  },
  plotPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
  },
  timeText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
});
