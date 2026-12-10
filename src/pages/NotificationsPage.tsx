import React, { useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  MessageSquare,
  PackageCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import type { ItemRecord } from '../types/reclaim';
import { BrutalButton, ItemDetailModal } from '../components/ui';

export const NotificationsPage: React.FC = () => {
  const {
    user,
    setSession,
    notifications,
    unreadCount,
    refreshNotifications,
    navigate,
    pushToast,
  } = useApp();

  const [busy, setBusy] = useState(false);
  const [inspectItem, setInspectItem] = useState<ItemRecord | null>(null);

  const handleDemoLogin = async () => {
    setBusy(true);
    try {
      const res = await api.login({
        email: 'alex@campus.edu',
        password: 'StudentDemo2026!',
      });
      setSession(res.token, res.user);
      pushToast(`Signed in as ${res.user.name}`, 'success');
    } catch (err: any) {
      pushToast(err.message || 'Sign in failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      await refreshNotifications();
    } catch (err: any) {
      pushToast(err.message || 'Could not update notification.', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    setBusy(true);
    try {
      await api.markAllNotificationsRead();
      await refreshNotifications();
      pushToast('All notifications marked as read.', 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleClearHistory = async () => {
    setBusy(true);
    try {
      await api.clearNotifications();
      await refreshNotifications();
      pushToast('Notification history cleared.', 'info');
    } finally {
      setBusy(false);
    }
  };

  const handleViewDetails = async (relatedItemId?: string, relatedMatchId?: string) => {
    if (relatedMatchId) {
      navigate('matches');
      return;
    }
    if (relatedItemId) {
      try {
        const res = await api.listItems();
        const found = res.items.find((i) => i.id === relatedItemId);
        if (found) {
          setInspectItem(found);
          return;
        }
      } catch {
        // Fallback to Find Items
      }
      navigate('find-items');
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="brutal-card p-8 bg-[#FFFDF8] text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFD91A] border-2 border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center">
            <Bell className="w-7 h-7 text-[#111111]" />
          </div>
          <h1 className="font-display font-extrabold text-3xl text-[#111111]">
            Your Notifications
          </h1>
          <p className="text-sm text-neutral-700 max-w-md mx-auto">
            Sign in to receive real-time alerts when AI detects a match, someone responds to your
            report, or an item is returned.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <BrutalButton type="button" variant="purple" onClick={() => navigate('profile')}>
              Sign In / Register
            </BrutalButton>
            <BrutalButton
              type="button"
              variant="yellow"
              onClick={handleDemoLogin}
              disabled={busy}
            >
              Demo Student Sign In (Alex)
            </BrutalButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#8056F5]">
            Real-Time Alerts
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] mt-1">
            Notifications
          </h1>
          <p className="text-sm text-neutral-700 mt-1">
            You have <span className="font-mono-num font-bold">{unreadCount}</span> unread{' '}
            {unreadCount === 1 ? 'notification' : 'notifications'}.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <BrutalButton
            type="button"
            variant="yellow"
            size="sm"
            onClick={handleMarkAllRead}
            disabled={busy || unreadCount === 0}
          >
            <CheckCheck className="w-4 h-4" />
            Mark All as Read
          </BrutalButton>
          <BrutalButton
            type="button"
            variant="white"
            size="sm"
            onClick={handleClearHistory}
            disabled={busy || notifications.length === 0}
          >
            <Trash2 className="w-4 h-4" />
            Clear History
          </BrutalButton>
        </div>
      </div>

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <div className="brutal-card p-10 bg-[#FFFDF8] text-center space-y-3">
          <Bell className="w-10 h-10 mx-auto text-neutral-400" />
          <h2 className="font-display font-extrabold text-xl text-[#111111]">
            No notifications yet
          </h2>
          <p className="text-sm text-neutral-600 max-w-md mx-auto">
            When RECLAIM AI detects a potential match for your reported items or someone sends a
            response, alerts will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {notifications.map((notif) => {
            const iconBox =
              notif.type === 'match'
                ? 'bg-[#FFD91A]'
                : notif.type === 'returned'
                  ? 'bg-[#55CC42]'
                  : notif.type === 'response'
                    ? 'bg-[#8056F5] text-white'
                    : 'bg-[#FF4D91] text-white';

            const Icon =
              notif.type === 'match'
                ? Sparkles
                : notif.type === 'returned'
                  ? PackageCheck
                  : notif.type === 'response'
                    ? MessageSquare
                    : Bell;

            return (
              <div
                key={notif.id}
                className={`brutal-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  notif.isRead ? 'bg-white opacity-85' : 'bg-[#FFFDF8]'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`w-11 h-11 rounded-xl border-2 border-[#111111] shadow-[2px_2px_0px_#111111] flex items-center justify-center shrink-0 ${iconBox}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-extrabold text-base text-[#111111]">
                        {notif.title}
                      </h3>
                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border border-[#111111] ${
                          notif.isRead ? 'bg-neutral-100 text-neutral-600' : 'bg-[#FF4D91] text-white'
                        }`}
                      >
                        {notif.isRead ? 'Read' : 'Unread'}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-700 leading-relaxed">{notif.message}</p>
                    <p className="text-xs font-mono-num text-neutral-500">
                      {new Date(notif.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(notif.relatedItemId || notif.relatedMatchId) && (
                    <BrutalButton
                      type="button"
                      variant="purple"
                      size="sm"
                      onClick={() => handleViewDetails(notif.relatedItemId, notif.relatedMatchId)}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View Details
                    </BrutalButton>
                  )}
                  {!notif.isRead && (
                    <BrutalButton
                      type="button"
                      variant="white"
                      size="sm"
                      onClick={() => handleMarkRead(notif.id)}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Read
                    </BrutalButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ItemDetailModal item={inspectItem} onClose={() => setInspectItem(null)} />
    </div>
  );
};
