import React, { useState } from 'react';
import { Bell, Menu, Shield, User, X } from 'lucide-react';
import { useApp, type PageRoute } from '../context/AppContext';
import { ReclaimLogo } from './ReclaimLogo';

export const Navbar: React.FC = () => {
  const { page, navigate, user, unreadCount } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: PageRoute; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'report-lost', label: 'Report Lost' },
    { id: 'report-found', label: 'Report Found' },
    { id: 'find-items', label: 'Find Items' },
    { id: 'matches', label: 'AI Match Center' },
  ];

  const handleNav = (id: PageRoute) => {
    navigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFFDF8] border-b-[2.5px] border-[#111111]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Logo */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8056F5] rounded-xl"
          aria-label="RECLAIM AI Home"
        >
          <ReclaimLogo size="sm" />
        </button>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`text-sm font-bold whitespace-nowrap shrink-0 px-2 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FFD91A] text-[#111111] border-2 border-[#111111] shadow-[2px_2px_0px_#111111]'
                    : 'text-[#111111] hover:underline underline-offset-4 decoration-2'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              aria-current={page === 'admin' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 text-sm font-bold whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                page === 'admin'
                  ? 'bg-[#8056F5] text-white border-2 border-[#111111] shadow-[2px_2px_0px_#111111]'
                  : 'text-[#6238D6] hover:underline underline-offset-4 decoration-2'
              }`}
            >
              <Shield className="w-4 h-4" />
              Admin
            </button>
          )}
        </nav>

        {/* Zone 3: Notifications Bell + User Profile / Sign In */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('notifications')}
            aria-current={page === 'notifications' ? 'page' : undefined}
            className={`relative p-2.5 rounded-xl border-2 border-[#111111] transition-transform cursor-pointer ${
              page === 'notifications'
                ? 'bg-[#FFD91A] shadow-[2px_2px_0px_#111111]'
                : 'bg-white shadow-[3px_3px_0px_#111111] hover:-translate-y-0.5'
            }`}
            aria-label={`Notifications (${unreadCount} unread)`}
          >
            <Bell className="w-5 h-5 text-[#111111]" />
            {unreadCount > 0 && (
              <span className="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-[#FF4D91] text-white border-2 border-[#111111] text-[11px] font-extrabold font-mono-num flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNav('profile')}
            aria-current={page === 'profile' ? 'page' : undefined}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border-2 border-[#111111] font-display font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer transition-transform ${
              page === 'profile'
                ? 'bg-[#8056F5] text-white shadow-[2px_2px_0px_#111111]'
                : 'bg-[#FFD91A] text-[#111111] shadow-[3px_3px_0px_#111111] hover:-translate-y-0.5'
            }`}
          >
            <User className="w-4 h-4 shrink-0" />
            <span className="max-w-[120px] truncate">
              {user ? user.name.split(' ')[0] : 'Sign In'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl border-2 border-[#111111] bg-white shadow-[3px_3px_0px_#111111] cursor-pointer"
            aria-label="Toggle mobile menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          className="lg:hidden border-t-2 border-[#111111] bg-[#FFFDF8] px-4 py-4 space-y-2"
          aria-label="Mobile Navigation"
        >
          {navItems.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full text-left px-4 py-2.5 rounded-xl font-display font-bold text-sm border-2 border-[#111111] cursor-pointer ${
                  active ? 'bg-[#FFD91A] shadow-[3px_3px_0px_#111111]' : 'bg-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav('notifications')}
            aria-current={page === 'notifications' ? 'page' : undefined}
            className={`w-full text-left px-4 py-2.5 rounded-xl font-display font-bold text-sm border-2 border-[#111111] flex items-center justify-between cursor-pointer ${
              page === 'notifications' ? 'bg-[#FFD91A]' : 'bg-white'
            }`}
          >
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-mono-num rounded-md bg-[#FF4D91] text-white border border-[#111111]">
                {unreadCount} new
              </span>
            )}
          </button>
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              aria-current={page === 'admin' ? 'page' : undefined}
              className={`w-full text-left px-4 py-2.5 rounded-xl font-display font-bold text-sm border-2 border-[#111111] cursor-pointer ${
                page === 'admin' ? 'bg-[#8056F5] text-white' : 'bg-white text-[#6238D6]'
              }`}
            >
              Admin Dashboard
            </button>
          )}
        </nav>
      )}
    </header>
  );
};
