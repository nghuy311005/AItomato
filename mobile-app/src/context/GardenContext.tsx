import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { STORAGE_KEYS } from '../config/constants';
import {
  DiagnosisResult,
  GardenPlot,
  PlotHealthStatus,
  SprayLogEntry,
} from '../types';
import { addDaysIso } from '../utils/formatters';

interface AddPlotInput {
  name: string;
  variety: string;
  areaSqm: number;
  plantCount: number;
  growthStage: string;
}

interface AddSprayLogInput {
  diseaseId?: string;
  diseaseName?: string;
  medicineName: string;
  dosage: string;
  phiDays: number;
  note?: string;
}

interface GardenContextValue {
  plots: GardenPlot[];
  recentScans: DiagnosisResult[];
  isLoadingGarden: boolean;
  addPlot: (input: AddPlotInput) => Promise<GardenPlot>;
  saveScanToPlot: (plotId: string, scan: DiagnosisResult) => Promise<void>;
  recordScan: (scan: DiagnosisResult) => Promise<void>;
  logSprayToPlot: (
    plotId: string,
    input: AddSprayLogInput
  ) => Promise<SprayLogEntry>;
  getPlotById: (plotId: string) => GardenPlot | undefined;
}

const GardenContext = createContext<GardenContextValue | undefined>(undefined);

const hoursAgoIso = (hours: number): string =>
  new Date(Date.now() - hours * 3600000).toISOString();

const daysAgoIso = (days: number): string =>
  new Date(Date.now() - days * 86400000).toISOString();

const INITIAL_SCANS: DiagnosisResult[] = [
  {
    id: 'scan-seed-1',
    diseaseId: 'Early_blight',
    diseaseNameVi: 'Bệnh Mốc sương sớm (Cháy lá sớm)',
    diseaseNameEn: 'Early Blight',
    confidence: 96.8,
    severity: 'Trung bình',
    affectedAreaPercent: 18.5,
    boundingBox: {
      x: 22,
      y: 24,
      width: 52,
      height: 44,
      label: 'Early_blight (96.8%)',
    },
    imageUri: 'sample://Early_blight',
    isSampleImage: true,
    timestamp: hoursAgoIso(6),
    plotId: 'plot-1',
    plotName: 'Nhà kính A - Cà chua Beef',
    notes: 'Phát hiện ở 3 cây hàng giữa, lá già sát gốc.',
  },
  {
    id: 'scan-seed-2',
    diseaseId: 'Tomato_healthy',
    diseaseNameVi: 'Lá cà chua khỏe mạnh',
    diseaseNameEn: 'Healthy Tomato Leaf',
    confidence: 98.4,
    severity: 'Khỏe mạnh',
    affectedAreaPercent: 0,
    boundingBox: {
      x: 15,
      y: 16,
      width: 70,
      height: 68,
      label: 'Tomato_healthy (98.4%)',
    },
    imageUri: 'sample://Tomato_healthy',
    isSampleImage: true,
    timestamp: daysAgoIso(1),
    plotId: 'plot-2',
    plotName: 'Luống B2 - Cà chua Bi',
    notes: 'Tán lá xanh đều, không phát hiện đốm nấm hay nhện đỏ.',
  },
];

const INITIAL_PLOTS: GardenPlot[] = [
  {
    id: 'plot-1',
    name: 'Nhà kính A - Cà chua Beef',
    variety: 'Cà chua Beef Hà Lan',
    areaSqm: 500,
    plantCount: 1200,
    plantedDate: daysAgoIso(45),
    growthStage: 'Đang đậu quả non',
    healthStatus: 'Theo dõi',
    scans: [INITIAL_SCANS[0]],
    sprayLogs: [
      {
        id: 'spray-seed-1',
        plotId: 'plot-1',
        diseaseId: 'Early_blight',
        diseaseName: 'Bệnh Mốc sương sớm (Cháy lá sớm)',
        medicineName: 'Score 250EC (Difenoconazole)',
        dosage: 'Pha 10ml cho bình 20 lít nước',
        phiDays: 7,
        sprayedAt: daysAgoIso(2),
        safeHarvestDate: addDaysIso(daysAgoIso(2), 7),
        note: 'Đã tỉa lá già sát gốc trước khi phun phủ đều hai mặt lá.',
      },
    ],
  },
  {
    id: 'plot-2',
    name: 'Luống B2 - Cà chua Bi',
    variety: 'Cà chua Bi Đỏ Nova',
    areaSqm: 320,
    plantCount: 850,
    plantedDate: daysAgoIso(30),
    growthStage: 'Ra hoa rộ',
    healthStatus: 'Khỏe mạnh',
    scans: [INITIAL_SCANS[1]],
    sprayLogs: [
      {
        id: 'spray-seed-2',
        plotId: 'plot-2',
        diseaseId: 'Tomato_healthy',
        diseaseName: 'Phòng ngừa & bổ sung vi lượng',
        medicineName: 'Phân bón lá Canxi-Bo sinh học',
        dosage: 'Pha 20ml cho bình 20 lít nước',
        phiDays: 0,
        sprayedAt: daysAgoIso(4),
        safeHarvestDate: daysAgoIso(4),
        note: 'Bổ sung Canxi-Bo định kỳ giúp chắc cuống hoa.',
      },
    ],
  },
];

const derivePlotHealthStatus = (scan: DiagnosisResult): PlotHealthStatus => {
  if (scan.severity === 'Khỏe mạnh') {
    return 'Khỏe mạnh';
  }
  if (scan.severity === 'Nặng') {
    return 'Cần xử lý';
  }
  return 'Theo dõi';
};

