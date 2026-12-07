import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEMO_USERS } from '../data/demoData';
import { apiRequest, checkApiHealth, setApiToken } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import { User, UserRole } from '../types';

const TOKEN_KEY = '@smartcampus_token';
const USER_KEY = '@smartcampus_user';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isLiveMode: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginDemo: (role: UserRole) => Promise<void>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: UserRole;
    nimOrNip?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  addLocalXp: (xp: number) => void;
}

const AuthContext = createContext<AuthContextValue>({} as AuthContextValue);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLiveMode, setIsLiveMode] = useState(false);

  useEffect(() => {
    bootstrap();
  }, []);

  async function bootstrap() {
    try {
      const serverUp = await checkApiHealth(1800);
      setIsLiveMode(serverUp);

      const savedToken = await AsyncStorage.getItem(TOKEN_KEY);
      const savedUser = await AsyncStorage.getItem(USER_KEY);

      if (savedToken && serverUp) {
        setApiToken(savedToken);
        try {
          const me = await apiRequest<User>('/auth/me');
          setUser(me);
          connectSocket();
        } catch {
          await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
          setApiToken(null);
        }
      } else if (savedUser && !serverUp) {
        setUser(JSON.parse(savedUser) as User);
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function login(email: string, password: string) {
    const serverUp = await checkApiHealth(2000);
    setIsLiveMode(serverUp);

    if (serverUp) {
      const res = await apiRequest<{ accessToken: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setApiToken(res.accessToken);
      await AsyncStorage.setItem(TOKEN_KEY, res.accessToken);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(res.user));
      setUser(res.user);
      connectSocket();
      return;
    }

    // Offline Demo fallback
    const lower = email.toLowerCase();
    const demoUser = lower.includes('hendra')
      ? DEMO_USERS.LECTURER
      : lower.includes('admin')
        ? DEMO_USERS.ADMIN
        : DEMO_USERS.STUDENT;
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
  }

  async function loginDemo(role: UserRole) {
    const demoAccount = DEMO_USERS[role];
    const serverUp = await checkApiHealth(1500);
    setIsLiveMode(serverUp);

    if (serverUp) {
      try {
        await login(demoAccount.email, 'Password123!');
        return;
      } catch {
        // Fallback to local demo if seed wasn't run yet
      }
    }
    setIsLiveMode(false);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(demoAccount));
    setUser(demoAccount);
  }

  async function register(payload: {
    email: string;
    password: string;
    fullName: string;
    role: UserRole;
    nimOrNip?: string;
  }) {
    const serverUp = await checkApiHealth(2000);
    setIsLiveMode(serverUp);

    if (serverUp) {
      const res = await apiRequest<{ accessToken: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setApiToken(res.accessToken);
      await AsyncStorage.setItem(TOKEN_KEY, res.accessToken);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(res.user));
      setUser(res.user);
      connectSocket();
      return;
    }

    const newDemoUser: User = {
      id: `demo-${Date.now()}`,
      email: payload.email,
      fullName: payload.fullName,
      role: payload.role,
      nimOrNip: payload.nimOrNip ?? '220101999',
      department: 'Teknik Informatika',
      xp: 100,
      level: 1,
      streakDays: 1,
    };
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(newDemoUser));
    setUser(newDemoUser);
  }

  async function logout() {
    disconnectSocket();
    setApiToken(null);
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    setUser(null);
  }

  async function refreshProfile() {
    if (!isLiveMode) return;
    try {
      const me = await apiRequest<User>('/auth/me');
      setUser(me);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(me));
    } catch {
      // ignore transient error
    }
  }

  function addLocalXp(xp: number) {
    setUser((prev) => {
      if (!prev) return prev;
      const nextXp = prev.xp + xp;
      const updated = {
        ...prev,
        xp: nextXp,
        level: Math.max(1, Math.floor(nextXp / 500) + 1),
      };
      AsyncStorage.setItem(USER_KEY, JSON.stringify(updated)).catch(() => undefined);
      return updated;
    });
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isLiveMode,
        login,
        loginDemo,
        register,
        logout,
        refreshProfile,
        addLocalXp,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
