import React from 'react';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { ReportPage } from './pages/ReportPage';
import { FindItemsPage } from './pages/FindItemsPage';
import { MatchCenterPage } from './pages/MatchCenterPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((toast) => (
        <div
          key={toast.id}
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

const MainRouter: React.FC = () => {
  const { page } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFDF8] text-[#111111]">
      <Navbar />
      <main className="flex-1">
        {page === 'home' && <HomePage />}
        {page === 'report-lost' && <ReportPage key="lost" reportType="lost" />}
        {page === 'report-found' && <ReportPage key="found" reportType="found" />}
        {page === 'find-items' && <FindItemsPage />}
        {page === 'matches' && <MatchCenterPage />}
        {page === 'notifications' && <NotificationsPage />}
        {page === 'profile' && <ProfilePage />}
        {page === 'admin' && <AdminDashboardPage />}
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
