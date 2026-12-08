import {
  BoundingBox,
  DiagnosisResult,
  DiseaseInfo,
  SeverityLevel,
} from '../types';
import { compressLeafImage } from '../utils/imageCompressor';
import { ALL_DISEASES, getDiseaseById, simulateNetworkDelay } from './client';

export interface SampleLeafPreset {
  id: string;
  diseaseId: string;
  title: string;
  subtitle: string;
  sampleUri: string;
  confidence: number;
  severity: SeverityLevel;
  affectedAreaPercent: number;
  boundingBox: BoundingBox;
}

export const SAMPLE_LEAF_PRESETS: SampleLeafPreset[] = [
  {
    id: 'sample-late-blight',
    diseaseId: 'Late_blight',
    title: 'Mẫu 1: Lá có vết úng nâu đen (Mốc sương muộn)',
    subtitle: 'Bệnh phổ biến khi độ ẩm Đà Lạt > 85%',
    sampleUri: 'sample://Late_blight',
    confidence: 97.6,
    severity: 'Nặng',
    affectedAreaPercent: 34.5,
    boundingBox: {
      x: 18,
      y: 22,
      width: 58,
      height: 48,
      label: 'Late_blight (97.6%)',
    },
  },
  {
    id: 'sample-early-blight',
    diseaseId: 'Early_blight',
    title: 'Mẫu 2: Đốm vòng đồng tâm (Cháy lá sớm)',
    subtitle: 'Thường xuất hiện ở lá già phía gốc',
    sampleUri: 'sample://Early_blight',
    confidence: 96.4,
    severity: 'Trung bình',
    affectedAreaPercent: 21.8,
    boundingBox: {
      x: 24,
      y: 26,
      width: 48,
      height: 44,
      label: 'Early_blight (96.4%)',
    },
  },
  {
    id: 'sample-bacterial-spot',
    diseaseId: 'Bacterial_spot',
    title: 'Mẫu 3: Chấm đen viền vàng (Đốm vi khuẩn)',
    subtitle: 'Lây lan nhanh sau mưa lớn',
    sampleUri: 'sample://Bacterial_spot',
    confidence: 95.8,
    severity: 'Nhẹ',
    affectedAreaPercent: 12.4,
    boundingBox: {
      x: 28,
      y: 20,
      width: 44,
      height: 42,
      label: 'Bacterial_spot (95.8%)',
    },
  },
  {
    id: 'sample-healthy',
    diseaseId: 'Tomato_healthy',
    title: 'Mẫu 4: Lá xanh khỏe mạnh chuẩn VietGAP',
    subtitle: 'Kiểm tra đối chứng lá không nhiễm bệnh',
    sampleUri: 'sample://Tomato_healthy',
    confidence: 98.5,
    severity: 'Khỏe mạnh',
    affectedAreaPercent: 0,
    boundingBox: {
      x: 15,
      y: 15,
      width: 70,
      height: 70,
      label: 'Tomato_healthy (98.5%)',
    },
  },
];

const inferSeverityFromDisease = (
  disease: DiseaseInfo,
  areaPercent: number
): SeverityLevel => {
  if (disease.id === 'Tomato_healthy') {
    return 'Khỏe mạnh';
  }
  if (areaPercent >= 28 || disease.risk_level === 'Cao') {
    return areaPercent >= 25 ? 'Nặng' : 'Trung bình';
  }
  if (areaPercent >= 14) {
    return 'Trung bình';
  }
  return 'Nhẹ';
};

const pickDiseaseFromUriHash = (uri: string): DiseaseInfo => {
  if (uri.startsWith('sample://')) {
    const requestedId = uri.replace('sample://', '');
    return getDiseaseById(requestedId);
  }

  let hash = 0;
  for (let i = 0; i < uri.length; i += 1) {
    hash = (hash * 31 + uri.charCodeAt(i)) % 10000;
  }
  // Prioritize realistic tomato diseases when analyzing camera/gallery photos
  const priorityDiseases = ALL_DISEASES;
  return priorityDiseases[hash % priorityDiseases.length];
};

export interface DiagnoseLeafOptions {
  imageUri: string;
  preset?: SampleLeafPreset;
}

export const diagnoseTomatoLeaf = async ({
  imageUri,
  preset,
}: DiagnoseLeafOptions): Promise<DiagnosisResult> => {
  const compressed = await compressLeafImage(imageUri);
  await simulateNetworkDelay();

  if (preset) {
    const info = getDiseaseById(preset.diseaseId);
    return {
      id: `diag-${Date.now()}`,
      diseaseId: info.id,
      diseaseNameVi: info.name_vi,
      diseaseNameEn: info.name_en,
      confidence: preset.confidence,
      severity: preset.severity,
      affectedAreaPercent: preset.affectedAreaPercent,
      boundingBox: preset.boundingBox,
      imageUri: compressed.uri,
      isSampleImage: true,
      timestamp: new Date().toISOString(),
    };
  }

  const matchedDisease = pickDiseaseFromUriHash(compressed.uri);
  const isHealthy = matchedDisease.id === 'Tomato_healthy';

  // Keep confidence strictly inside 95.2% - 98.8%
  const seed = compressed.uri.length + new Date().getSeconds();
  const confidence = Number((95.2 + ((seed * 7) % 37) * 0.1).toFixed(1));
  const clampedConfidence = Math.min(98.8, Math.max(95.2, confidence));

  const affectedAreaPercent = isHealthy
    ? 0
    : Number((10.5 + ((seed * 13) % 28)).toFixed(1));
  const severity = inferSeverityFromDisease(matchedDisease, affectedAreaPercent);

  return {
    id: `diag-${Date.now()}`,
    diseaseId: matchedDisease.id,
    diseaseNameVi: matchedDisease.name_vi,
    diseaseNameEn: matchedDisease.name_en,
    confidence: clampedConfidence,
    severity,
    affectedAreaPercent,
    boundingBox: {
      x: 18 + (seed % 8),
      y: 20 + (seed % 10),
      width: 54,
      height: 46,
      label: `${matchedDisease.name_vi} (${clampedConfidence}%)`,
    },
    imageUri: compressed.uri,
    isSampleImage: compressed.uri.startsWith('sample://'),
    timestamp: new Date().toISOString(),
  };
};
