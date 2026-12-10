import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Flag,
  MapPin,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import type { ItemRecord, MatchRecord } from '../types/reclaim';
import {
  BrutalButton,
  ContactRespondModal,
  ImageWithFallback,
  ItemDetailModal,
  StatisticCard,
  StatusBadge,
} from '../components/ui';

function getConfidenceTier(score: number): {
  label: string;
  badgeClass: string;
  barClass: string;
} {
  if (score >= 85) {
    return {
      label: 'Very Strong Match',
      badgeClass: 'bg-[#55CC42] text-[#111111]',
      barClass: 'bg-[#55CC42]',
    };
  }
  if (score >= 70) {
    return {
      label: 'Strong Possible Match',
      badgeClass: 'bg-[#C4F542] text-[#111111]',
      barClass: 'bg-[#55CC42]',
    };
  }
  if (score >= 50) {
    return {
      label: 'Moderate Match',
      badgeClass: 'bg-[#FFD91A] text-[#111111]',
      barClass: 'bg-[#FFD91A]',
    };
  }
  return {
    label: 'Low Similarity',
    badgeClass: 'bg-neutral-200 text-[#111111]',
    barClass: 'bg-neutral-400',
  };
}

export const MatchCenterPage: React.FC = () => {
  const { user, status, navigate, pushToast } = useApp();

  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [filterTab, setFilterTab] = useState<'all' | 'mine' | 'strong'>('all');

  const [detailMatch, setDetailMatch] = useState<MatchRecord | null>(null);
  const [detailItem, setDetailItem] = useState<ItemRecord | null>(null);
  const [respondTarget, setRespondTarget] = useState<{
    item: ItemRecord;
    matchId: string;
  } | null>(null);

  const loadMatches = async () => {
    setLoading(true);
    try {
      const res = await api.listMatches();
      setMatches(res.matches);
    } catch (err: any) {
      pushToast(err.message || 'Failed to load matches.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  useEffect(() => {
    if (!detailMatch) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailMatch(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailMatch]);

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (filterTab === 'mine') {
        if (!user) return false;
        return m.lostItem?.userId === user.id || m.foundItem?.userId === user.id;
      }
      if (filterTab === 'strong') {
        return m.overallScore >= 70;
      }
      return true;
    });
  }, [matches, filterTab, user]);

  const summary = useMemo(() => {
    return {
      total: matches.length,
      highConfidence: matches.filter((m) => m.overallScore >= 70).length,
      pending: matches.filter((m) => m.status === 'Pending').length,
      returned: matches.filter((m) => m.status === 'Returned').length,
    };
  }, [matches]);

  const handleRunSweep = async () => {
    if (!user) {
      pushToast('Sign in to trigger an AI matching scan.', 'info');
      navigate('profile');
      return;
    }
    setScanning(true);
    try {
      const res = await api.runMatchingSweep();
      await loadMatches();
      pushToast(`Matching scan completed (${res.processed} pair evaluations checked).`, 'success');
    } catch (err: any) {
      pushToast(err.message || 'Failed to run scan.', 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleReportIncorrect = async (match: MatchRecord) => {
    if (!user) {
      pushToast('Please sign in to report an incorrect match.', 'info');
      navigate('profile');
      return;
    }
    try {
      await api.reportIncorrectMatch(match.id);
      pushToast('Match flagged as incorrect. Thank you for improving accuracy!', 'info');
      loadMatches();
    } catch (err: any) {
      pushToast(err.message || 'Failed to flag match.', 'error');
    }
  };

  const openContact = (match: MatchRecord) => {
    if (!user) {
      pushToast('Please sign in first to contact the other person.', 'info');
      navigate('profile');
      return;
    }
    const target =
      match.lostItem?.userId === user.id ? match.foundItem : match.lostItem || match.foundItem;
    if (target) {
      setRespondTarget({ item: target, matchId: match.id });
    }
  };

  const handleSendInquiry = async (message: string, contactShare: string) => {
    if (!respondTarget) return;
    await api.sendInquiry({
      itemId: respondTarget.item.id,
      matchId: respondTarget.matchId,
      message,
      contactShare,
    });
    pushToast('Notification sent to the other party!', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header + Engine Transparency Notice */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#6238D6]">
            Smart Weighted Matching Engine
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] mt-1">
            AI Match Center
          </h1>
          <p className="text-sm text-neutral-700 mt-1 max-w-2xl">
            Compares lost and found reports across visual cues, description similarity, category,
            location proximity, and date/time — normalizing weights strictly across available
            signals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-xl bg-white border-2 border-[#111111] text-xs font-bold">
            Active Engine:{' '}
            <span className={status?.aiConfigured ? 'text-[#247818]' : 'text-[#6238D6]'}>
              {status?.aiEngineName || 'Local Heuristic (Demo Mode)'}
            </span>
          </div>
          <BrutalButton type="button" variant="purple" onClick={handleRunSweep} disabled={scanning}>
            <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning Reports...' : 'Re-Run Matching'}
          </BrutalButton>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatisticCard
          label="Total Matches Detected"
          value={summary.total}
          icon={<Sparkles className="w-6 h-6 text-[#111111]" />}
          accentBg="bg-[#FFD91A]"
        />
        <StatisticCard
          label="High-Confidence (70%+)"
          value={summary.highConfidence}
          icon={<CheckCircle2 className="w-6 h-6 text-[#111111]" />}
          accentBg="bg-[#55CC42]"
        />
        <StatisticCard
          label="Pending Review"
          value={summary.pending}
          icon={<AlertTriangle className="w-6 h-6 text-white" />}
          accentBg="bg-[#FF4D91]"
        />
        <StatisticCard
          label="Recovered Matches"
          value={summary.returned}
          icon={<CheckCircle2 className="w-6 h-6 text-white" />}
          accentBg="bg-[#8056F5]"
        />
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-white border-[2.5px] border-[#111111] rounded-xl shadow-[3px_3px_0px_#111111]">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            aria-pressed={filterTab === 'all'}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
              filterTab === 'all' ? 'bg-[#FFD91A] text-[#111111]' : 'text-neutral-700'
            }`}
          >
            All Matches ({matches.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('strong')}
            aria-pressed={filterTab === 'strong'}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
              filterTab === 'strong' ? 'bg-[#55CC42] text-[#111111]' : 'text-neutral-700'
            }`}
          >
            Strong 70%+ ({summary.highConfidence})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('mine')}
            aria-pressed={filterTab === 'mine'}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
              filterTab === 'mine' ? 'bg-[#8056F5] text-white' : 'text-neutral-700'
            }`}
          >
            My Reports Only
          </button>
        </div>

        <p className="text-xs font-semibold text-neutral-700">
          Configured Weights: Image {status?.weights.image ?? 35}% · Text {status?.weights.text ?? 25}% ·
          Category {status?.weights.category ?? 15}% · Location {status?.weights.location ?? 15}% · Date{' '}
          {status?.weights.datetime ?? 10}%
        </p>
      </div>

      {/* Match Cards List */}
      {loading ? (
        <div className="brutal-card p-10 text-center text-sm font-bold text-neutral-700">
          Loading AI match comparisons...
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="brutal-card p-10 text-center space-y-3 bg-[#FFFDF8]">
          <p className="font-display font-extrabold text-xl text-[#111111]">
            {filterTab === 'mine' && !user
              ? 'Sign in to view matches for your personal reports'
              : 'No matches found in this view'}
          </p>
          <p className="text-sm text-neutral-700">
            {filterTab === 'mine' && !user
              ? 'Log in with your student account or try the Demo Student login on the Profile page.'
              : 'Submit a lost or found report to automatically compare against existing items.'}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            {filterTab === 'mine' && !user ? (
              <BrutalButton type="button" variant="purple" onClick={() => navigate('profile')}>
                Sign In / Profile
              </BrutalButton>
            ) : (
              <BrutalButton type="button" variant="yellow" onClick={() => navigate('report-lost')}>
                Report an Item
              </BrutalButton>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredMatches.map((match) => {
            const lost = match.lostItem!;
            const found = match.foundItem!;
            const tier = getConfidenceTier(match.overallScore);

            return (
              <article key={match.id} className="brutal-card overflow-hidden bg-[#FFFDF8]">
                {/* Top Match Header Bar */}
                <div className="px-6 py-4 bg-white border-b-[2.5px] border-[#111111] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`px-3 py-1 rounded-xl border-2 border-[#111111] font-display font-extrabold text-sm font-mono-num ${tier.badgeClass}`}
                    >
                      {match.overallScore}% Overall Match
                    </span>
                    <span className="font-display font-extrabold text-sm text-[#111111]">
                      {tier.label}
                    </span>
                    <span className="text-xs font-semibold text-neutral-700">
                      · {match.isAiPowered ? 'Real Gemini AI Match' : match.aiEngineLabel}
                    </span>
                  </div>
                  <StatusBadge status={match.status} />
                </div>

                {/* Side-by-Side Visual Comparison */}
                <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  {/* Lost Item Side */}
                  <div className="lg:col-span-4 space-y-3">
                    <div className="flex items-center justify-between text-xs font-extrabold uppercase text-[#D92B70]">
                      <span>Lost Item</span>
                      <span className="font-mono-num text-neutral-700">{lost.reportId}</span>
                    </div>
                    <div className="rounded-xl overflow-hidden border-2 border-[#111111] h-48">
                      <ImageWithFallback
                        src={lost.imageUrl}
                        alt={lost.itemName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <h3 className="font-display font-extrabold text-lg text-[#111111]">
                        {lost.itemName}
                      </h3>
                      <p className="text-xs text-neutral-700 mt-1 line-clamp-2">
                        {lost.description}
                      </p>
                      <p className="text-xs font-semibold text-neutral-700 mt-2 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#FF4D91] shrink-0" />
                        {lost.location} · {lost.date}
                      </p>
                    </div>
                  </div>

                  {/* Found Item Side */}
                  <div className="lg:col-span-4 space-y-3">
                    <div className="flex items-center justify-between text-xs font-extrabold uppercase text-[#247818]">
                      <span>Found Item</span>
                      <span className="font-mono-num text-neutral-700">{found.reportId}</span>
                    </div>
                    <div className="rounded-xl overflow-hidden border-2 border-[#111111] h-48">
                      <ImageWithFallback
                        src={found.imageUrl}
                        alt={found.itemName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <h3 className="font-display font-extrabold text-lg text-[#111111]">
                        {found.itemName}
                      </h3>
                      <p className="text-xs text-neutral-700 mt-1 line-clamp-2">
                        {found.description}
                      </p>
                      <p className="text-xs font-semibold text-neutral-700 mt-2 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#55CC42] shrink-0" />
                        {found.location} · {found.date}
                      </p>
                    </div>
                  </div>

                  {/* Signal Breakdown & Matching Reasons */}
                  <div className="lg:col-span-4 flex flex-col justify-between gap-4 p-4 rounded-xl bg-white border-2 border-[#111111]">
                    <div className="space-y-3">
                      <h4 className="font-display font-extrabold text-sm text-[#111111]">
                        Signal Breakdown
                      </h4>

                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between font-bold">
                          <span>Image Similarity</span>
                          <span className="font-mono-num">
                            {match.imageScore !== null
                              ? `${match.imageScore}%`
                              : 'Not Used (Text/Location Only)'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between font-bold">
                          <span>Description Similarity</span>
                          <span className="font-mono-num">{match.textScore ?? 0}%</span>
                        </div>
                        <div className="flex items-center justify-between font-bold">
                          <span>Category Match</span>
                          <span className="font-mono-num">{match.categoryScore ?? 0}%</span>
                        </div>
                        <div className="flex items-center justify-between font-bold">
                          <span>Location Proximity</span>
                          <span className="font-mono-num">
                            {match.locationScore !== null ? `${match.locationScore}%` : 'Not Provided'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between font-bold">
                          <span>Date &amp; Time</span>
                          <span className="font-mono-num">
                            {match.dateTimeScore !== null ? `${match.dateTimeScore}%` : 'Not Provided'}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-black/10">
                        <p className="text-xs font-extrabold text-[#111111] mb-1.5">
                          Why It Matched
                        </p>
                        <ul className="space-y-1 text-xs text-neutral-700 list-disc pl-4">
                          {match.matchingReasons.slice(0, 4).map((reason, idx) => (
                            <li key={idx}>{reason}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="space-y-2 pt-2">
                      <div className="grid grid-cols-2 gap-2">
                        <BrutalButton
                          type="button"
                          variant="white"
                          size="sm"
                          onClick={() => setDetailMatch(match)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Details
                        </BrutalButton>
                        <BrutalButton
                          type="button"
                          variant="purple"
                          size="sm"
                          onClick={() => openContact(match)}
                          disabled={match.status === 'Returned'}
                        >
                          <Send className="w-3.5 h-3.5" />
                          Respond
                        </BrutalButton>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleReportIncorrect(match)}
                        className="w-full py-1.5 text-xs font-bold text-neutral-700 hover:text-[#D92B70] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Flag className="w-3 h-3" />
                        Report Incorrect Match
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detailed Match Comparison Modal */}
      {detailMatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-match-title"
        >
          <div className="brutal-card w-full max-w-3xl bg-[#FFFDF8] p-6 my-8 space-y-5">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-black/10">
              <div>
                <h3
                  id="detail-match-title"
                  className="font-display font-extrabold text-2xl text-[#111111]"
                >
                  Match Comparison — {detailMatch.overallScore}%
                </h3>
                <p className="text-xs font-semibold text-neutral-700">
                  Signals used: {detailMatch.availableSignals.join(', ')} ·{' '}
                  {detailMatch.aiEngineLabel}
                </p>
              </div>
              <BrutalButton type="button" variant="white" size="sm" onClick={() => setDetailMatch(null)}>
                Close
              </BrutalButton>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                { label: 'Lost Report', item: detailMatch.lostItem! },
                { label: 'Found Report', item: detailMatch.foundItem! },
              ].map(({ label, item }) => (
                <div key={item.id} className="p-4 rounded-xl bg-white border-2 border-[#111111] space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span>{label}</span>
                    <span className="font-mono-num">{item.reportId}</span>
                  </div>
                  <ImageWithFallback
                    src={item.imageUrl}
                    alt={item.itemName}
                    className="w-full h-44 object-cover rounded-lg border border-[#111111]"
                  />
                  <h4 className="font-display font-extrabold text-base">{item.itemName}</h4>
                  <p className="text-xs text-neutral-700">{item.description}</p>
                  <p className="text-xs font-semibold">
                    Color: {item.color} {item.brand ? `· Brand: ${item.brand}` : ''}
                  </p>
                  <p className="text-xs text-neutral-700">
                    {item.location} · {item.date} {item.time}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailMatch(null);
                      setDetailItem(item);
                    }}
                    className="text-xs font-extrabold text-[#6238D6] hover:underline cursor-pointer"
                  >
                    Inspect Full Item Report
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3">
              <BrutalButton
                type="button"
                variant="purple"
                onClick={() => {
                  const m = detailMatch;
                  setDetailMatch(null);
                  openContact(m);
                }}
              >
                <Send className="w-4 h-4" />
                Contact / Respond
              </BrutalButton>
            </div>
          </div>
        </div>
      )}

      <ItemDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onRespond={(item) => {
          if (!user) {
            navigate('profile');
            return;
          }
          setRespondTarget({ item, matchId: '' });
        }}
      />

      <ContactRespondModal
        open={Boolean(respondTarget)}
        targetItem={respondTarget?.item || null}
        onClose={() => setRespondTarget(null)}
        onSend={handleSendInquiry}
        defaultContact={user?.email || ''}
      />
    </div>
  );
};
