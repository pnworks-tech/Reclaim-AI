import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ReclaimLogo } from './ReclaimLogo';

type InfoTopic = 'about' | 'contact' | 'privacy' | 'terms' | null;

const TOPIC_CONTENT: Record<
  Exclude<InfoTopic, null>,
  { title: string; body: string[] }
> = {
  about: {
    title: 'About RECLAIM AI',
    body: [
      'RECLAIM AI is built to solve campus, university, and public-space lost and found bottlenecks. Instead of scrolling endless bulletin boards or losing valuables forever, our platform pairs visual analysis, semantic text understanding, and campus proximity matching.',
      'Every submission receives a unique tracking ID and automatically checks against opposite reports so students and staff can reconnect items with their owners quickly.',
    ],
  },
  contact: {
    title: 'Contact & Campus Desk',
    body: [
      'Central Lost & Found Desk: Student Union Room 104, Open Monday–Saturday 8:00 AM – 6:00 PM.',
      'Support Email: support@reclaim-ai.edu · Campus Security Dispatch: (555) 019-2834.',
      'Need to verify an item in person? Bring your report ID and student/staff identification.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    body: [
      'RECLAIM AI protects reporter privacy by redacting direct phone numbers and emails from public search and map views.',
      'Contact details are shared only through authorized match responses or admin-verified recovery handoffs. Location pins on public maps represent general drop-off or loss zones rather than private residential addresses.',
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    body: [
      'Reporters agree to provide accurate descriptions and avoid submitting misleading, duplicate, or inappropriate reports.',
      'Campus administrators reserve the right to review, reject, or remove suspicious listings and verify ownership before marking items as returned.',
    ],
  },
};

export const Footer: React.FC = () => {
  const { navigate } = useApp();
  const [topic, setTopic] = useState<InfoTopic>(null);

  useEffect(() => {
    if (!topic) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTopic(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [topic]);

  return (
    <footer className="border-t-[2.5px] border-[#111111] bg-[#FFFDF8] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-2.5">
            <ReclaimLogo size="md" />
            <p className="text-sm text-neutral-700 max-w-md">
              Lost Something? Let&apos;s Bring It Back. An intelligent way to reconnect people with
              their lost belongings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-bold text-[#111111]">
            <button
              type="button"
              onClick={() => setTopic('about')}
              className="hover:underline underline-offset-4 cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('home');
                setTimeout(() => {
                  document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="hover:underline underline-offset-4 cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => setTopic('contact')}
              className="hover:underline underline-offset-4 cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setTopic('privacy')}
              className="hover:underline underline-offset-4 cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setTopic('terms')}
              className="hover:underline underline-offset-4 cursor-pointer"
            >
              Terms and Conditions
            </button>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-black/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-neutral-700">
          <p>&copy; {new Date().getFullYear()} RECLAIM AI. Built for campuses and public spaces.</p>
          <p>Interactive maps powered by OpenStreetMap &amp; Leaflet.</p>
        </div>
      </div>

      {topic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-topic-title"
        >
          <div className="brutal-card w-full max-w-lg bg-[#FFFDF8] p-6">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/10">
              <h3
                id="footer-topic-title"
                className="font-display font-extrabold text-xl text-[#111111]"
              >
                {TOPIC_CONTENT[topic].title}
              </h3>
              <button
                type="button"
                onClick={() => setTopic(null)}
                className="p-1.5 rounded-lg border-2 border-[#111111] bg-white hover:bg-neutral-100 cursor-pointer"
                aria-label="Close footer info"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-neutral-700 leading-relaxed">
              {TOPIC_CONTENT[topic].body.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
