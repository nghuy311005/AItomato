import { APP_CONFIG } from '../config/constants';
import { WeatherAlertData } from '../types';
import { simulateNetworkDelay } from './client';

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

export const fetchWeatherAlert = async (
  location: string = APP_CONFIG.defaultLocation
): Promise<WeatherAlertData> => {
  await simulateNetworkDelay();
  return {
    ...DEFAULT_WEATHER_ALERT,
    location,
    updatedAt: new Date().toISOString(),
  };
};
