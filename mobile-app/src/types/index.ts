export type DiseaseId =
  | 'Tomato_healthy'
  | 'Bacterial_spot'
  | 'Early_blight'
  | 'Late_blight'
  | 'Leaf_Mold'
  | 'Septoria_leaf_spot'
  | 'Spider_mites'
  | 'Tomato_mosaic_virus'
  | 'Target_Spot'
  | 'Tomato_Yellow_Leaf_Curl_Virus';

export type RiskLevel = 'An toàn' | 'Trung bình' | 'Cao';
export type SeverityLevel = 'Khỏe mạnh' | 'Nhẹ' | 'Trung bình' | 'Nặng';
export type DiseaseCategory =
  | 'Khỏe mạnh'
  | 'Nấm bệnh'
  | 'Vi khuẩn'
  | 'Côn trùng'
  | 'Virus';

export interface BackendVietGAPProtocol {
  primary_medicine: string;
  dosage_20l: string;
  rotation_medicine: string;
  phi_days: number;
  prevention_vi: string;
}

export interface BackendDiagnosisResponse {
  disease_id: string;
  name_vi: string;
  name_en: string;
  confidence: number;
  severity_pct: number;
  severity_level: SeverityLevel;
  bbox: [number, number, number, number];
  inference_time_ms: number;
  vietgap_protocol: BackendVietGAPProtocol;
}

export interface BackendWeatherAlertResponse {
  location: string;
  temperature_c: number;
  humidity_pct: number;
  risk_level: string;
  alert_message_vi: string;
}

export interface BackendChatRequest {
  message: string;
}

export interface BackendChatResponse {
  reply: string;
  source: string;
}

export interface VietGapProtocol {
  primary_medicine: string;
  dosage: string;
  spraying_technique: string;
  rotation_medicines: string[];
  phi_days: number;
  phi_note: string;
}

export interface DiseaseInfo {
  id: string;
  index: number;
  name_vi: string;
  name_en: string;
  category: DiseaseCategory;
  pathogen: string;
  risk_level: RiskLevel;
  symptoms: string[];
  vietgap_protocol: VietGapProtocol;
  prevention: string[];
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

export interface DiagnosisResult {
  id: string;
  diseaseId: string;
  diseaseNameVi: string;
  diseaseNameEn: string;
  confidence: number;
  severity: SeverityLevel;
  affectedAreaPercent: number;
  boundingBox: BoundingBox;
  imageUri: string;
  isSampleImage?: boolean;
  timestamp: string;
  inferenceTimeMs?: number;
  vietgapProtocol?: BackendVietGAPProtocol;
  plotId?: string;
  plotName?: string;
  notes?: string;
}

export interface WeatherAlertData {
  location: string;
  temperatureC: number;
  humidityPercent: number;
  windSpeedKmh: number;
  condition: string;
  fungalRiskLevel: 'Thấp' | 'Trung bình' | 'Cao';
  alertTitle: string;
  alertMessage: string;
  targetDiseaseId: string;
  targetDiseaseName: string;
  recommendation: string;
  updatedAt: string;
}

export interface SprayLogEntry {
  id: string;
  plotId: string;
  diseaseId?: string;
  diseaseName?: string;
  medicineName: string;
  dosage: string;
  phiDays: number;
  safeHarvestDate: string;
  sprayedAt: string;
  note?: string;
}

export type PlotHealthStatus = 'Khỏe mạnh' | 'Theo dõi' | 'Cần xử lý';

export interface GardenPlot {
  id: string;
  name: string;
  variety: string;
  areaSqm: number;
  plantCount: number;
  plantedDate: string;
  growthStage: string;
  healthStatus: PlotHealthStatus;
  scans: DiagnosisResult[];
  sprayLogs: SprayLogEntry[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: string;
  suggestedDiseaseId?: string;
  quickReplies?: string[];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  farmName: string;
  location: string;
  isGuest: boolean;
}

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  GardenTab: undefined;
  ScanTab: undefined;
  LibraryTab: undefined;
  AssistantTab: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  DiseaseDetail: { diseaseId: string };
  ScanResult: { result: DiagnosisResult };
  PlotDetail: { plotId: string };
};
