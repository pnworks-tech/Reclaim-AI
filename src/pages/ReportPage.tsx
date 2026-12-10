import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  MapPin,
  Sparkles,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  CAMPUS_LOCATION_PRESETS,
  DEFAULT_CAMPUS_CENTER,
  ITEM_CATEGORIES,
  type ItemRecord,
  type MatchRecord,
  type ReportType,
} from '../types/reclaim';
import { BrutalButton } from '../components/ui';
import { MapView } from '../components/MapView';

interface ReportPageProps {
  reportType: ReportType;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

async function compressImageIfNeeded(file: File): Promise<string> {
  const rawDataUrl = await readAsDataUrl(file);
  // Skip compression for animated GIFs or already small images (< 180KB)
  if (file.type === 'image/gif' || file.size < 180 * 1024 || typeof Image === 'undefined') {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const targetMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
        const compressed = canvas.toDataURL(targetMime, 0.82);
        resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export const ReportPage: React.FC<ReportPageProps> = ({ reportType }) => {
  const { user, setSession, navigate, refreshStatusAndStats, refreshNotifications, pushToast } =
    useApp();

  const isLost = reportType === 'lost';
  const todayStr = new Date().toISOString().slice(0, 10);

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<string>(ITEM_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState('12:00');
  const [location, setLocation] = useState(CAMPUS_LOCATION_PRESETS[0].name);
  const [coords, setCoords] = useState<[number, number]>([
    CAMPUS_LOCATION_PRESETS[0].latitude,
    CAMPUS_LOCATION_PRESETS[0].longitude,
  ]);
  const [contactInfo, setContactInfo] = useState(user?.email || '');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [imageFileName, setImageFileName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    item: ItemRecord;
    matchesFound: number;
    matches: MatchRecord[];
  } | null>(null);

  useEffect(() => {
    if (user?.email && !contactInfo) {
      setContactInfo(user.email);
    }
  }, [user, contactInfo]);

  const handleQuickDemoSignIn = async () => {
    setDemoLoading(true);
    setError('');
    try {
      const res = await api.login({
        email: 'alex@campus.edu',
        password: 'StudentDemo2026!',
      });
      setSession(res.token, res.user);
      if (!contactInfo) {
        setContactInfo(res.user.email);
      }
      pushToast(`Signed in as ${res.user.name}`, 'success');
    } catch (err: any) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      setError('Please upload a JPEG, PNG, WEBP, or GIF photograph.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image file size must be 5MB or smaller.');
      return;
    }

    try {
      const processed = await compressImageIfNeeded(file);
      setImageUrl(processed);
      setImageFileName(file.name);
    } catch {
      setError('Could not process selected image.');
    }
  };

  const handlePresetLocation = (presetName: string) => {
    const found = CAMPUS_LOCATION_PRESETS.find((p) => p.name === presetName);
    if (found) {
      setLocation(found.name);
      setCoords([found.latitude, found.longitude]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user) {
      setError('Please sign in first (or click Quick Demo Student Sign In above) to submit a report.');
      return;
    }
    if (itemName.trim().length < 2) {
      setError('Please enter the item name.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please provide a description of at least 10 characters so AI matching works well.');
      return;
    }
    if (!color.trim()) {
      setError('Please enter the primary color of the item.');
      return;
    }
    if (!location.trim()) {
      setError('Please enter or select the location.');
      return;
    }
    if (!contactInfo.trim()) {
      setError('Please provide your contact information.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createItem({
        reportType,
        itemName: itemName.trim(),
        category,
        description: description.trim(),
        color: color.trim(),
        brand: brand.trim() || undefined,
        imageUrl,
        date,
        time,
        location: location.trim(),
        latitude: coords[0],
        longitude: coords[1],
        contactInfo: contactInfo.trim(),
      });

      setSubmittedResult(res);
      await Promise.all([refreshStatusAndStats(), refreshNotifications()]);
      pushToast(
        isLost
          ? 'Your lost item has been successfully reported!'
          : 'Thank you for helping someone find their belongings!',
        'success'
      );
    } catch (err: any) {
      setError(err.message || 'Could not submit report. Please check your inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedResult(null);
    setItemName('');
    setDescription('');
    setColor('');
    setBrand('');
    setImageUrl(undefined);
    setImageFileName('');
  };

  if (submittedResult) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="brutal-card p-8 bg-[#FFFDF8] text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#55CC42] border-[2.5px] border-[#111111] shadow-[4px_4px_0px_#111111] flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9 text-[#111111]" />
          </div>

          <h1 className="font-display font-extrabold text-3xl text-[#111111]">
            {isLost
              ? 'Your lost item has been successfully reported!'
              : 'Thank you for helping someone find their belongings!'}
          </h1>

          <p className="text-base text-neutral-700">
            Tracking ID:{' '}
            <span className="font-mono-num font-bold px-2.5 py-1 rounded-lg bg-[#FFD91A] border-2 border-[#111111]">
              {submittedResult.item.reportId}
            </span>
          </p>

          <div className="p-5 rounded-2xl bg-white border-2 border-[#111111] text-left space-y-2">
            <div className="flex items-center gap-2 font-display font-extrabold text-lg text-[#6238D6]">
              <Sparkles className="w-5 h-5" />
              <span>AI Matching Scan Complete</span>
            </div>
            <p className="text-sm text-neutral-700">
              {submittedResult.matchesFound > 0
                ? `We immediately detected ${submittedResult.matchesFound} potential match${
                    submittedResult.matchesFound > 1 ? 'es' : ''
                  } in the database! Open the AI Match Center to inspect the comparison.`
                : 'No opposite matches scored 50% or above yet. Your report is active and will automatically match against future submissions.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <BrutalButton type="button" variant="purple" size="lg" onClick={() => navigate('matches')}>
              <Sparkles className="w-4 h-4" />
              Go to AI Match Center
            </BrutalButton>
            <BrutalButton type="button" variant="white" size="lg" onClick={resetForm}>
              Submit Another Report
            </BrutalButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header Banner */}
      <div
        className={`brutal-card p-6 sm:p-8 mb-8 ${
          isLost ? 'bg-[#FFE4EE]' : 'bg-[#E6FCE2]'
        }`}
      >
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#111111]">
          {isLost ? 'Lost Item Report' : 'Found Item Report'}
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] mt-1">
          {isLost ? 'Lost Something?' : 'Found Something?'}
        </h1>
        <p className="text-base text-[#111111]/85 mt-2 max-w-2xl">
          {isLost
            ? "Don't worry. Tell us what you lost, and we'll help you find it."
            : 'Help someone reconnect with their missing belongings.'}
        </p>
      </div>

      {/* Quick Sign-In Helper if Guest */}
      {!user && (
        <div className="brutal-card p-5 mb-8 bg-[#FFD91A] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <UserCheck className="w-6 h-6 text-[#111111] shrink-0 mt-0.5" />
            <div>
              <p className="font-display font-extrabold text-base text-[#111111]">
                Sign in to save &amp; manage your report
              </p>
              <p className="text-sm text-[#111111]/85">
                Sign in with your account or use our 1-click Demo Student account to submit right away.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <BrutalButton
              type="button"
              variant="dark"
              size="sm"
              onClick={handleQuickDemoSignIn}
              disabled={demoLoading}
            >
              {demoLoading ? 'Signing In...' : 'Demo Student Sign In'}
            </BrutalButton>
            <BrutalButton type="button" variant="white" size="sm" onClick={() => navigate('profile')}>
              Login / Register
            </BrutalButton>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="brutal-card p-4 mb-6 bg-[#FFE4EE] flex items-center gap-3 text-sm font-bold text-[#111111]"
        >
          <AlertCircle className="w-5 h-5 text-[#FF4D91] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="brutal-card p-6 sm:p-8 bg-[#FFFDF8] space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 1. Item Name */}
          <div>
            <label
              htmlFor="report-item-name"
              className="block text-sm font-extrabold text-[#111111] mb-1.5"
            >
              1. Item Name <span className="text-[#FF4D91]">*</span>
            </label>
            <input
              id="report-item-name"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={isLost ? 'e.g., Black Leather Wallet' : 'e.g., Silver Laptop with Sticker'}
              className="brutal-input w-full px-4 py-3 text-sm"
              required
            />
          </div>

          {/* 2. Item Category */}
          <div>
            <label
              htmlFor="report-item-category"
              className="block text-sm font-extrabold text-[#111111] mb-1.5"
            >
              2. Item Category <span className="text-[#FF4D91]">*</span>
            </label>
            <select
              id="report-item-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="brutal-input w-full px-4 py-3 text-sm bg-white"
              required
            >
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3. Item Description */}
        <div>
          <label
            htmlFor="report-item-description"
            className="block text-sm font-extrabold text-[#111111] mb-1.5"
          >
            3. Item Description <span className="text-[#FF4D91]">*</span>
          </label>
          <textarea
            id="report-item-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe distinguishing marks, stickers, material, contents, or scratches. Clear descriptions improve AI matching accuracy."
            className="brutal-input w-full p-4 text-sm"
            required
          />
        </div>

        {/* 4. Upload Item Photograph */}
        <div>
          <label
            htmlFor="report-item-photo"
            className="block text-sm font-extrabold text-[#111111] mb-1.5"
          >
            4. Upload Item Photograph (JPEG, PNG, WEBP — max 5MB)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <label
              htmlFor="report-item-photo"
              className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-[#111111] bg-white hover:bg-[#FFF5CC] transition-colors cursor-pointer text-center"
            >
              <Upload className="w-7 h-7 text-[#8056F5] mb-2" />
              <span className="text-sm font-bold text-[#111111]">
                {imageFileName ? imageFileName : 'Click to upload a photo'}
              </span>
              <span className="text-xs text-neutral-700 mt-1">
                Used by AI vision matching when available
              </span>
              <input
                id="report-item-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <div className="rounded-xl border-2 border-[#111111] bg-white h-40 overflow-hidden flex items-center justify-center">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Uploaded preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center text-neutral-600 px-4">
                  <ImageIcon className="w-8 h-8 mx-auto mb-1 opacity-60" />
                  <p className="text-xs font-semibold">Photo preview appears here</p>
                </div>
              )}
            </div>
          </div>
          {imageUrl && (
            <button
              type="button"
              onClick={() => {
                setImageUrl(undefined);
                setImageFileName('');
              }}
              className="mt-2 text-xs font-bold text-[#D92B70] hover:underline cursor-pointer"
            >
              Remove uploaded photo
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 5. Item Color */}
          <div>
            <label
              htmlFor="report-item-color"
              className="block text-sm font-extrabold text-[#111111] mb-1.5"
            >
              5. Item Color <span className="text-[#FF4D91]">*</span>
            </label>
            <input
              id="report-item-color"
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="e.g., Black, Navy Blue, Silver"
              className="brutal-input w-full px-4 py-3 text-sm"
              required
            />
          </div>

          {/* 6. Brand (optional) */}
          <div>
            <label
              htmlFor="report-item-brand"
              className="block text-sm font-extrabold text-[#111111] mb-1.5"
            >
              6. Brand (optional)
            </label>
            <input
              id="report-item-brand"
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g., Apple, Herschel, Nike"
              className="brutal-input w-full px-4 py-3 text-sm"
            />
          </div>

          {/* 7. Date Lost / Found */}
          <div>
            <label
              htmlFor="report-item-date"
              className="block text-sm font-extrabold text-[#111111] mb-1.5"
            >
              7. {isLost ? 'Date Lost' : 'Date Found'} <span className="text-[#FF4D91]">*</span>
            </label>
            <input
              id="report-item-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="brutal-input w-full px-4 py-3 text-sm font-mono-num"
              required
            />
          </div>

          {/* 8. Approximate Time */}
          <div>
            <label
              htmlFor="report-item-time"
              className="block text-sm font-extrabold text-[#111111] mb-1.5"
            >
              8. Approximate Time <span className="text-[#FF4D91]">*</span>
            </label>
            <input
              id="report-item-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="brutal-input w-full px-4 py-3 text-sm font-mono-num"
              required
            />
          </div>
        </div>

        {/* 9. Location + Interactive Map Picker */}
        <div className="space-y-3 pt-2 border-t border-black/10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label
              htmlFor="report-item-location"
              className="text-sm font-extrabold text-[#111111]"
            >
              9. {isLost ? 'Location Where It Was Lost' : 'Location Where It Was Found'}{' '}
              <span className="text-[#FF4D91]">*</span>
            </label>
            <span className="text-xs font-semibold text-neutral-700 font-mono-num">
              Pin: {coords[0].toFixed(4)}, {coords[1].toFixed(4)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              id="report-item-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Building, room, or public landmark"
              className="brutal-input w-full px-4 py-3 text-sm"
              required
            />
            <select
              value=""
              onChange={(e) => handlePresetLocation(e.target.value)}
              className="brutal-input w-full px-4 py-3 text-sm bg-white"
              aria-label="Quick campus location preset"
            >
              <option value="">Quick jump to campus landmark...</option>
              {CAMPUS_LOCATION_PRESETS.map((preset) => (
                <option key={preset.name} value={preset.name}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#FF4D91]" />
              Click anywhere on the OpenStreetMap below to drop the pin at the exact spot.
            </p>
            <MapView
              mode="picker"
              selectedPosition={coords || DEFAULT_CAMPUS_CENTER}
              onSelectPosition={(lat, lng) => setCoords([lat, lng])}
              heightClass="h-64"
            />
          </div>
        </div>

        {/* 10. Contact Information */}
        <div>
          <label
            htmlFor="report-item-contact"
            className="block text-sm font-extrabold text-[#111111] mb-1.5"
          >
            10. Contact Information <span className="text-[#FF4D91]">*</span>
          </label>
          <input
            id="report-item-contact"
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="Campus email or phone number (kept private from public search)"
            className="brutal-input w-full px-4 py-3 text-sm"
            required
          />
          <p className="text-xs text-neutral-700 mt-1">
            Your contact info is hidden from public browse pages and only used for verified match
            coordination.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
          <BrutalButton type="button" variant="white" onClick={() => navigate('home')}>
            Cancel
          </BrutalButton>
          <BrutalButton
            type="submit"
            variant={isLost ? 'pink' : 'green'}
            size="lg"
            disabled={submitting}
          >
            <Sparkles className="w-4 h-4" />
            {submitting
              ? 'Submitting & Running AI Match...'
              : isLost
                ? 'Submit Lost Item Report'
                : 'Submit Found Item Report'}
          </BrutalButton>
        </div>
      </form>
    </div>
  );
};
