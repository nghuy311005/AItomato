export const formatDateTimeVi = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes} - ${day}/${month}/${year}`;
};

export const formatDateVi = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

export const formatConfidence = (confidence: number): string => {
  return `${confidence.toFixed(1)}%`;
};

export const addDaysIso = (baseIso: string, days: number): string => {
  const date = new Date(baseIso);
  if (Number.isNaN(date.getTime())) {
    return new Date(Date.now() + days * 86400000).toISOString();
  }
  date.setDate(date.getDate() + days);
  return date.toISOString();
};

export const getRemainingPhiDays = (safeHarvestIso: string): number => {
  const target = new Date(safeHarvestIso).getTime();
  if (Number.isNaN(target)) {
    return 0;
  }
  const diffMs = target - Date.now();
  return Math.max(0, Math.ceil(diffMs / 86400000));
};
