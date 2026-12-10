import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  Camera,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ReclaimLogo } from '../components/ReclaimLogo';
import { BrutalButton, ImageWithFallback } from '../components/ui';

const HERO_IMAGE = '/src/assets/images/hero_reclaim_illustration_1796883692345.jpg';

export const HomePage: React.FC = () => {
  const { navigate, stats } = useApp();
  const [searchInput, setSearchInput] = useState('');

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('find-items', { searchQuery: searchInput.trim() });
  };

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-[#FFD91A] border-b-[2.5px] border-[#111111]">
        {/* Decorative Background Geometric Shapes (strictly background, low visual interference) */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#FF4D91]/25 border-[2.5px] border-[#111111]/15"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-20 -left-16 w-72 h-72 rotate-12 rounded-3xl bg-[#8056F5]/20 border-[2.5px] border-[#111111]/15"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Copy & Actions */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <ReclaimLogo size="lg" />
              </div>

              <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl leading-[1.08] tracking-tight text-[#111111]">
                Lost Something?
                <br />
                Let&apos;s Bring It Back.
              </h1>

              <p className="text-base sm:text-lg font-medium text-[#111111]/90 max-w-xl leading-relaxed">
                An intelligent lost and found platform that connects people with their missing
                belongings using AI-powered matching.
              </p>

              {/* Two Large Action Buttons */}
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <BrutalButton
                  type="button"
                  variant="pink"
                  size="lg"
                  onClick={() => navigate('report-lost')}
                >
                  Report Lost Item
                  <ArrowRight className="w-5 h-5" />
                </BrutalButton>
                <BrutalButton
                  type="button"
                  variant="green"
                  size="lg"
                  onClick={() => navigate('report-found')}
                >
                  Report Found Item
                  <ArrowRight className="w-5 h-5" />
                </BrutalButton>
              </div>

              {/* Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                className="pt-2 max-w-xl flex flex-col sm:flex-row gap-3"
              >
                <div className="relative flex-1">
                  <Search className="w-5 h-5 text-[#111111] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search for lost or found items..."
                    aria-label="Search for lost or found items"
                    className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-[#FFFDF8] border-[2.5px] border-[#111111] shadow-[4px_4px_0px_#111111] text-sm sm:text-base font-medium text-[#111111] placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#8056F5]"
                  />
                </div>
                <BrutalButton type="submit" variant="dark" size="lg">
                  Search Items
                </BrutalButton>
              </form>
            </div>

            {/* Right Friendly Illustration Card */}
            <div className="lg:col-span-5">
              <div className="brutal-card-warm p-3 sm:p-4 rotate-1 hover:rotate-0 transition-transform duration-200">
                <div className="rounded-xl overflow-hidden border-2 border-[#111111]">
                  <ImageWithFallback
                    src={HERO_IMAGE}
                    alt="Student happily reuniting with a lost backpack and keys"
                    className="w-full aspect-[4/3] object-cover"
                    eager
                  />
                </div>
                <div className="mt-3 px-2 pb-1 flex items-center justify-between gap-2 text-xs font-bold text-[#111111]">
                  <span>Visual + Text + Map Matching</span>
                  <span className="text-[#8056F5]">Campus &amp; Public Ready</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS SECTION */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-extrabold text-[#8056F5] uppercase tracking-wide">
            Simple 3-Step Recovery
          </p>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] mt-1">
            How RECLAIM AI Works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="brutal-card p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#FFD91A] border-2 border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center mb-4">
                <Camera className="w-6 h-6 text-[#111111]" />
              </div>
              <p className="text-xs font-extrabold text-[#FF4D91] uppercase tracking-wide">
                STEP 1 — Report Your Item
              </p>
              <h3 className="font-display font-extrabold text-xl text-[#111111] mt-1">
                Snap a Photo &amp; Pin Location
              </h3>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Upload a photograph and describe the item you lost or found in under 60 seconds.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('report-lost')}
              className="text-sm font-extrabold text-[#111111] inline-flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              Start a report <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="brutal-card p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#8056F5] border-2 border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <p className="text-xs font-extrabold text-[#8056F5] uppercase tracking-wide">
                STEP 2 — AI Finds a Match
              </p>
              <h3 className="font-display font-extrabold text-xl text-[#111111] mt-1">
                Weighted Smart Comparison
              </h3>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Our intelligent matching system compares reports to discover possible matches using
                photos, descriptions, location, and time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('matches')}
              className="text-sm font-extrabold text-[#111111] inline-flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              Open AI Match Center <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="brutal-card p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="w-12 h-12 rounded-xl bg-[#55CC42] border-2 border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center mb-4">
                <CheckCircle2 className="w-6 h-6 text-[#111111]" />
              </div>
              <p className="text-xs font-extrabold text-[#2a861b] uppercase tracking-wide">
                STEP 3 — Reconnect and Recover
              </p>
              <h3 className="font-display font-extrabold text-xl text-[#111111] mt-1">
                Coordinate Safe Return
              </h3>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Get notified and coordinate with the other person to recover the item safely.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('find-items')}
              className="text-sm font-extrabold text-[#111111] inline-flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              Explore campus map <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* FIVE MAIN FEATURES SECTION */}
      <section className="relative bg-[#FFF5CC] border-y-[2.5px] border-[#111111] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-extrabold text-[#FF4D91] uppercase tracking-wide">
              Built for Students &amp; Institutions
            </p>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] mt-1">
              Everything Needed to Reunite Items Fast
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="brutal-card p-6">
              <div className="w-11 h-11 rounded-xl bg-[#FF4D91] border-2 border-[#111111] flex items-center justify-center mb-4">
                <ClipboardList className="w-5 h-5 text-white" />
              </div>
              <h3 className="font-display font-extrabold text-lg text-[#111111]">
                1. Easy Lost &amp; Found Reporting
              </h3>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Guided forms with photo preview, color, brand, and instant tracking IDs for every
                submission.
              </p>
            </div>

            <div className="brutal-card p-6">
              <div className="w-11 h-11 rounded-xl bg-[#8056F5] border-2 border-[#111111] flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <h3 className="font-display font-extrabold text-lg text-[#111111]">
                2. AI-Powered Smart Matching
              </h3>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Combines visual inspection, semantic description comparison, category, distance, and
                time into transparent match scores.
              </p>
            </div>

            <div className="brutal-card p-6">
              <div className="w-11 h-11 rounded-xl bg-[#FFD91A] border-2 border-[#111111] flex items-center justify-center mb-4">
                <Bell className="w-5 h-5 text-[#111111]" />
              </div>
              <h3 className="font-display font-extrabold text-lg text-[#111111]">
                3. Instant Notifications
              </h3>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Automatic alerts when a strong match appears, someone responds to your report, or
                status updates occur.
              </p>
            </div>

            <div className="brutal-card p-6">
              <div className="w-11 h-11 rounded-xl bg-[#55CC42] border-2 border-[#111111] flex items-center justify-center mb-4">
                <MapPin className="w-5 h-5 text-[#111111]" />
              </div>
              <h3 className="font-display font-extrabold text-lg text-[#111111]">
                4. Location-Based Search
              </h3>
              <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                Interactive OpenStreetMap explorer with radius filtering and separate pins for lost
                and found items.
              </p>
            </div>

            <div className="brutal-card p-6 md:col-span-2 lg:col-span-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="max-w-lg">
                <div className="w-11 h-11 rounded-xl bg-[#C4F542] border-2 border-[#111111] flex items-center justify-center mb-4">
                  <Users className="w-5 h-5 text-[#111111]" />
                </div>
                <h3 className="font-display font-extrabold text-lg text-[#111111]">
                  5. Simple Recovery Management
                </h3>
                <p className="mt-2 text-sm text-neutral-700 leading-relaxed">
                  A clean, student-friendly admin desk to review reports, verify AI matches, and
                  confirm returned belongings with one tap.
                </p>
              </div>
              <BrutalButton type="button" variant="yellow" onClick={() => navigate('find-items')}>
                Browse Live Items
                <ArrowRight className="w-4 h-4" />
              </BrutalButton>
            </div>
          </div>
        </div>
      </section>

      {/* STATISTICS SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display font-extrabold text-3xl text-[#111111]">
              Platform Activity
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              {stats?.isDemoData
                ? 'Live local demo statistics (pre-loaded sample campus records + your new submissions).'
                : 'Real-time statistics from the connected MongoDB database.'}
            </p>
          </div>
          {stats?.isDemoData && (
            <span className="text-xs font-bold text-[#8056F5]">
              Demo Dataset Active
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="brutal-card p-6 bg-[#FFD91A]">
            <p className="text-sm font-bold text-[#111111]">Total Items Reported</p>
            <p className="font-display font-extrabold text-5xl font-mono-num text-[#111111] mt-2">
              {stats?.totalReports ?? '—'}
            </p>
            <p className="text-xs font-semibold text-[#111111]/80 mt-2">
              Lost &amp; found items currently tracked
            </p>
          </div>

          <div className="brutal-card p-6 bg-[#55CC42]">
            <p className="text-sm font-bold text-[#111111]">Successful Recoveries</p>
            <p className="font-display font-extrabold text-5xl font-mono-num text-[#111111] mt-2">
              {stats?.itemsReturned ?? '—'}
            </p>
            <p className="text-xs font-semibold text-[#111111]/80 mt-2">
              Confirmed returned to rightful owners
            </p>
          </div>

          <div className="brutal-card p-6 bg-[#8056F5] text-white">
            <p className="text-sm font-bold text-white/90">Potential Matches Found</p>
            <p className="font-display font-extrabold text-5xl font-mono-num text-white mt-2">
              {stats?.potentialMatches ?? '—'}
            </p>
            <p className="text-xs font-semibold text-white/85 mt-2">
              Detected pairs scoring 50% or higher
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
