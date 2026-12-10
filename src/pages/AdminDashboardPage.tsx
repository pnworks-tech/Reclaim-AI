import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  PackageCheck,
  PlusCircle,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import type { ItemRecord, MatchRecord, MatchingWeights } from '../types/reclaim';
import {
  BrutalButton,
  ConfirmationModal,
  ImageWithFallback,
  ItemDetailModal,
  StatisticCard,
  StatusBadge,
} from '../components/ui';

const ADMIN_ROWS_PER_PAGE = 15;

export const AdminDashboardPage: React.FC = () => {
  const { user, stats, status, refreshStatusAndStats, navigate, pushToast } = useApp();

  const [tab, setTab] = useState<'reports' | 'recovery' | 'weights'>('reports');
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportPage, setReportPage] = useState(1);

  const [inspectItem, setInspectItem] = useState<ItemRecord | null>(null);
  const [confirmReturnTarget, setConfirmReturnTarget] = useState<{
    kind: 'match' | 'item';
    id: string;
    label: string;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [weights, setWeights] = useState<MatchingWeights>(
    status?.weights || { image: 35, text: 25, category: 15, location: 15, datetime: 10 }
  );

  const loadAll = async () => {
    setLoading(true);
    try {
      const [itemsRes, matchesRes] = await Promise.all([api.listItems(), api.listMatches()]);
      setItems(itemsRes.items);
      setMatches(matchesRes.matches);
      await refreshStatusAndStats();
    } catch (err: any) {
      pushToast(err.message || 'Failed to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    }
  }, [user]);

  useEffect(() => {
    if (status?.weights) setWeights(status.weights);
  }, [status]);

  const totalReportPages = Math.max(1, Math.ceil(items.length / ADMIN_ROWS_PER_PAGE));
  const pagedItems = useMemo(() => {
    const start = (reportPage - 1) * ADMIN_ROWS_PER_PAGE;
    return items.slice(start, start + ADMIN_ROWS_PER_PAGE);
  }, [items, reportPage]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="brutal-card p-8 bg-[#FFFDF8] text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#8056F5] border-2 border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center">
            <Shield className="w-7 h-7 text-white" />
          </div>
          <h1 className="font-display font-extrabold text-3xl text-[#111111]">
            Admin Access Required
          </h1>
          <p className="text-sm text-neutral-700 max-w-md mx-auto">
            This recovery dashboard is restricted to administrators. Sign in on the Admin Access
            tab to manage reports and confirm returned items.
          </p>
          <BrutalButton type="button" variant="purple" onClick={() => navigate('profile')}>
            Go to Admin Sign In
          </BrutalButton>
        </div>
      </div>
    );
  }

  const handleStatusChange = async (id: string, nextStatus: ItemRecord['status']) => {
    try {
      await api.adminUpdateItemStatus(id, nextStatus);
      await loadAll();
      pushToast(`Report status updated to ${nextStatus}.`, 'success');
    } catch (err: any) {
      pushToast(err.message || 'Status update failed.', 'error');
    }
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await api.deleteItem(id);
      await loadAll();
      pushToast('Report removed.', 'info');
    } catch (err: any) {
      pushToast(err.message || 'Could not remove report.', 'error');
    }
  };

  const handleConfirmReturned = async () => {
    if (!confirmReturnTarget) return;
    setConfirmBusy(true);
    try {
      if (confirmReturnTarget.kind === 'match') {
        await api.adminConfirmMatchReturned(confirmReturnTarget.id);
      } else {
        await api.adminUpdateItemStatus(confirmReturnTarget.id, 'Returned');
      }
      setConfirmReturnTarget(null);
      await loadAll();
      pushToast('Item marked as successfully returned!', 'success');
    } catch (err: any) {
      pushToast(err.message || 'Failed to mark as returned.', 'error');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleSaveWeights = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminUpdateWeights(weights);
      await refreshStatusAndStats();
      pushToast('Matching weights updated!', 'success');
    } catch (err: any) {
      pushToast(err.message || 'Could not save weights.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Simple Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111]">
            Admin Dashboard
          </h1>
          <p className="text-sm text-neutral-700 mt-1">
            Check new reports, review matched items, and mark items as returned.
          </p>
        </div>
        <BrutalButton type="button" variant="yellow" onClick={loadAll}>
          Refresh List
        </BrutalButton>
      </div>

      {/* ONLY FOUR SIMPLE STATISTIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatisticCard
          label="Total Reports"
          value={stats?.totalReports ?? items.length}
          icon={<ClipboardList className="w-7 h-7 text-[#111111]" />}
          accentBg="bg-[#FFD91A]"
        />
        <StatisticCard
          label="Items Waiting"
          value={stats?.itemsWaiting ?? 0}
          icon={<Clock className="w-7 h-7 text-white" />}
          accentBg="bg-[#8056F5]"
        />
        <StatisticCard
          label="Items Returned"
          value={stats?.itemsReturned ?? 0}
          icon={<PackageCheck className="w-7 h-7 text-[#111111]" />}
          accentBg="bg-[#55CC42]"
        />
        <StatisticCard
          label="New Reports"
          value={stats?.newReports ?? 0}
          icon={<PlusCircle className="w-7 h-7 text-white" />}
          accentBg="bg-[#FF4D91]"
        />
      </div>

      {/* Simple Navigation Tabs */}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setTab('reports')}
          aria-pressed={tab === 'reports'}
          className={`px-5 py-3 rounded-xl border-[2.5px] border-[#111111] font-display font-extrabold text-sm cursor-pointer ${
            tab === 'reports'
              ? 'bg-[#FFD91A] shadow-[4px_4px_0px_#111111]'
              : 'bg-white hover:bg-neutral-100'
          }`}
        >
          Recent Reports ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('recovery')}
          aria-pressed={tab === 'recovery'}
          className={`px-5 py-3 rounded-xl border-[2.5px] border-[#111111] font-display font-extrabold text-sm cursor-pointer ${
            tab === 'recovery'
              ? 'bg-[#55CC42] shadow-[4px_4px_0px_#111111]'
              : 'bg-white hover:bg-neutral-100'
          }`}
        >
          Recovery Management ({matches.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('weights')}
          aria-pressed={tab === 'weights'}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl border-[2.5px] border-[#111111] font-display font-extrabold text-sm cursor-pointer ${
            tab === 'weights'
              ? 'bg-[#8056F5] text-white shadow-[4px_4px_0px_#111111]'
              : 'bg-white hover:bg-neutral-100'
          }`}
        >
          <Sliders className="w-4 h-4" />
          AI Weights
        </button>
      </div>

      {/* TAB 1: RECENT REPORTS (ULTRA SIMPLE) */}
      {tab === 'reports' && (
        <div className="brutal-card bg-[#FFFDF8] overflow-hidden">
          <div className="px-6 py-4 bg-white border-b-[2.5px] border-[#111111] flex items-center justify-between gap-4">
            <h2 className="font-display font-extrabold text-xl text-[#111111]">Recent Reports</h2>
            {totalReportPages > 1 && (
              <span className="text-xs font-mono-num font-bold text-neutral-700">
                Page {reportPage} of {totalReportPages}
              </span>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm font-bold text-neutral-700">
              Loading reports...
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-sm font-bold text-neutral-700">
              No reports found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-[#111111] bg-[#FFF5CC] text-xs font-extrabold uppercase text-[#111111]">
                    <th className="py-3.5 px-4">Item Photograph</th>
                    <th className="py-3.5 px-4">Item Name</th>
                    <th className="py-3.5 px-4">Report Type</th>
                    <th className="py-3.5 px-4">Reported Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 text-sm">
                  {pagedItems.map((item) => (
                    <tr key={item.id} className="hover:bg-white">
                      <td className="py-3 px-4">
                        <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-[#111111]">
                          <ImageWithFallback
                            src={item.imageUrl}
                            alt={item.itemName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setInspectItem(item)}
                          className="font-display font-extrabold text-[#111111] hover:underline text-left cursor-pointer"
                        >
                          {item.itemName}
                        </button>
                        <p className="text-xs text-neutral-700">{item.location}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-1 text-xs font-extrabold rounded-lg border-2 border-[#111111] uppercase ${
                            item.reportType === 'lost'
                              ? 'bg-[#FF4D91] text-white'
                              : 'bg-[#55CC42] text-[#111111]'
                          }`}
                        >
                          {item.reportType === 'lost' ? 'Lost' : 'Found'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs font-bold text-neutral-700">
                        {item.date}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {item.status === 'New' && (
                            <BrutalButton
                              type="button"
                              variant="yellow"
                              size="sm"
                              onClick={() => handleStatusChange(item.id, 'Waiting')}
                            >
                              Approve
                            </BrutalButton>
                          )}
                          {item.status !== 'Returned' && (
                            <BrutalButton
                              type="button"
                              variant="green"
                              size="sm"
                              onClick={() =>
                                setConfirmReturnTarget({
                                  kind: 'item',
                                  id: item.id,
                                  label: item.itemName,
                                })
                              }
                            >
                              Mark as Returned
                            </BrutalButton>
                          )}
                          {item.status !== 'Rejected' && item.status !== 'Returned' && (
                            <BrutalButton
                              type="button"
                              variant="white"
                              size="sm"
                              onClick={() => handleStatusChange(item.id, 'Rejected')}
                            >
                              Reject
                            </BrutalButton>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteReport(item.id)}
                            className="p-2 rounded-lg border-2 border-[#111111] bg-white hover:bg-[#FFE4EE] cursor-pointer"
                            title="Delete report"
                            aria-label={`Delete ${item.itemName}`}
                          >
                            <Trash2 className="w-4 h-4 text-[#D92B70]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalReportPages > 1 && (
            <div className="px-6 py-4 bg-white border-t border-black/10 flex items-center justify-end gap-3">
              <BrutalButton
                type="button"
                variant="white"
                size="sm"
                disabled={reportPage <= 1}
                onClick={() => setReportPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </BrutalButton>
              <BrutalButton
                type="button"
                variant="white"
                size="sm"
                disabled={reportPage >= totalReportPages}
                onClick={() => setReportPage((p) => Math.min(totalReportPages, p + 1))}
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </BrutalButton>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RECOVERY MANAGEMENT (SIMPLE MATCH CARDS + LARGE GREEN BUTTON) */}
      {tab === 'recovery' && (
        <div className="space-y-5">
          {matches.length === 0 ? (
            <div className="brutal-card p-8 bg-[#FFFDF8] text-center space-y-2">
              <Sparkles className="w-8 h-8 mx-auto text-[#8056F5]" />
              <h2 className="font-display font-extrabold text-xl">No matches to review yet</h2>
              <p className="text-sm text-neutral-700">
                When lost and found items match, they will appear here for easy recovery
                confirmation.
              </p>
            </div>
          ) : (
            matches.map((match) => (
              <div
                key={match.id}
                className="brutal-card p-6 bg-[#FFFDF8] flex flex-col lg:flex-row lg:items-center justify-between gap-6"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 flex-1">
                  {/* Lost */}
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-xl overflow-hidden border-2 border-[#111111] shrink-0">
                      <ImageWithFallback
                        src={match.lostItem?.imageUrl}
                        alt={match.lostItem?.itemName || 'Lost Item'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <span className="text-xs font-extrabold uppercase text-[#D92B70]">
                        Lost Item
                      </span>
                      <h3 className="font-display font-extrabold text-base text-[#111111]">
                        {match.lostItem?.itemName}
                      </h3>
                      <p className="text-xs text-neutral-700">
                        Owner: {match.lostItem?.reporterName}
                      </p>
                      <p className="text-xs text-neutral-700">{match.lostItem?.location}</p>
                    </div>
                  </div>

                  {/* Found */}
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-xl overflow-hidden border-2 border-[#111111] shrink-0">
                      <ImageWithFallback
                        src={match.foundItem?.imageUrl}
                        alt={match.foundItem?.itemName || 'Found Item'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <span className="text-xs font-extrabold uppercase text-[#247818]">
                        Found Item
                      </span>
                      <h3 className="font-display font-extrabold text-base text-[#111111]">
                        {match.foundItem?.itemName}
                      </h3>
                      <p className="text-xs text-neutral-700">
                        Finder: {match.foundItem?.reporterName}
                      </p>
                      <p className="text-xs text-neutral-700">{match.foundItem?.location}</p>
                    </div>
                  </div>
                </div>

                {/* Simple Match Score + Large Green Action Button */}
                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-lg bg-[#FFD91A] border-2 border-[#111111] font-mono-num text-sm font-extrabold">
                      {match.overallScore}% Match
                    </span>
                    <StatusBadge status={match.status} />
                  </div>

                  {match.status === 'Returned' ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#247818]">
                      <CheckCircle2 className="w-5 h-5" />
                      Successfully Returned
                    </span>
                  ) : (
                    <BrutalButton
                      type="button"
                      variant="green"
                      size="lg"
                      onClick={() =>
                        setConfirmReturnTarget({
                          kind: 'match',
                          id: match.id,
                          label: `${match.lostItem?.itemName || 'Item'}`,
                        })
                      }
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      Mark as Returned
                    </BrutalButton>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: CONFIGURABLE MATCHING WEIGHTS */}
      {tab === 'weights' && (
        <form onSubmit={handleSaveWeights} className="brutal-card p-6 bg-[#FFFDF8] max-w-xl space-y-4">
          <h2 className="font-display font-extrabold text-xl text-[#111111]">
            Matching Score Weights
          </h2>
          <p className="text-sm text-neutral-700">
            Adjust how much each signal counts toward the match score. Weights automatically normalize
            if an item has no photograph.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['image', 'Image Similarity (%)'],
                ['text', 'Description Similarity (%)'],
                ['category', 'Category (%)'],
                ['location', 'Location Proximity (%)'],
                ['datetime', 'Date & Time (%)'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label htmlFor={`weight-${key}`} className="block text-xs font-extrabold mb-1">
                  {label}
                </label>
                <input
                  id={`weight-${key}`}
                  type="number"
                  min={0}
                  max={100}
                  value={weights[key]}
                  onChange={(e) =>
                    setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="brutal-input w-full px-3.5 py-2 text-sm font-mono-num"
                />
              </div>
            ))}
          </div>
          <BrutalButton type="submit" variant="purple">
            Save Matching Weights
          </BrutalButton>
        </form>
      )}

      <ItemDetailModal item={inspectItem} onClose={() => setInspectItem(null)} />

      <ConfirmationModal
        open={Boolean(confirmReturnTarget)}
        title="Confirm Item Return"
        message="Has this item been successfully returned?"
        confirmLabel="Yes, Returned"
        cancelLabel="Cancel"
        confirmVariant="green"
        onConfirm={handleConfirmReturned}
        onCancel={() => setConfirmReturnTarget(null)}
        loading={confirmBusy}
      />
    </div>
  );
};
