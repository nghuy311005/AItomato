import { Image } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  USE_REAL_BACKEND,
} from '../config/constants';
import {
  BackendDiagnosisResponse,
  BoundingBox,
  DiagnosisResult,
  DiseaseInfo,
  SeverityLevel,
} from '../types';
import { compressLeafImage } from '../utils/imageCompressor';
import {
  ALL_DISEASES,
  getDiseaseById,
  normalizeDiseaseId,
  simulateNetworkDelay,
} from './client';

export interface SampleLeafPreset {
  id: string;
  diseaseId: string;
  title: string;
  subtitle: string;
  sampleUri: string;
  sampleAsset?: number;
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
  return ALL_DISEASES[hash % ALL_DISEASES.length];
};

const mapNormalizedBboxToPercent = (
  bbox: [number, number, number, number] | undefined,
  label: string
): BoundingBox => {
  const [xMin, yMin, xMax, yMax] =
    Array.isArray(bbox) && bbox.length === 4 ? bbox : [0.15, 0.15, 0.85, 0.85];
  const x = Math.max(0, Math.min(90, Math.round(xMin * 100)));
  const y = Math.max(0, Math.min(90, Math.round(yMin * 100)));
  const width = Math.max(10, Math.min(100 - x, Math.round((xMax - xMin) * 100)));
  const height = Math.max(10, Math.min(100 - y, Math.round((yMax - yMin) * 100)));
  return { x, y, width, height, label };
};

const inferMimeTypeFromUri = (uri: string): string => {
  const cleanUri = uri.split('?')[0]?.toLowerCase() ?? '';
  if (cleanUri.endsWith('.png') || uri.startsWith('data:image/png')) {
    return 'image/png';
  }
  if (cleanUri.endsWith('.webp') || uri.startsWith('data:image/webp')) {
    return 'image/webp';
  }
  return 'image/jpeg';
};

const normalizeUploadUri = (uri: string): string => {
  if (!uri) {
    return uri;
  }
  if (
    uri.startsWith('file://') ||
    uri.startsWith('content://') ||
    uri.startsWith('ph://') ||
    uri.startsWith('assets-library://') ||
    uri.startsWith('http://') ||
    uri.startsWith('https://') ||
    uri.startsWith('data:') ||
    uri.startsWith('blob:') ||
    uri.startsWith('sample://')
  ) {
    return uri;
  }
  return `file://${uri.startsWith('/') ? '' : '/'}${uri}`;
};

const resolveSourceUri = (
  imageUri: string,
  sampleAsset?: number
): string => {
  if (
    sampleAsset !== undefined &&
    typeof Image.resolveAssetSource === 'function'
  ) {
    const resolved = Image.resolveAssetSource(sampleAsset);
    if (resolved?.uri) {
      return resolved.uri;
    }
  }
  return imageUri;
};

export class InvalidLeafImageError extends Error {
  readonly errorCode = 'NOT_A_TOMATO_LEAF';

  constructor(message: string) {
    super(message);
    this.name = 'InvalidLeafImageError';
  }
}

export interface DiagnoseLeafOptions {
  imageUri: string;
  preset?: SampleLeafPreset;
  cropCenterSquare?: boolean;
}