export const GardenProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [plots, setPlots] = useState<GardenPlot[]>(INITIAL_PLOTS);
  const [recentScans, setRecentScans] =
    useState<DiagnosisResult[]>(INITIAL_SCANS);
  const [isLoadingGarden, setIsLoadingGarden] = useState(true);

  useEffect(() => {
    const loadGardenData = async () => {
      try {
        const [rawPlots, rawScans] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.gardenPlots),
          AsyncStorage.getItem(STORAGE_KEYS.recentScans),
        ]);
        if (rawPlots) {
          const parsedPlots = JSON.parse(rawPlots) as GardenPlot[];
          if (Array.isArray(parsedPlots) && parsedPlots.length > 0) {
            setPlots(parsedPlots);
          }
        }
        if (rawScans) {
          const parsedScans = JSON.parse(rawScans) as DiagnosisResult[];
          if (Array.isArray(parsedScans) && parsedScans.length > 0) {
            setRecentScans(parsedScans);
          }
        }
      } catch {
        // Keep initial pre-populated plots on error
      } finally {
        setIsLoadingGarden(false);
      }
    };
    loadGardenData();
  }, []);

  const persistPlots = useCallback(async (nextPlots: GardenPlot[]) => {
    setPlots(nextPlots);
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.gardenPlots,
        JSON.stringify(nextPlots)
      );
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const persistScans = useCallback(async (nextScans: DiagnosisResult[]) => {
    setRecentScans(nextScans);
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.recentScans,
        JSON.stringify(nextScans)
      );
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const addPlot = useCallback(
    async (input: AddPlotInput): Promise<GardenPlot> => {
      const newPlot: GardenPlot = {
        id: `plot-${Date.now()}`,
        name: input.name.trim(),
        variety: input.variety.trim() || 'Cà chua VietGAP',
        areaSqm: Math.max(10, Number(input.areaSqm) || 100),
        plantCount: Math.max(10, Number(input.plantCount) || 200),
        plantedDate: new Date().toISOString(),
        growthStage: input.growthStage.trim() || 'Sinh trưởng thân lá',
        healthStatus: 'Khỏe mạnh',
        scans: [],
        sprayLogs: [],
      };
      await persistPlots([newPlot, ...plots]);
      return newPlot;
    },
    [plots, persistPlots]
  );

  const recordScan = useCallback(
    async (scan: DiagnosisResult): Promise<void> => {
      const filtered = recentScans.filter((item) => item.id !== scan.id);
      await persistScans([scan, ...filtered].slice(0, 20));
    },
    [recentScans, persistScans]
  );

  const saveScanToPlot = useCallback(
    async (plotId: string, scan: DiagnosisResult): Promise<void> => {
      const targetPlot = plots.find((p) => p.id === plotId);
      if (!targetPlot) {
        return;
      }

      const enrichedScan: DiagnosisResult = {
        ...scan,
        plotId: targetPlot.id,
        plotName: targetPlot.name,
      };

      const nextPlots = plots.map((plot) => {
        if (plot.id !== plotId) {
          return plot;
        }
        const existingScans = plot.scans.filter((s) => s.id !== enrichedScan.id);
        return {
          ...plot,
          healthStatus: derivePlotHealthStatus(enrichedScan),
          scans: [enrichedScan, ...existingScans],
        };
      });

      const nextScans = [
        enrichedScan,
        ...recentScans.filter((s) => s.id !== enrichedScan.id),
      ].slice(0, 20);

      await Promise.all([persistPlots(nextPlots), persistScans(nextScans)]);
    },
    [plots, recentScans, persistPlots, persistScans]
  );

  const logSprayToPlot = useCallback(
    async (
      plotId: string,
      input: AddSprayLogInput
    ): Promise<SprayLogEntry> => {
      const sprayedAt = new Date().toISOString();
      const phiDays = Math.max(0, Number(input.phiDays) || 0);
      const entry: SprayLogEntry = {
        id: `spray-${Date.now()}`,
        plotId,
        diseaseId: input.diseaseId,
        diseaseName: input.diseaseName,
        medicineName: input.medicineName.trim(),
        dosage: input.dosage.trim(),
        phiDays,
        sprayedAt,
        safeHarvestDate: addDaysIso(sprayedAt, phiDays),
        note: input.note?.trim(),
      };

      const nextPlots = plots.map((plot) => {
        if (plot.id !== plotId) {
          return plot;
        }
        return {
          ...plot,
          healthStatus:
            plot.healthStatus === 'Cần xử lý' ? 'Theo dõi' : plot.healthStatus,
          sprayLogs: [entry, ...plot.sprayLogs],
        };
      });

      await persistPlots(nextPlots);
      return entry;
    },
    [plots, persistPlots]
  );

  const getPlotById = useCallback(
    (plotId: string): GardenPlot | undefined =>
      plots.find((plot) => plot.id === plotId),
    [plots]
  );

  return (
    <GardenContext.Provider
      value={{
        plots,
        recentScans,
        isLoadingGarden,
        addPlot,
        saveScanToPlot,
        recordScan,
        logSprayToPlot,
        getPlotById,
      }}
    >
      {children}
    </GardenContext.Provider>
  );
};

export const useGarden = (): GardenContextValue => {
  const ctx = useContext(GardenContext);
  if (!ctx) {
    throw new Error('useGarden must be used inside GardenProvider');
  }
  return ctx;
};
