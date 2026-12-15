import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  APP_CONFIG,
  USE_REAL_BACKEND,
} from '../config/constants';
import { BackendWeatherAlertResponse, WeatherAlertData } from '../types';
import { fetchWithTimeout, simulateNetworkDelay } from './client';

export const DEFAULT_WEATHER_ALERT: WeatherAlertData = {
  location: APP_CONFIG.defaultLocation,
  temperatureC: 24,
  humidityPercent: 88,
  windSpeedKmh: 9,
  condition: 'Sương mù nhẹ, độ ẩm cao',
  fungalRiskLevel: 'Cao',
  alertTitle: 'Cảnh báo nguy cơ cao bệnh Mốc sương',
  alertMessage:
    'Độ ẩm đạt 88% (vượt ngưỡng 80%) kết hợp nền nhiệt 24°C rất thuận lợi cho nấm Phytophthora infestans phát triển mạnh.',
  targetDiseaseId: 'Late_blight',
  targetDiseaseName: 'Bệnh Mốc sương muộn',
  recommendation:
    'Mở thông gió nhà kính, tỉa thoáng lá chân và kiểm tra mặt dưới lá vào sáng sớm. Tránh tưới phun mưa buổi chiều.',
  updatedAt: new Date().toISOString(),
};

const mapBackendRiskLevel = (
  riskLevel: string,
  humidityPct: number
): 'Thấp' | 'Trung bình' | 'Cao' => {
  const lowered = riskLevel.toLowerCase();
  if (lowered.includes('cao') || humidityPct > 85) {
    return 'Cao';
  }
  if (lowered.includes('trung') || humidityPct >= 70) {
    return 'Trung bình';
  }
  return 'Thấp';
};

const mapWeatherResponseToUi = (
  payload: BackendWeatherAlertResponse
): WeatherAlertData => {
  const fungalRiskLevel = mapBackendRiskLevel(
    payload.risk_level,
    payload.humidity_pct
  );

  if (fungalRiskLevel === 'Cao') {
    return {
      location: payload.location,
      temperatureC: payload.temperature_c,
      humidityPercent: payload.humidity_pct,
      windSpeedKmh: 9,
      condition: 'Độ ẩm cao (> 85%)',
      fungalRiskLevel,
      alertTitle: 'Cảnh báo đỏ VietGAP: Nguy cơ cao bệnh Mốc sương',
      alertMessage: payload.alert_message_vi,
      targetDiseaseId: 'Late_blight',
      targetDiseaseName: 'Bệnh Mốc sương muộn',
      recommendation:
        'Mở thông gió nhà kính ngay, tỉa thoáng lá chân và ngừng tưới phun mưa sau 15h.',
      updatedAt: new Date().toISOString(),
    };
  }

  if (fungalRiskLevel === 'Trung bình') {
    return {
      location: payload.location,
      temperatureC: payload.temperature_c,
      humidityPercent: payload.humidity_pct,
      windSpeedKmh: 8,
      condition: 'Ẩm trung bình (70% – 85%)',
      fungalRiskLevel,
      alertTitle: 'Theo dõi nguy cơ nấm Cháy lá sớm & Septoria',
      alertMessage: payload.alert_message_vi,
      targetDiseaseId: 'Early_blight',
      targetDiseaseName: 'Bệnh Mốc sương sớm (Cháy lá sớm)',
      recommendation:
        'Ưu tiên tưới nhỏ giọt buổi sáng, kiểm tra lá già sát gốc định kỳ.',
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    location: payload.location,
    temperatureC: payload.temperature_c,
    humidityPercent: payload.humidity_pct,
    windSpeedKmh: 10,
    condition: 'Khô ráo, thoáng gió',
    fungalRiskLevel,
    alertTitle: 'Thời tiết thuận lợi chuẩn VietGAP',
    alertMessage: payload.alert_message_vi,
    targetDiseaseId: 'Spider_mites',
    targetDiseaseName: 'Nhện đỏ hai chấm',
    recommendation:
      'Duy trì tưới tiêu cân đối và kiểm tra mặt dưới lá phòng nhện đỏ khi nắng ấm.',
    updatedAt: new Date().toISOString(),
  };
};

export const fetchWeatherAlert = async (
  location: string = APP_CONFIG.defaultLocation
): Promise<WeatherAlertData> => {
  if (USE_REAL_BACKEND) {
    try {
      const cityQuery = location.split(',')[0]?.trim() || 'Da Lat';
      const response = await fetchWithTimeout(
        `${API_BASE_URL}/weather?city=${encodeURIComponent(cityQuery)}`,
        { method: 'GET' },
        API_TIMEOUT_MS
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = (await response.json()) as BackendWeatherAlertResponse;
      return mapWeatherResponseToUi(data);
    } catch (error) {
      console.warn(
        '[weatherApi] Backend unreachable or failed, using offline Da Lat alert fallback:',
        error
      );
    }
  }

  await simulateNetworkDelay();
  return {
    ...DEFAULT_WEATHER_ALERT,
    location,
    updatedAt: new Date().toISOString(),
  };
};
