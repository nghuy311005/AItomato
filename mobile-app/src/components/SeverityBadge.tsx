import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../config/constants';
import { PlotHealthStatus, RiskLevel, SeverityLevel } from '../types';

type BadgeValue = SeverityLevel | RiskLevel | PlotHealthStatus | 'Thấp';

interface SeverityBadgeProps {
  value: BadgeValue;
  size?: 'sm' | 'md';
  prefix?: string;
}

const getBadgeTheme = (value: BadgeValue) => {
  switch (value) {
    case 'Nặng':
    case 'Cao':
    case 'Cần xử lý':
      return {
        bg: COLORS.dangerTint,
        color: COLORS.danger,
        border: '#FFCDD2',
      };
    case 'Trung bình':
    case 'Theo dõi':
      return {
        bg: COLORS.warningTint,
        color: COLORS.warning,
        border: '#FFE0B2',
      };
    case 'Nhẹ':
      return {
        bg: COLORS.softTint,
        color: COLORS.accent,
        border: '#C8E6C9',
      };
    case 'Khỏe mạnh':
    case 'An toàn':
    case 'Thấp':
    default:
      return {
        bg: COLORS.safeTint,
        color: COLORS.safe,
        border: '#C8E6C9',
      };
  }
};

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({
  value,
  size = 'md',
  prefix,
}) => {
  const theme = getBadgeTheme(value);

  return (
    <View
      style={[
        styles.badge,
        size === 'sm' ? styles.badgeSm : styles.badgeMd,
        { backgroundColor: theme.bg, borderColor: theme.border },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: theme.color }]} />
      <Text
        style={[
          styles.text,
          size === 'sm' ? styles.textSm : styles.textMd,
          { color: theme.color },
        ]}
      >
        {prefix ? `${prefix}: ${value}` : value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeSm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeMd: {
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },
  text: {
    fontWeight: '700',
  },
  textSm: {
    fontSize: 11,
  },
  textMd: {
    fontSize: 12,
  },
});
