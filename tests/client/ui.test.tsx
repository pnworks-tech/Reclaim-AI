// @vitest-environment jsdom
import React, { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider, useApp } from '../../src/context/AppContext';
import { ProfilePage } from '../../src/pages/ProfilePage';
import { ReportPage } from '../../src/pages/ReportPage';
import { FindItemsPage } from '../../src/pages/FindItemsPage';
import { MatchCenterPage } from '../../src/pages/MatchCenterPage';
import { NotificationsPage } from '../../src/pages/NotificationsPage';
import { AdminDashboardPage } from '../../src/pages/AdminDashboardPage';
import { api, setAuthToken } from '../../src/lib/api';
import type {
  ItemRecord,
  MatchRecord,
  NotificationRecord,
  PlatformStats,
  PlatformStatus,
  UserProfile,
} from '../../src/types/reclaim';

// Mock MapView because Leaflet requires live layout dimensions unavailable in JSDOM
vi.mock('../../src/components/MapView', () => ({
  MapView: ({ onSelectPosition }: { onSelectPosition?: (lat: number, lng: number) => void }) => (
    <div data-testid="mock-map-view">
      <button type="button" onClick={() => onSelectPosition?.(37.8722, -122.2595)}>
        Select Map Pin
      </button>
    </div>
  ),
}));

const MOCK_STATUS: PlatformStatus = {
  dbMode: 'local-demo',
  aiConfigured: false,
  aiEngineName: 'Local Heuristic (Demo Mode)',
  adminClaimed: false,
  adminPasscodeEnvSet: false,
  weights: { image: 35, text: 25, category: 15, location: 15, datetime: 10 },
};

const MOCK_STATS: PlatformStats = {
  totalReports: 6,
  itemsWaiting: 3,
  itemsReturned: 1,
  newReports: 2,
  potentialMatches: 2,
  highConfidenceMatches: 1,
  isDemoData: true,
};

const MOCK_USER: UserProfile = {
  id: 'user-alex',
  name: 'Alex Chen',
  email: 'alex@campus.edu',
  role: 'user',
  campusId: 'STU-2026-419',
  createdAt: new Date().toISOString(),
};

const MOCK_ADMIN: UserProfile = {
  id: 'admin-1',
  name: 'Campus Admin',
  email: 'admin@campus.edu',
  role: 'admin',
  createdAt: new Date().toISOString(),
};

const MOCK_ITEMS: ItemRecord[] = [
  {
    id: 'item-1',
    reportId: 'REC-L-101',
    userId: 'user-alex',
    reporterName: 'Alex Chen',
    reportType: 'lost',
    itemName: 'Black Leather Wallet',
    category: 'Wallets and Money',
    description: 'Black leather bifold wallet with red emblem.',
    color: 'Black',
    date: '2026-05-01',
    time: '14:00',
    location: 'Main Campus Library',
    latitude: 37.8722,
    longitude: -122.2595,
    status: 'Matched',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'item-2',
    reportId: 'REC-F-202',
    userId: 'user-maya',
    reporterName: 'Maya Patel',
    reportType: 'found',
    itemName: 'Silver MacBook Laptop',
    category: 'Electronics',
    description: 'Silver aluminum laptop found in lecture hall.',
    color: 'Silver',
    date: '2026-05-02',
    time: '16:00',
    location: 'Engineering Lecture Hall',
    latitude: 37.8744,
    longitude: -122.2582,
    status: 'New',
    createdAt: new Date().toISOString(),
  },
];

const MOCK_MATCHES: MatchRecord[] = [
  {
    id: 'match-1',
    lostItemId: 'item-1',
    foundItemId: 'item-2',
    lostItem: MOCK_ITEMS[0],
    foundItem: { ...MOCK_ITEMS[1], itemName: 'Dark Wallet Found', category: 'Wallets and Money' },
    overallScore: 86,
    imageScore: null,
    textScore: 82,
    categoryScore: 100,
    locationScore: 90,
    dateTimeScore: 78,
    availableSignals: ['text', 'category', 'location', 'datetime'],
    isAiPowered: false,
    aiEngineLabel: 'Local Heuristic (Demo Mode)',
    matchingReasons: ['Same category: Wallets and Money', 'Reported within 150 meters'],
    status: 'Pending',
    reportedIncorrectBy: [],
    createdAt: new Date().toISOString(),
  },
];

const MOCK_NOTIFICATIONS: NotificationRecord[] = [
  {
    id: 'notif-1',
    userId: 'user-alex',
    title: 'Possible Match Found!',
    message: 'We found a dark wallet near Main Campus Library (86% match).',
    type: 'match',
    relatedItemId: 'item-1',
    relatedMatchId: 'match-1',
    isRead: false,
    createdAt: new Date().toISOString(),
  },
];

