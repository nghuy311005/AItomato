import { APP_CONFIG } from '../config/constants';
import diseasesVietgap from '../data/diseases_vietgap.json';
import diseaseLibrary from '../data/diseaseLibrary.json';
import { DiseaseInfo } from '../types';

export const simulateNetworkDelay = (
  ms: number = APP_CONFIG.simulatedDelayMs
): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const normalizeDiseaseId = (id: string): string => {
  if (id === 'Spider_mites_Two-spotted_spider_mite') {
    return 'Spider_mites';
  }
  return id;
};

const rawCatalog = (
  diseasesVietgap.length >= 10 ? diseasesVietgap : diseaseLibrary
) as DiseaseInfo[];

export const ALL_DISEASES: DiseaseInfo[] = rawCatalog.map((item) => ({
  ...item,
  id: normalizeDiseaseId(item.id),
}));

export const getDiseaseById = (diseaseId: string): DiseaseInfo => {
  const normalized = normalizeDiseaseId(diseaseId);
  const found = ALL_DISEASES.find((d) => d.id === normalized);
  return found ?? ALL_DISEASES[0];
};
