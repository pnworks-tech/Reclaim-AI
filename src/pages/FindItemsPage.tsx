import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  List,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  CAMPUS_LOCATION_PRESETS,
  DEFAULT_CAMPUS_CENTER,
  ITEM_CATEGORIES,
  type ItemRecord,
} from '../types/reclaim';
import {
  BrutalButton,
  ContactRespondModal,
  ImageWithFallback,
  ItemDetailModal,
  StatusBadge,
} from '../components/ui';
import { MapView } from '../components/MapView';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const ITEMS_PER_PAGE = 12;

export const FindItemsPage: React.FC = () => {
  const { globalSearchQuery, setGlobalSearchQuery, user, navigate, pushToast } = useApp();

  const [items, setItems] = useState<ItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchText, setSearchText] = useState(globalSearchQuery);
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [radiusKm, setRadiusKm] = useState<number>(0); // 0 = disabled
  const [radiusCenter, setRadiusCenter] = useState<[number, number]>(DEFAULT_CAMPUS_CENTER);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedItem, setSelectedItem] = useState<ItemRecord | null>(null);
  const [respondTarget, setRespondTarget] = useState<ItemRecord | null>(null);

  useEffect(() => {
    setSearchText(globalSearchQuery);
  }, [globalSearchQuery]);

  const loadItems = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listItems();
      setItems(res.items);
    } catch (err: any) {
      setError(err.message || 'Failed to load items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (item.status === 'Rejected') return false;
      if (typeFilter !== 'all' && item.reportType !== typeFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (dateFilter && item.date !== dateFilter) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const hay = `${item.itemName} ${item.description} ${item.color} ${item.brand || ''} ${item.location} ${item.category} ${item.reportId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (radiusKm > 0) {
        const d = haversineKm(radiusCenter[0], radiusCenter[1], item.latitude, item.longitude);
        if (d > radiusKm) return false;
      }
      return true;
    });
  }, [items, typeFilter, categoryFilter, dateFilter, searchText, radiusKm, radiusCenter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, categoryFilter, dateFilter, searchText, radiusKm, radiusCenter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const pagedItems = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredItems, currentPage]);

  const handleResetFilters = () => {
    setSearchText('');
    setGlobalSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('All');
    setDateFilter('');
    setRadiusKm(0);
    setRadiusCenter(DEFAULT_CAMPUS_CENTER);
    setCurrentPage(1);
  };

  const handleRespondClick = (item: ItemRecord) => {
    if (!user) {
      pushToast('Please sign in first to contact a reporter.', 'info');
      navigate('profile');
      return;
    }
    setRespondTarget(item);
  };

  const handleSendResponse = async (message: string, contactShare: string) => {
    if (!respondTarget) return;
    await api.sendInquiry({
      itemId: respondTarget.id,
      message,
      contactShare,
    });
    pushToast(`Message sent to ${respondTarget.reporterName}!`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#6238D6]">
            Interactive Location Search
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] mt-1">
            Find Lost &amp; Found Items
          </h1>
          <p className="text-sm text-neutral-700 mt-1">
            Explore campus &amp; public reports on OpenStreetMap or switch to List View. Private
            contact info stays protected.
          </p>
        </div>

        {/* Map / List Switcher */}
        <div className="inline-flex p-1 bg-white border-[2.5px] border-[#111111] rounded-xl shadow-[3px_3px_0px_#111111] self-start">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            aria-pressed={viewMode === 'map'}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold cursor-pointer transition-colors ${
              viewMode === 'map' ? 'bg-[#FFD91A] text-[#111111]' : 'text-neutral-700 hover:text-[#111111]'
            }`}
          >
            <MapIcon className="w-4 h-4" />
            Map View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-pressed={viewMode === 'list'}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold cursor-pointer transition-colors ${
              viewMode === 'list' ? 'bg-[#FFD91A] text-[#111111]' : 'text-neutral-700 hover:text-[#111111]'
            }`}
          >
            <List className="w-4 h-4" />
            List View
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="brutal-card p-5 bg-[#FFFDF8] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-neutral-600 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search by item name, color, brand, or building..."
              aria-label="Search lost and found items"
              className="brutal-input w-full pl-10 pr-4 py-2.5 text-sm"
            />
          </div>

          {/* Category Dropdown */}
          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="brutal-input w-full px-3.5 py-2.5 text-sm bg-white"
              aria-label="Filter by category"
            >
              <option value="All">All Categories</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Date Filter */}
          <div className="md:col-span-2 relative">
            <Calendar className="w-4 h-4 text-neutral-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
              className="brutal-input w-full pl-9 pr-2 py-2.5 text-xs font-mono-num"
            />
          </div>

          {/* Reset */}
          <div className="md:col-span-2 flex justify-end">
            <BrutalButton type="button" variant="white" size="sm" onClick={handleResetFilters} className="w-full">
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </BrutalButton>
          </div>
        </div>

        {/* Type Segmented Buttons + Radius Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-3 border-t border-black/10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold text-neutral-700 mr-1">Type:</span>
            {(['all', 'lost', 'found'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                aria-pressed={typeFilter === t}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold border-2 border-[#111111] cursor-pointer transition-colors ${
                  typeFilter === t
                    ? t === 'lost'
                      ? 'bg-[#FF4D91] text-white'
                      : t === 'found'
                        ? 'bg-[#55CC42] text-[#111111]'
                        : 'bg-[#FFD91A] text-[#111111]'
                    : 'bg-white text-[#111111] hover:bg-neutral-100'
                }`}
              >
                {t === 'all' ? 'All Items' : t === 'lost' ? 'Lost Items' : 'Found Items'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-extrabold text-neutral-700 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#8056F5]" />
              Nearby Area:
            </span>
            <select
              value=""
              onChange={(e) => {
                const preset = CAMPUS_LOCATION_PRESETS.find((p) => p.name === e.target.value);
                if (preset) {
                  setRadiusCenter([preset.latitude, preset.longitude]);
                  if (radiusKm === 0) setRadiusKm(1);
                }
              }}
              className="brutal-input px-3 py-1.5 text-xs bg-white"
              aria-label="Select nearby location landmark"
            >
              <option value="">Jump search center...</option>
              {CAMPUS_LOCATION_PRESETS.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="brutal-input px-3 py-1.5 text-xs bg-white font-mono-num"
              aria-label="Location radius"
            >
              <option value={0}>Any distance</option>
              <option value={0.5}>Within 0.5 km</option>
              <option value={1}>Within 1 km</option>
              <option value={2}>Within 2 km</option>
              <option value={5}>Within 5 km</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Count + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="font-bold text-[#111111]">
          Showing <span className="font-mono-num">{filteredItems.length}</span>{' '}
          {filteredItems.length === 1 ? 'report' : 'reports'}
          {radiusKm > 0 ? ` within ${radiusKm} km of selected map pin` : ''}
        </p>
        <div className="flex items-center gap-4 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-[#FF4D91] border-2 border-[#111111]" />
            Lost Item Pin (L)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-[#55CC42] border-2 border-[#111111]" />
            Found Item Pin (F)
          </span>
        </div>
      </div>

      {error && (
        <div role="alert" className="brutal-card p-4 bg-[#FFE4EE] text-sm font-bold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="brutal-card p-10 text-center text-sm font-bold text-neutral-700">
          Loading campus reports...
        </div>
      ) : viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Map */}
          <div className="lg:col-span-7 space-y-2">
            <MapView
              mode="explorer"
              items={filteredItems}
              radiusCenter={radiusKm > 0 ? radiusCenter : null}
              radiusKm={radiusKm}
              onSelectPosition={(lat, lng) => {
                setRadiusCenter([lat, lng]);
                if (radiusKm === 0) setRadiusKm(1);
              }}
              onSelectItem={(item) => setSelectedItem(item)}
              heightClass="h-[460px] lg:h-[560px]"
            />
            <p className="text-xs text-neutral-700">
              Tip: Click any marker for a quick preview, or click anywhere on the map to filter by
              a nearby radius.
            </p>
          </div>

          {/* Side List Preview */}
          <div className="lg:col-span-5 space-y-4 max-h-[580px] overflow-y-auto pr-1">
            {pagedItems.length === 0 ? (
              <div className="brutal-card p-8 text-center space-y-3">
                <p className="font-display font-extrabold text-lg">No matching items found</p>
                <p className="text-sm text-neutral-700">
                  Try widening your search radius or clearing some filters.
                </p>
                <BrutalButton type="button" variant="yellow" size="sm" onClick={handleResetFilters}>
                  Show All Items
                </BrutalButton>
              </div>
            ) : (
              pagedItems.map((item) => (
                <div
                  key={item.id}
                  className="brutal-card p-4 flex gap-4 items-start hover:bg-[#FFFDF8] transition-colors"
                >
                  <div className="w-24 h-24 rounded-xl overflow-hidden border-2 border-[#111111] shrink-0">
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.itemName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-extrabold uppercase ${
                          item.reportType === 'lost' ? 'text-[#D92B70]' : 'text-[#247818]'
                        }`}
                      >
                        {item.reportType} · {item.category}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <h3 className="font-display font-extrabold text-base text-[#111111] truncate">
                      {item.itemName}
                    </h3>
                    <p className="text-xs text-neutral-700 line-clamp-2">{item.description}</p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-semibold text-neutral-700 truncate">
                        {item.location}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className="text-xs font-extrabold text-[#6238D6] hover:underline shrink-0 cursor-pointer"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* Full List View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {pagedItems.length === 0 ? (
            <div className="col-span-full brutal-card p-10 text-center space-y-3">
              <p className="font-display font-extrabold text-xl">No matching items found</p>
              <p className="text-sm text-neutral-700">
                Try adjusting your search keywords, category, or distance radius.
              </p>
              <BrutalButton type="button" variant="yellow" onClick={handleResetFilters}>
                Reset Filters
              </BrutalButton>
            </div>
          ) : (
            pagedItems.map((item) => (
              <div key={item.id} className="brutal-card overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="relative h-48 border-b-2 border-[#111111]">
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.itemName}
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 text-xs font-extrabold border-2 border-[#111111] rounded-lg uppercase ${
                        item.reportType === 'lost'
                          ? 'bg-[#FF4D91] text-white'
                          : 'bg-[#55CC42] text-[#111111]'
                      }`}
                    >
                      {item.reportType}
                    </span>
                  </div>
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-700 font-semibold">
                      <span>{item.category}</span>
                      <span className="font-mono-num">{item.date}</span>
                    </div>
                    <h3 className="font-display font-extrabold text-lg text-[#111111]">
                      {item.itemName}
                    </h3>
                    <p className="text-sm text-neutral-700 line-clamp-2">{item.description}</p>
                    <p className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5 pt-1">
                      <MapPin className="w-3.5 h-3.5 text-[#FF4D91] shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-black/10 flex items-center justify-between gap-3">
                  <StatusBadge status={item.status} />
                  <BrutalButton
                    type="button"
                    variant="yellow"
                    size="sm"
                    onClick={() => setSelectedItem(item)}
                  >
                    View Details
                  </BrutalButton>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <nav
          aria-label="Items pagination"
          className="flex items-center justify-center gap-3 pt-2"
        >
          <BrutalButton
            type="button"
            variant="white"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </BrutalButton>
          <span className="text-xs font-bold font-mono-num text-[#111111]">
            Page {currentPage} of {totalPages}
          </span>
          <BrutalButton
            type="button"
            variant="white"
            size="sm"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </BrutalButton>
        </nav>
      )}

      <ItemDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onRespond={handleRespondClick}
      />

      <ContactRespondModal
        open={Boolean(respondTarget)}
        targetItem={respondTarget}
        onClose={() => setRespondTarget(null)}
        onSend={handleSendResponse}
        defaultContact={user?.email || ''}
      />
    </div>
  );
};
