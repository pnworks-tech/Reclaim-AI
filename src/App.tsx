import React, { Suspense, lazy } from 'react';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';

const ReportPage = lazy(() =>
  import('./pages/ReportPage').then((m) => ({ default: m.ReportPage }))
);
const FindItemsPage = lazy(() =>
  import('./pages/FindItemsPage').then((m) => ({ default: m.FindItemsPage }))
);
const MatchCenterPage = lazy(() =>
  import('./pages/MatchCenterPage').then((m) => ({ default: m.MatchCenterPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`brutal-card px-4 py-3 flex items-center justify-between gap-3 text-sm font-bold ${
            toast.type === 'success'
              ? 'bg-[#55CC42] text-[#111111]'
              : toast.type === 'error'
                ? 'bg-[#FF4D91] text-white'
                : 'bg-[#FFD91A] text-[#111111]'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="p-1 rounded-md hover:bg-black/10 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

const PageLoader: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
    <div className="brutal-card p-8 text-center text-sm font-bold text-neutral-700">
      Loading view...
    </div>
  </div>
);

const MainRouter: React.FC = () => {
  const { page } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFDF8] text-[#111111]">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<PageLoader />}>
          {page === 'home' && <HomePage />}
          {page === 'report-lost' && <ReportPage key="lost" reportType="lost" />}
          {page === 'report-found' && <ReportPage key="found" reportType="found" />}
          {page === 'find-items' && <FindItemsPage />}
          {page === 'matches' && <MatchCenterPage />}
          {page === 'notifications' && <NotificationsPage />}
          {page === 'profile' && <ProfilePage />}
          {page === 'admin' && <AdminDashboardPage />}
        </Suspense>
      </main>
      <Footer />
      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
