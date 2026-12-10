import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  KeyRound,
  LogOut,
  Shield,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  ITEM_CATEGORIES,
  type ItemRecord,
  type MatchRecord,
} from '../types/reclaim';
import {
  BrutalButton,
  ImageWithFallback,
  StatusBadge,
} from '../components/ui';

export const ProfilePage: React.FC = () => {
  const {
    user,
    setSession,
    logout,
    refreshUser,
    status,
    refreshStatusAndStats,
    navigate,
    pushToast,
  } = useApp();

  // Auth form states
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'admin'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regCampusId, setRegCampusId] = useState('');

  const [adminName, setAdminName] = useState('Campus Admin');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Profile workspace states
  const [profileTab, setProfileTab] = useState<'lost' | 'found' | 'matches' | 'returned'>('lost');
  const [myItems, setMyItems] = useState<ItemRecord[]>([]);
  const [myMatches, setMyMatches] = useState<MatchRecord[]>([]);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCampusId, setEditCampusId] = useState('');
  const [editPhone, setEditPhone] = useState('');

  // Edit own item modal
  const [editingItem, setEditingItem] = useState<ItemRecord | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemDesc, setEditItemDesc] = useState('');
  const [editItemCategory, setEditItemCategory] = useState('');
  const [editItemLocation, setEditItemLocation] = useState('');

  const loadPersonalData = async () => {
    if (!user) return;
    try {
      const [itemsRes, matchesRes] = await Promise.all([
        api.listItems({ mine: true }),
        api.listMatches(true),
      ]);
      setMyItems(itemsRes.items);
      setMyMatches(matchesRes.matches);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    if (user) {
      setEditName(user.name);
      setEditCampusId(user.campusId || '');
      setEditPhone(user.phone || '');
      loadPersonalData();
    }
  }, [user]);

  useEffect(() => {
    if (!editingItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingItem]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await api.login({ email: loginEmail, password: loginPassword });
      setSession(res.token, res.user);
      pushToast(`Welcome back, ${res.user.name}!`, 'success');
    } catch (err: any) {
      setAuthError(err.message || 'Sign in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDemoUser = async (email: string) => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await api.login({ email, password: 'StudentDemo2026!' });
      setSession(res.token, res.user);
      pushToast(`Signed in as ${res.user.name}`, 'success');
    } catch (err: any) {
      setAuthError(err.message || 'Demo sign in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (regPassword !== regConfirm) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await api.register({
        name: regName,
        email: regEmail,
        password: regPassword,
        confirmPassword: regConfirm,
        campusId: regCampusId || undefined,
      });
      setSession(res.token, res.user);
      pushToast('Account created! Welcome to RECLAIM AI.', 'success');
    } catch (err: any) {
      setAuthError(err.message || 'Registration failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const needsClaim = !status?.adminClaimed && !status?.adminPasscodeEnvSet;
      const res = needsClaim
        ? await api.claimAdmin({ name: adminName, email: adminEmail, password: adminPassword })
        : await api.adminLogin({ email: adminEmail, password: adminPassword });
      setSession(res.token, res.user);
      await refreshStatusAndStats();
      pushToast('Signed in with Admin permissions.', 'success');
      navigate('admin');
    } catch (err: any) {
      setAuthError(err.message || 'Admin authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.updateMe({
        name: editName,
        campusId: editCampusId,
        phone: editPhone,
      });
      await refreshUser();
      setEditingProfile(false);
      pushToast('Profile updated.', 'success');
    } catch (err: any) {
      pushToast(err.message || 'Failed to update profile.', 'error');
    }
  };

  const openEditItem = (item: ItemRecord) => {
    setEditingItem(item);
    setEditItemName(item.itemName);
    setEditItemDesc(item.description);
    setEditItemCategory(item.category);
    setEditItemLocation(item.location);
  };

  const handleSaveItemEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      await api.updateItem(editingItem.id, {
        itemName: editItemName,
        description: editItemDesc,
        category: editItemCategory as ItemRecord['category'],
        location: editItemLocation,
      });
      setEditingItem(null);
      await loadPersonalData();
      pushToast('Report updated & re-scanned for AI matches!', 'success');
    } catch (err: any) {
      pushToast(err.message || 'Failed to update report.', 'error');
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await api.deleteItem(id);
      await loadPersonalData();
      await refreshStatusAndStats();
      pushToast('Report deleted.', 'info');
    } catch (err: any) {
      pushToast(err.message || 'Could not delete report.', 'error');
    }
  };

  // SIGNED-OUT AUTH VIEW
  if (!user) {
    const showFirstRunAdminClaim = !status?.adminClaimed && !status?.adminPasscodeEnvSet;

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111]">
            Sign In to RECLAIM AI
          </h1>
          <p className="text-sm text-neutral-700">
            Manage your lost &amp; found reports, check AI matches, and receive real-time alerts.
          </p>
        </div>

        {/* Auth Mode Switcher */}
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-white border-[2.5px] border-[#111111] rounded-2xl shadow-[4px_4px_0px_#111111]">
          <button
            type="button"
            onClick={() => {
              setAuthTab('login');
              setAuthError('');
            }}
            aria-pressed={authTab === 'login'}
            className={`py-2.5 rounded-xl font-display font-extrabold text-xs sm:text-sm cursor-pointer ${
              authTab === 'login' ? 'bg-[#FFD91A] text-[#111111]' : 'text-neutral-700'
            }`}
          >
            Student Login
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('register');
              setAuthError('');
            }}
            aria-pressed={authTab === 'register'}
            className={`py-2.5 rounded-xl font-display font-extrabold text-xs sm:text-sm cursor-pointer ${
              authTab === 'register' ? 'bg-[#55CC42] text-[#111111]' : 'text-neutral-700'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab('admin');
              setAuthError('');
            }}
            aria-pressed={authTab === 'admin'}
            className={`py-2.5 rounded-xl font-display font-extrabold text-xs sm:text-sm cursor-pointer ${
              authTab === 'admin' ? 'bg-[#8056F5] text-white' : 'text-neutral-700'
            }`}
          >
            Admin Access
          </button>
        </div>

        <div className="brutal-card p-6 sm:p-8 bg-[#FFFDF8]">
          {authError && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-[#FFE4EE] border-2 border-[#111111] text-sm font-bold text-[#111111]"
            >
              {authError}
            </div>
          )}

          {authTab === 'login' && (
            <div className="space-y-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-extrabold text-[#111111] mb-1.5"
                  >
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="student@campus.edu"
                    className="brutal-input w-full px-4 py-3 text-sm"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-extrabold text-[#111111] mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="brutal-input w-full px-4 py-3 text-sm"
                    required
                  />
                </div>
                <BrutalButton
                  type="submit"
                  variant="yellow"
                  size="lg"
                  className="w-full"
                  disabled={authBusy}
                >
                  {authBusy ? 'Signing In...' : 'Sign In'}
                </BrutalButton>
              </form>

              <div className="pt-5 border-t border-black/10 space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wide text-neutral-700">
                  Quick Demo Student Accounts
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <BrutalButton
                    type="button"
                    variant="white"
                    size="sm"
                    onClick={() => handleDemoUser('alex@campus.edu')}
                    disabled={authBusy}
                  >
                    Demo: Alex Chen
                  </BrutalButton>
                  <BrutalButton
                    type="button"
                    variant="white"
                    size="sm"
                    onClick={() => handleDemoUser('maya@campus.edu')}
                    disabled={authBusy}
                  >
                    Demo: Maya Patel
                  </BrutalButton>
                </div>
              </div>
            </div>
          )}

          {authTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-sm font-extrabold text-[#111111] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Jordan Lee"
                  className="brutal-input w-full px-4 py-3 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-extrabold text-[#111111] mb-1.5"
                  >
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="jordan@campus.edu"
                    className="brutal-input w-full px-4 py-3 text-sm"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-campus-id"
                    className="block text-sm font-extrabold text-[#111111] mb-1.5"
                  >
                    Campus ID (optional)
                  </label>
                  <input
                    id="reg-campus-id"
                    type="text"
                    value={regCampusId}
                    onChange={(e) => setRegCampusId(e.target.value)}
                    placeholder="STU-2026-001"
                    className="brutal-input w-full px-4 py-3 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-extrabold text-[#111111] mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="brutal-input w-full px-4 py-3 text-sm"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-sm font-extrabold text-[#111111] mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Repeat password"
                    className="brutal-input w-full px-4 py-3 text-sm"
                    required
                  />
                </div>
              </div>
              <BrutalButton
                type="submit"
                variant="green"
                size="lg"
                className="w-full"
                disabled={authBusy}
              >
                {authBusy ? 'Creating Account...' : 'Create Account'}
              </BrutalButton>
            </form>
          )}

          {authTab === 'admin' && (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F2ECFF] border-2 border-[#111111] flex items-start gap-3">
                <Shield className="w-5 h-5 text-[#6238D6] shrink-0 mt-0.5" />
                <div className="text-xs text-[#111111] leading-relaxed">
                  {showFirstRunAdminClaim ? (
                    <>
                      <strong>First-Run Admin Setup:</strong> No admin password has been claimed
                      yet. Choose your admin email and password below to claim admin access. This
                      setup locks permanently after your first admin account is created.
                    </>
                  ) : status?.adminPasscodeEnvSet ? (
                    <>
                      <strong>Admin Passcode Login:</strong> Enter the configured{' '}
                      <code>ADMIN_PASSCODE</code> to access the Recovery Management Dashboard.
                    </>
                  ) : (
                    <>
                      <strong>Admin Sign In:</strong> Sign in using your claimed administrator email
                      and password.
                    </>
                  )}
                </div>
              </div>

              {showFirstRunAdminClaim && (
                <div>
                  <label
                    htmlFor="admin-name"
                    className="block text-sm font-extrabold text-[#111111] mb-1.5"
                  >
                    Admin Name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="brutal-input w-full px-4 py-3 text-sm"
                    required
                  />
                </div>
              )}

              {(!status?.adminPasscodeEnvSet || showFirstRunAdminClaim) && (
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-sm font-extrabold text-[#111111] mb-1.5"
                  >
                    Admin Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@campus.edu"
                    className="brutal-input w-full px-4 py-3 text-sm"
                    required
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-extrabold text-[#111111] mb-1.5"
                >
                  {status?.adminPasscodeEnvSet ? 'Admin Passcode' : 'Admin Password'}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="brutal-input w-full px-4 py-3 text-sm"
                  required
                />
              </div>

              <BrutalButton
                type="submit"
                variant="purple"
                size="lg"
                className="w-full"
                disabled={authBusy}
              >
                <KeyRound className="w-4 h-4" />
                {authBusy
                  ? 'Verifying...'
                  : showFirstRunAdminClaim
                    ? 'Claim Admin Access & Open Dashboard'
                    : 'Sign In as Admin'}
              </BrutalButton>
            </form>
          )}
        </div>
      </div>
    );
  }

  // SIGNED-IN USER PROFILE VIEW
  const myLost = myItems.filter((i) => i.reportType === 'lost' && i.status !== 'Returned');
  const myFound = myItems.filter((i) => i.reportType === 'found' && i.status !== 'Returned');
  const myReturned = myItems.filter((i) => i.status === 'Returned');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* User Header Card */}
      <div className="brutal-card p-6 sm:p-8 bg-[#FFD91A] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#FFFDF8] border-[2.5px] border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center shrink-0">
            {user.role === 'admin' ? (
              <Shield className="w-8 h-8 text-[#8056F5]" />
            ) : (
              <User className="w-8 h-8 text-[#111111]" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111111]">
                {user.name}
              </h1>
              <span className="px-2.5 py-0.5 text-xs font-extrabold uppercase bg-white border-2 border-[#111111] rounded-lg">
                {user.role}
              </span>
            </div>
            <p className="text-sm font-semibold text-[#111111]/85 mt-0.5">
              {user.email}
              {user.campusId ? ` · ID: ${user.campusId}` : ''}
              {user.phone ? ` · ${user.phone}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.role === 'admin' && (
            <BrutalButton type="button" variant="purple" size="sm" onClick={() => navigate('admin')}>
              <Shield className="w-4 h-4" />
              Admin Dashboard
            </BrutalButton>
          )}
          <BrutalButton
            type="button"
            variant="white"
            size="sm"
            onClick={() => setEditingProfile((v) => !v)}
          >
            <Edit3 className="w-4 h-4" />
            Edit Profile
          </BrutalButton>
          <BrutalButton type="button" variant="dark" size="sm" onClick={logout}>
            <LogOut className="w-4 h-4" />
            Logout
          </BrutalButton>
        </div>
      </div>

      {/* Inline Edit Profile Form */}
      {editingProfile && (
        <form onSubmit={handleSaveProfile} className="brutal-card p-6 bg-[#FFFDF8] space-y-4">
          <h2 className="font-display font-extrabold text-lg text-[#111111]">Edit Profile</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="edit-profile-name" className="block text-xs font-extrabold mb-1">
                Full Name
              </label>
              <input
                id="edit-profile-name"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="brutal-input w-full px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label htmlFor="edit-profile-campus" className="block text-xs font-extrabold mb-1">
                Campus ID
              </label>
              <input
                id="edit-profile-campus"
                type="text"
                value={editCampusId}
                onChange={(e) => setEditCampusId(e.target.value)}
                className="brutal-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-profile-phone" className="block text-xs font-extrabold mb-1">
                Phone
              </label>
              <input
                id="edit-profile-phone"
                type="text"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="brutal-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <BrutalButton
              type="button"
              variant="white"
              size="sm"
              onClick={() => setEditingProfile(false)}
            >
              Cancel
            </BrutalButton>
            <BrutalButton type="submit" variant="green" size="sm">
              Save Changes
            </BrutalButton>
          </div>
        </form>
      )}

      {/* Personal Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'lost', label: `My Lost Items (${myLost.length})` },
          { id: 'found', label: `My Found Items (${myFound.length})` },
          { id: 'matches', label: `My Potential Matches (${myMatches.length})` },
          { id: 'returned', label: `My Returned Items (${myReturned.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setProfileTab(t.id as any)}
            aria-pressed={profileTab === t.id}
            className={`px-4 py-2.5 rounded-xl border-2 border-[#111111] font-display font-bold text-sm cursor-pointer transition-colors ${
              profileTab === t.id
                ? 'bg-[#8056F5] text-white shadow-[3px_3px_0px_#111111]'
                : 'bg-white text-[#111111] hover:bg-neutral-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {profileTab === 'matches' ? (
        myMatches.length === 0 ? (
          <div className="brutal-card p-8 text-center space-y-3 bg-[#FFFDF8]">
            <Sparkles className="w-8 h-8 mx-auto text-[#8056F5]" />
            <p className="font-display font-extrabold text-lg">No potential matches yet</p>
            <p className="text-sm text-neutral-700">
              When your reported items match opposite reports, they will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {myMatches.map((m) => (
              <div key={m.id} className="brutal-card p-5 bg-[#FFFDF8] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-lg bg-[#55CC42] border-2 border-[#111111] font-mono-num text-xs font-extrabold">
                    {m.overallScore}% Match
                  </span>
                  <StatusBadge status={m.status} />
                </div>
                <p className="font-display font-extrabold text-base">
                  {m.lostItem?.itemName} &harr; {m.foundItem?.itemName}
                </p>
                <p className="text-xs text-neutral-700">{m.matchingReasons[0]}</p>
                <BrutalButton
                  type="button"
                  variant="purple"
                  size="sm"
                  onClick={() => navigate('matches')}
                >
                  Open in AI Match Center
                </BrutalButton>
              </div>
            ))}
          </div>
        )
      ) : (
        (() => {
          const list =
            profileTab === 'lost' ? myLost : profileTab === 'found' ? myFound : myReturned;
          if (list.length === 0) {
            return (
              <div className="brutal-card p-8 text-center space-y-3 bg-[#FFFDF8]">
                <CheckCircle2 className="w-8 h-8 mx-auto text-neutral-500" />
                <p className="font-display font-extrabold text-lg">No items in this section</p>
                <div className="flex justify-center gap-3 pt-1">
                  <BrutalButton
                    type="button"
                    variant="pink"
                    size="sm"
                    onClick={() => navigate('report-lost')}
                  >
                    Report Lost Item
                  </BrutalButton>
                  <BrutalButton
                    type="button"
                    variant="green"
                    size="sm"
                    onClick={() => navigate('report-found')}
                  >
                    Report Found Item
                  </BrutalButton>
                </div>
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {list.map((item) => (
                <div key={item.id} className="brutal-card p-5 bg-[#FFFDF8] flex gap-4">
                  <div className="w-24 h-24 rounded-xl overflow-hidden border-2 border-[#111111] shrink-0">
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.itemName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-bold text-neutral-700">
                        {item.reportId}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <h3 className="font-display font-extrabold text-base text-[#111111] truncate">
                      {item.itemName}
                    </h3>
                    <p className="text-xs text-neutral-700 line-clamp-2">{item.description}</p>
                    <p className="text-xs font-semibold text-neutral-700">
                      {item.location} · {item.date}
                    </p>
                    {item.status !== 'Returned' && (
                      <div className="flex items-center gap-2 pt-1.5">
                        <BrutalButton
                          type="button"
                          variant="white"
                          size="sm"
                          onClick={() => openEditItem(item)}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </BrutalButton>
                        <BrutalButton
                          type="button"
                          variant="pink"
                          size="sm"
                          onClick={() => handleDeleteItem(item.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </BrutalButton>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        })()
      )}

      {/* Edit Own Report Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-report-modal-title"
        >
          <form onSubmit={handleSaveItemEdit} className="brutal-card w-full max-w-lg bg-[#FFFDF8] p-6 space-y-4">
            <h3
              id="edit-report-modal-title"
              className="font-display font-extrabold text-xl text-[#111111]"
            >
              Edit Report ({editingItem.reportId})
            </h3>
            <div>
              <label htmlFor="edit-item-name" className="block text-xs font-extrabold mb-1">
                Item Name
              </label>
              <input
                id="edit-item-name"
                type="text"
                value={editItemName}
                onChange={(e) => setEditItemName(e.target.value)}
                className="brutal-input w-full px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label htmlFor="edit-item-category" className="block text-xs font-extrabold mb-1">
                Category
              </label>
              <select
                id="edit-item-category"
                value={editItemCategory}
                onChange={(e) => setEditItemCategory(e.target.value)}
                className="brutal-input w-full px-3.5 py-2.5 text-sm bg-white"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-item-location" className="block text-xs font-extrabold mb-1">
                Location
              </label>
              <input
                id="edit-item-location"
                type="text"
                value={editItemLocation}
                onChange={(e) => setEditItemLocation(e.target.value)}
                className="brutal-input w-full px-3.5 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label htmlFor="edit-item-desc" className="block text-xs font-extrabold mb-1">
                Description
              </label>
              <textarea
                id="edit-item-desc"
                rows={3}
                value={editItemDesc}
                onChange={(e) => setEditItemDesc(e.target.value)}
                className="brutal-input w-full p-3 text-sm"
                required
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <BrutalButton type="button" variant="white" onClick={() => setEditingItem(null)}>
                Cancel
              </BrutalButton>
              <BrutalButton type="submit" variant="green">
                Save &amp; Re-Match
              </BrutalButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
