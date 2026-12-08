import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { APP_CONFIG, STORAGE_KEYS } from '../config/constants';
import { UserProfile } from '../types';

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  farmName: string;
  location: string;
}

interface AuthActionResult {
  success: boolean;
  error?: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  register: (params: {
    name: string;
    email: string;
    password: string;
    farmName?: string;
  }) => Promise<AuthActionResult>;
  loginAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const DEFAULT_DEMO_ACCOUNTS: StoredAccount[] = [
  {
    id: 'user-demo-1',
    name: 'Nguyễn Văn An',
    email: 'nongdan@tomatocare.vn',
    password: '123456',
    farmName: 'Nông trại VietGAP Đà Lạt',
    location: APP_CONFIG.defaultLocation,
  },
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.authUser);
        if (raw) {
          setUser(JSON.parse(raw) as UserProfile);
        }
      } catch {
        // Ignore storage read errors in local mode
      } finally {
        setIsInitializing(false);
      }
    };
    restoreSession();
  }, []);

  const persistUser = useCallback(async (profile: UserProfile | null) => {
    setUser(profile);
    try {
      if (profile) {
        await AsyncStorage.setItem(
          STORAGE_KEYS.authUser,
          JSON.stringify(profile)
        );
      } else {
        await AsyncStorage.removeItem(STORAGE_KEYS.authUser);
      }
    } catch {
      // Non-fatal in local mode
    }
  }, []);

  const getAccounts = useCallback(async (): Promise<StoredAccount[]> => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.registeredUsers);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredAccount[];
        return [...DEFAULT_DEMO_ACCOUNTS, ...parsed];
      }
    } catch {
      // Fallback to default accounts
    }
    return DEFAULT_DEMO_ACCOUNTS;
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail || !password.trim()) {
        return {
          success: false,
          error: 'Vui lòng nhập đầy đủ email và mật khẩu.',
        };
      }

      const accounts = await getAccounts();
      const matched = accounts.find(
        (acc) => acc.email.toLowerCase() === trimmedEmail
      );

      if (matched) {
        if (matched.password !== password) {
          return {
            success: false,
            error: 'Mật khẩu chưa chính xác. Vui lòng thử lại.',
          };
        }
        await persistUser({
          id: matched.id,
          name: matched.name,
          email: matched.email,
          farmName: matched.farmName,
          location: matched.location,
          isGuest: false,
        });
        return { success: true };
      }

      // Allow offline local sign-in for any valid email format with >= 6 chars password
      if (password.length < 6) {
        return {
          success: false,
          error: 'Mật khẩu phải có ít nhất 6 ký tự.',
        };
      }

      const derivedName =
        trimmedEmail.split('@')[0]?.replace(/[._-]/g, ' ') || 'Chủ vườn VietGAP';
      await persistUser({
        id: `user-${Date.now()}`,
        name: derivedName,
        email: trimmedEmail,
        farmName: 'Trang trại Cà chua VietGAP',
        location: APP_CONFIG.defaultLocation,
        isGuest: false,
      });
      return { success: true };
    },
    [getAccounts, persistUser]
  );

  const register = useCallback(
    async ({
      name,
      email,
      password,
      farmName,
    }: {
      name: string;
      email: string;
      password: string;
      farmName?: string;
    }): Promise<AuthActionResult> => {
      const trimmedEmail = email.trim().toLowerCase();
      const trimmedName = name.trim();

      if (!trimmedName || !trimmedEmail || !password) {
        return {
          success: false,
          error: 'Vui lòng điền đầy đủ thông tin đăng ký.',
        };
      }

      const newAccount: StoredAccount = {
        id: `user-${Date.now()}`,
        name: trimmedName,
        email: trimmedEmail,
        password,
        farmName: farmName?.trim() || 'Nông trại Cà chua VietGAP',
        location: APP_CONFIG.defaultLocation,
      };

      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.registeredUsers);
        const existing: StoredAccount[] = raw ? JSON.parse(raw) : [];
        const duplicate = existing.some(
          (item) => item.email.toLowerCase() === trimmedEmail
        );
        if (duplicate) {
          return {
            success: false,
            error: 'Email này đã được đăng ký trước đó.',
          };
        }
        await AsyncStorage.setItem(
          STORAGE_KEYS.registeredUsers,
          JSON.stringify([...existing, newAccount])
        );
      } catch {
        // Continue with local login even if saving list fails
      }

      await persistUser({
        id: newAccount.id,
        name: newAccount.name,
        email: newAccount.email,
        farmName: newAccount.farmName,
        location: newAccount.location,
        isGuest: false,
      });
      return { success: true };
    },
    [persistUser]
  );

  const loginAsGuest = useCallback(async () => {
    await persistUser({
      id: 'guest-farmer',
      name: 'Nông dân Trải nghiệm',
      email: 'guest@tomatocare.vn',
      farmName: 'Nông trại Mẫu Đà Lạt',
      location: APP_CONFIG.defaultLocation,
      isGuest: true,
    });
  }, [persistUser]);

  const logout = useCallback(async () => {
    await persistUser(null);
  }, [persistUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isInitializing,
        login,
        register,
        loginAsGuest,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};
