import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getAuthToken, setAuthToken } from '../lib/api';
import type {
  NotificationRecord,
  PlatformStats,
  PlatformStatus,
  UserProfile,
} from '../types/reclaim';

export type PageRoute =
  | 'home'
  | 'report-lost'
  | 'report-found'
  | 'find-items'
  | 'matches'
  | 'notifications'
  | 'profile'
  | 'admin';

interface ToastBanner {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  page: PageRoute;
  navigate: (next: PageRoute, opts?: { searchQuery?: string; focusItemId?: string }) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  user: UserProfile | null;
  setSession: (token: string, user: UserProfile) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  status: PlatformStatus | null;
  stats: PlatformStats | null;
  refreshStatusAndStats: () => Promise<void>;
  notifications: NotificationRecord[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  pushToast: (text: string, type?: ToastBanner['type']) => void;
  toasts: ToastBanner[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [page, setPage] = useState<PageRoute>('home');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<PlatformStatus | null>(null);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [toasts, setToasts] = useState<ToastBanner[]>([]);

  const pushToast = useCallback((text: string, type: ToastBanner['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshStatusAndStats = useCallback(async () => {
    try {
      const [s, st] = await Promise.all([api.getStatus(), api.getStats()]);
      setStatus(s);
      setStats(st);
    } catch {
      // Ignore transient errors
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!getAuthToken()) {
      setNotifications([]);
      return;
    }
    try {
      const res = await api.listNotifications();
      setNotifications(res.notifications);
    } catch {
      // Ignore
    }
  }, []);

  const setSession = useCallback(
    (token: string, nextUser: UserProfile) => {
      setAuthToken(token);
      setUser(nextUser);
      refreshStatusAndStats();
      api
        .listNotifications()
        .then((r) => setNotifications(r.notifications))
        .catch(() => {});
    },
    [refreshStatusAndStats]
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setNotifications([]);
    setPage('home');
    pushToast('Signed out successfully.', 'info');
  }, [pushToast]);

  const refreshUser = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const res = await api.getMe();
      setUser(res.user);
    } catch {
      // Ignore
    }
  }, []);

  const navigate = useCallback(
    (next: PageRoute, opts?: { searchQuery?: string }) => {
      if (opts?.searchQuery !== undefined) {
        setGlobalSearchQuery(opts.searchQuery);
      }
      setPage(next);
      if (typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  useEffect(() => {
    refreshStatusAndStats();
  }, [refreshStatusAndStats]);

  // Real-time notification stream via short-lived SSE ticket + polling fallback
  useEffect(() => {
    const token = getAuthToken();
    if (!user || !token) return;

    refreshNotifications();

    let cancelled = false;
    let eventSource: EventSource | null = null;

    if (typeof EventSource !== 'undefined') {
      api
        .getStreamTicket()
        .then(({ ticket }) => {
          if (cancelled) return;
          eventSource = new EventSource(
            `/api/notifications/stream?ticket=${encodeURIComponent(ticket)}`
          );
          eventSource.onmessage = (event) => {
            try {
              const incoming = JSON.parse(event.data) as NotificationRecord;
              setNotifications((prev) => {
                if (prev.some((n) => n.id === incoming.id)) return prev;
                return [incoming, ...prev];
              });
              pushToast(incoming.title, 'success');
            } catch {
              // Ignore heartbeat/parse error
            }
          };
        })
        .catch(() => {
          // Polling fallback remains active
        });
    }

    const pollInterval = setInterval(() => {
      refreshNotifications();
    }, 15000);

    return () => {
      cancelled = true;
      eventSource?.close();
      clearInterval(pollInterval);
    };
  }, [user, refreshNotifications, pushToast]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AppContext.Provider
      value={{
        page,
        navigate,
        globalSearchQuery,
        setGlobalSearchQuery,
        user,
        setSession,
        logout,
        refreshUser,
        status,
        stats,
        refreshStatusAndStats,
        notifications,
        unreadCount,
        refreshNotifications,
        pushToast,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
