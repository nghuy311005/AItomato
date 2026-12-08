/**
 * Local offline mock configuration for TomatoCare AI.
 * Firebase network calls are disabled in this self-contained local mode;
 * authentication and farm persistence run via React Context + AsyncStorage.
 */
export const FIREBASE_CONFIG = {
  mode: 'local-mock' as const,
  projectId: 'tomatocare-ai-vietgap-local',
  useEmulator: false,
};

export const isFirebaseEnabled = (): boolean => false;