const uploadWithTimeout = async (
  url: string,
  fileUri: string,
  mimeType: string,
  timeoutMs: number
): Promise<FileSystem.FileSystemUploadResult> => {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(
      () => reject(new Error(`Upload timed out after ${timeoutMs}ms`)),
      timeoutMs
    );
  });

  const uploadPromise = FileSystem.uploadAsync(url, fileUri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: 'file',
    mimeType,
    headers: {
      Accept: 'application/json',
    },
  });

  try {
    return await Promise.race([uploadPromise, timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
};

export const diagnoseTomatoLeaf = async ({
  imageUri,
  preset,
  cropCenterSquare = false,
}: DiagnoseLeafOptions): Promise<DiagnosisResult> => {
  const sourceUri = resolveSourceUri(imageUri, preset?.sampleAsset);
  const compressed = await compressLeafImage(sourceUri, { cropCenterSquare });
  const normalizedUri = normalizeUploadUri(compressed.uri);
  const isVirtualSample = !normalizedUri || normalizedUri.startsWith('sample://');

  if (USE_REAL_BACKEND && !isVirtualSample) {
    let tempDownloadedPath: string | null = null;
    try {
      let uploadUri = normalizedUri;

      if (uploadUri.startsWith('http://') || uploadUri.startsWith('https://')) {
        tempDownloadedPath = `${FileSystem.cacheDirectory}leaf_scan_${Date.now()}.jpg`;
        const downloaded = await FileSystem.downloadAsync(uploadUri, tempDownloadedPath);
        uploadUri = downloaded.uri;
      }

      console.log(`[diagnosisApi] FileSystem.uploadAsync -> ${API_BASE_URL}/diagnose`);

      const uploadResult = await uploadWithTimeout(
        `${API_BASE_URL}/diagnose`,
        uploadUri,
        inferMimeTypeFromUri(uploadUri),
        API_TIMEOUT_MS
      );

      if (uploadResult.status === 422) {
        let serverMessage =
          'Hình ảnh không rõ ràng hoặc không phải lá cà chua. Vui lòng chụp lại cận cảnh mặt lá đủ ánh sáng.';
        try {
          const errPayload = JSON.parse(uploadResult.body || '{}') as {
            detail?: string;
          };
          if (errPayload?.detail) {
            serverMessage = errPayload.detail;
          }
        } catch {
          // Keep default Vietnamese guardrail message
        }
        throw new InvalidLeafImageError(serverMessage);
      }

      if (uploadResult.status < 200 || uploadResult.status >= 300) {
        throw new Error(`HTTP ${uploadResult.status}: ${uploadResult.body}`);
      }

      const data = JSON.parse(uploadResult.body) as BackendDiagnosisResponse;
      const mappedDiseaseId = normalizeDiseaseId(data.disease_id);
      const localFallbackInfo = getDiseaseById(mappedDiseaseId);
      const confidence = Number((data.confidence ?? 95.0).toFixed(1));
      const severityPct = Number((data.severity_pct ?? 0).toFixed(1));
      const diseaseNameVi = data.name_vi || localFallbackInfo.name_vi;

      console.log(`[diagnosisApi] LIVE_BACKEND OK: ${data.disease_id} (${confidence}%)`);

      return {
        id: `diag-${Date.now()}`,
        diseaseId: mappedDiseaseId,
        diseaseNameVi,
        diseaseNameEn: data.name_en || localFallbackInfo.name_en,
        confidence,
        severity:
          data.severity_level ||
          inferSeverityFromDisease(localFallbackInfo, severityPct),
        affectedAreaPercent: severityPct,
        boundingBox: mapNormalizedBboxToPercent(
          data.bbox,
          `${diseaseNameVi} (${confidence}%)`
        ),
        imageUri: normalizedUri,
        isSampleImage: Boolean(preset),
        timestamp: new Date().toISOString(),
        inferenceTimeMs: data.inference_time_ms ?? 120,
        vietgapProtocol: data.vietgap_protocol,
      };
    } catch (error) {
      if (error instanceof InvalidLeafImageError) {
        throw error;
      }
      console.warn(
        '[diagnosisApi] Backend unreachable or failed, using offline VietGAP fallback:',
        error
      );
    } finally {
      if (tempDownloadedPath) {
        await FileSystem.deleteAsync(tempDownloadedPath, { idempotent: true }).catch(() => {});
      }
    }
  }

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
      imageUri: normalizedUri,
      isSampleImage: true,
      timestamp: new Date().toISOString(),
    };
  }

  const matchedDisease = pickDiseaseFromUriHash(normalizedUri);
  const isHealthy = matchedDisease.id === 'Tomato_healthy';

  const seed = normalizedUri.length + new Date().getSeconds();
  const confidence = Number((95.2 + ((seed * 7) % 37) * 0.1).toFixed(1));
  const clampedConfidence = Math.min(98.8, Math.max(95.2, confidence));

  const affectedAreaPercent = isHealthy
    ? 0
    : Number((10.5 + ((seed * 13) % 28)).toFixed(1));
  const severity = inferSeverityFromDisease(matchedDisease, affectedAreaPercent);

  const isOfflineRealPhoto = !normalizedUri.startsWith('sample://');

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
      label: isOfflineRealPhoto
        ? `${matchedDisease.name_vi} (Ngoại tuyến)`
        : `${matchedDisease.name_vi} (${clampedConfidence}%)`,
    },
    imageUri: normalizedUri,
    isSampleImage: normalizedUri.startsWith('sample://'),
    timestamp: new Date().toISOString(),
    notes: isOfflineRealPhoto
      ? 'Chế độ ngoại tuyến: Không kết nối được máy chủ AI, kết quả chỉ mang tính tham khảo.'
      : undefined,
  };
};