const SessionBootstrap: React.FC<{ user: UserProfile | null; children: React.ReactNode }> = ({
  user,
  children,
}) => {
  const { setSession } = useApp();
  useEffect(() => {
    if (user) {
      setSession('mock-jwt-token', user);
    }
  }, [user, setSession]);
  return <>{children}</>;
};

describe('RECLAIM AI Frontend UI Flows (React Testing Library)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setAuthToken(null);
    vi.spyOn(api, 'getStatus').mockResolvedValue(MOCK_STATUS);
    vi.spyOn(api, 'getStats').mockResolvedValue(MOCK_STATS);
    vi.spyOn(api, 'listNotifications').mockResolvedValue({ notifications: MOCK_NOTIFICATIONS });
    vi.spyOn(api, 'getStreamTicket').mockRejectedValue(new Error('No SSE in JSDOM'));
  });

  it('allows registration & student login via ProfilePage', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(api, 'register').mockResolvedValue({
      token: 'jwt-new',
      user: { ...MOCK_USER, name: 'Jordan Lee', email: 'jordan@campus.edu' },
    });
    vi.spyOn(api, 'listItems').mockResolvedValue({ items: [] });
    vi.spyOn(api, 'listMatches').mockResolvedValue({ matches: [] });

    render(
      <AppProvider>
        <ProfilePage />
      </AppProvider>
    );

    await user.click(screen.getByRole('button', { name: /Register/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Jordan Lee');
    await user.type(screen.getByLabelText(/^Email$/i), 'jordan@campus.edu');
    await user.type(screen.getByLabelText(/^Password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/Confirm Password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => expect(registerSpy).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Jordan Lee')).toBeInTheDocument();
  });

  it('validates image uploads and submits a lost item report on ReportPage', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const createItemSpy = vi.spyOn(api, 'createItem').mockResolvedValue({
      item: MOCK_ITEMS[0],
      matchesFound: 1,
      matches: MOCK_MATCHES,
    });

    render(
      <AppProvider>
        <SessionBootstrap user={MOCK_USER}>
          <ReportPage reportType="lost" />
        </SessionBootstrap>
      </AppProvider>
    );

    // Reject non-image file upload
    const fileInput = document.getElementById('report-item-photo') as HTMLInputElement;
    const badFile = new File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' });
    await user.upload(fileInput, badFile);
    expect(
      await screen.findByText(/Please upload a JPEG, PNG, WEBP, or GIF photograph/i)
    ).toBeInTheDocument();

    // Fill out required fields and submit
    await user.type(screen.getByLabelText(/1\. Item Name/i), 'Black Leather Wallet');
    await user.type(
      screen.getByLabelText(/3\. Item Description/i),
      'Black leather bifold wallet with red stitched shield emblem.'
    );
    await user.type(screen.getByLabelText(/5\. Item Color/i), 'Black');
    await user.click(screen.getByRole('button', { name: /Submit Lost Item Report/i }));

    await waitFor(() => expect(createItemSpy).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText(/Your lost item has been successfully reported!/i)
    ).toBeInTheDocument();
  });

  it('filters items by search query, category, and report type on FindItemsPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'listItems').mockResolvedValue({ items: MOCK_ITEMS });

    render(
      <AppProvider>
        <FindItemsPage />
      </AppProvider>
    );

    expect(
      await screen.findByRole('heading', { name: 'Black Leather Wallet' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Silver MacBook Laptop' })
    ).toBeInTheDocument();

    // Filter by category
    await user.selectOptions(screen.getByLabelText(/Filter by category/i), 'Electronics');
    expect(
      screen.queryByRole('heading', { name: 'Black Leather Wallet' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Silver MacBook Laptop' })
    ).toBeInTheDocument();

    // Reset & search by keyword
    await user.click(screen.getByRole('button', { name: /Reset/i }));
    await user.type(screen.getByLabelText(/Search lost and found items/i), 'Wallet');
    expect(
      screen.getByRole('heading', { name: 'Black Leather Wallet' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Silver MacBook Laptop' })
    ).not.toBeInTheDocument();

    // Reset & filter by nearby location preset + 0.5 km radius around Main Campus Library
    await user.click(screen.getByRole('button', { name: /Reset/i }));
    await user.selectOptions(
      screen.getByLabelText(/Select nearby location landmark/i),
      'Main Campus Library'
    );
    await user.selectOptions(screen.getByLabelText(/Location radius/i), '0.5');
    expect(
      screen.getByRole('heading', { name: 'Black Leather Wallet' })
    ).toBeInTheDocument();
  });

  it('submits a found item report via ReportPage', async () => {
    const user = userEvent.setup();
    const createItemSpy = vi.spyOn(api, 'createItem').mockResolvedValue({
      item: { ...MOCK_ITEMS[1], reportType: 'found', reportId: 'REC-F-999' },
      matchesFound: 0,
      matches: [],
    });

    render(
      <AppProvider>
        <SessionBootstrap user={MOCK_USER}>
          <ReportPage reportType="found" />
        </SessionBootstrap>
      </AppProvider>
    );

    await user.type(screen.getByLabelText(/1\. Item Name/i), 'Found Silver Keychain');
    await user.type(
      screen.getByLabelText(/3\. Item Description/i),
      'Found a set of three brass keys on a blue campus lanyard.'
    );
    await user.type(screen.getByLabelText(/5\. Item Color/i), 'Silver');
    await user.click(screen.getByRole('button', { name: /Submit Found Item Report/i }));

    await waitFor(() => expect(createItemSpy).toHaveBeenCalledTimes(1));
    expect(createItemSpy.mock.calls[0][0].reportType).toBe('found');
    expect(
      await screen.findByText(/Thank you for helping someone find their belongings!/i)
    ).toBeInTheDocument();
  });

  it('displays match breakdown and flags incorrect matches on MatchCenterPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'listMatches').mockResolvedValue({ matches: MOCK_MATCHES });
    const flagSpy = vi
      .spyOn(api, 'reportIncorrectMatch')
      .mockResolvedValue({ match: { ...MOCK_MATCHES[0], status: 'Dismissed' } });

    render(
      <AppProvider>
        <SessionBootstrap user={MOCK_USER}>
          <MatchCenterPage />
        </SessionBootstrap>
      </AppProvider>
    );

    expect(await screen.findByText('86% Overall Match')).toBeInTheDocument();
    expect(screen.getByText(/Not Used \(Text\/Location Only\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Report Incorrect Match/i }));
    await waitFor(() => expect(flagSpy).toHaveBeenCalledWith('match-1'));
  });

  it('displays unread notifications and marks them read on NotificationsPage', async () => {
    const user = userEvent.setup();
    const markOneSpy = vi
      .spyOn(api, 'markNotificationRead')
      .mockResolvedValue({ notification: { ...MOCK_NOTIFICATIONS[0], isRead: true } });
    const markAllSpy = vi
      .spyOn(api, 'markAllNotificationsRead')
      .mockResolvedValue({ ok: true });

    render(
      <AppProvider>
        <SessionBootstrap user={MOCK_USER}>
          <NotificationsPage />
        </SessionBootstrap>
      </AppProvider>
    );

    expect(await screen.findByText('Possible Match Found!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mark Read/i }));
    await waitFor(() => expect(markOneSpy).toHaveBeenCalledWith('notif-1'));

    await user.click(screen.getByRole('button', { name: /Mark All as Read/i }));
    await waitFor(() => expect(markAllSpy).toHaveBeenCalledTimes(1));
  });

  it('manages reports and confirms item return on AdminDashboardPage', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'listItems').mockResolvedValue({ items: MOCK_ITEMS });
    vi.spyOn(api, 'listMatches').mockResolvedValue({ matches: MOCK_MATCHES });
    const approveSpy = vi
      .spyOn(api, 'adminUpdateItemStatus')
      .mockResolvedValue({ item: { ...MOCK_ITEMS[1], status: 'Waiting' } });
    const returnSpy = vi
      .spyOn(api, 'adminConfirmMatchReturned')
      .mockResolvedValue({ match: { ...MOCK_MATCHES[0], status: 'Returned' } });

    render(
      <AppProvider>
        <SessionBootstrap user={MOCK_ADMIN}>
          <AdminDashboardPage />
        </SessionBootstrap>
      </AppProvider>
    );

    expect(
      await screen.findByRole('button', { name: 'Silver MacBook Laptop' })
    ).toBeInTheDocument();

    // Approve New report -> Waiting
    await user.click(screen.getByRole('button', { name: /^Approve$/i }));
    await waitFor(() => expect(approveSpy).toHaveBeenCalledWith('item-2', 'Waiting'));

    // Switch to Recovery Management tab & confirm match return
    await user.click(screen.getByRole('button', { name: /Recovery Management/i }));
    await user.click(await screen.findByRole('button', { name: /Mark as Returned/i }));
    await user.click(await screen.findByRole('button', { name: /Yes, Returned/i }));

    await waitFor(() => expect(returnSpy).toHaveBeenCalledWith('match-1'));
  });
});
