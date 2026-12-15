export const API_BASE_URL = 'http://192.168.1.4:8000/api/v1';
export const USE_REAL_BACKEND = true;
export const API_TIMEOUT_MS = 10000;

export const COLORS = {
  primary: '#1B5E20',
  accent: '#2E7D32',
  softTint: '#E8F5E9',
  background: '#F4F7F4',
  card: '#FFFFFF',
  danger: '#D32F2F',
  dangerTint: '#FFEBEE',
  warning: '#F57C00',
  warningTint: '#FFF3E0',
  safe: '#388E3C',
  safeTint: '#E8F5E9',
  textPrimary: '#172818',
  textSecondary: '#4E6150',
  textMuted: '#7B8D7D',
  border: '#DCE5DC',
  white: '#FFFFFF',
  overlay: 'rgba(13, 31, 15, 0.72)',
} as const;

export const LAYOUT = {
  screenPadding: 16,
  cardRadius: 14,
  pillRadius: 999,
  cardShadow: {
    shadowColor: '#0D260F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
} as const;

export const APP_CONFIG = {
  appName: 'TomatoCare AI',
  tagline: 'Trợ lý Nông nghiệp Thông minh VietGAP',
  defaultLocation: 'Đà Lạt, Lâm Đồng',
  simulatedDelayMs: 1200,
  humidityAlertThreshold: 80,
} as const;

export const STORAGE_KEYS = {
  authUser: '@tomatocare_auth_user_v1',
  registeredUsers: '@tomatocare_registered_users_v1',
  gardenPlots: '@tomatocare_garden_plots_v1',
  recentScans: '@tomatocare_recent_scans_v1',
} as const;
