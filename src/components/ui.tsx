import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Package,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ItemRecord, ItemStatus } from '../types/reclaim';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'yellow' | 'pink' | 'purple' | 'green' | 'white' | 'dark';
  size?: 'sm' | 'md' | 'lg';
}

const VARIANT_BG: Record<NonNullable<ButtonProps['variant']>, string> = {
  yellow: 'bg-[#FFD91A] text-[#111111] hover:bg-[#ffe14d]',
  pink: 'bg-[#FF4D91] text-white hover:bg-[#ff66a1]',
  purple: 'bg-[#8056F5] text-white hover:bg-[#916cf7]',
  green: 'bg-[#55CC42] text-[#111111] hover:bg-[#67d855]',
  white: 'bg-[#FFFDF8] text-[#111111] hover:bg-[#f5f1e6]',
  dark: 'bg-[#111111] text-[#FFFDF8] hover:bg-[#2a2a2a]',
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'px-3.5 py-2 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-6 py-3.5 text-base',
};

export const BrutalButton: React.FC<ButtonProps> = ({
  variant = 'yellow',
  size = 'md',
  className = '',
  children,
  ...props
}) => (
  <button
    {...props}
    className={`brutal-btn inline-flex items-center justify-center gap-2 font-display font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_BG[variant]} ${SIZE_CLASSES[size]} ${className}`}
  >
    {children}
  </button>
);

export const StatusBadge: React.FC<{ status: ItemStatus | string }> = ({ status }) => {
  const styles: Record<string, string> = {
    New: 'bg-[#FFD91A] text-[#111111]',
    Waiting: 'bg-[#FFFDF8] text-[#111111]',
    Matched: 'bg-[#8056F5] text-white',
    Returned: 'bg-[#55CC42] text-[#111111]',
    Rejected: 'bg-[#FF4D91] text-white',
    Pending: 'bg-[#FFD91A] text-[#111111]',
    Confirmed: 'bg-[#55CC42] text-[#111111]',
    Dismissed: 'bg-neutral-200 text-[#111111]',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 text-xs font-bold border-2 border-[#111111] rounded-lg whitespace-nowrap shrink-0 ${styles[status] || 'bg-white text-[#111111]'}`}
    >
      {status}
    </span>
  );
};

export const ImageWithFallback: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  eager?: boolean;
}> = ({ src, alt, className = 'w-full h-48 object-cover', eager = false }) => {
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
  }, [src]);

  if (!src || errored) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#FFF5CC] border-2 border-[#111111] text-[#111111] p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 mb-1.5" aria-hidden="true" />
        <span className="text-xs font-semibold text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};

export const StatisticCard: React.FC<{
  label: string;
  value: number | string;
  icon: React.ReactNode;
  accentBg: string;
}> = ({ label, value, icon, accentBg }) => (
  <div className="brutal-card p-5 flex items-center justify-between gap-4">
    <div>
      <p className="text-sm font-semibold text-neutral-700">{label}</p>
      <p className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] font-mono-num mt-1">
        {value}
      </p>
    </div>
    <div
      className={`w-14 h-14 rounded-2xl border-2 border-[#111111] shadow-[3px_3px_0px_#111111] flex items-center justify-center shrink-0 ${accentBg}`}
      aria-hidden="true"
    >
      {icon}
    </div>
  </div>
);

export const ConfirmationModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'green' | 'pink' | 'yellow';
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'green',
  onConfirm,
  onCancel,
  loading = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirmation-modal-title"
    >
      <div className="brutal-card w-full max-w-md p-6 bg-[#FFFDF8]">
        <div className="flex items-start justify-between gap-3">
          <h3
            id="confirmation-modal-title"
            className="font-display font-extrabold text-xl text-[#111111]"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg border-2 border-[#111111] bg-white hover:bg-neutral-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-3 text-base text-neutral-700 leading-relaxed">{message}</p>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <BrutalButton type="button" variant="white" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </BrutalButton>
          <BrutalButton type="button" variant={confirmVariant} onClick={onConfirm} disabled={loading}>
            <CheckCircle2 className="w-4 h-4" />
            {loading ? 'Updating...' : confirmLabel}
          </BrutalButton>
        </div>
      </div>
    </div>
  );
};

export const ItemDetailModal: React.FC<{
  item: ItemRecord | null;
  onClose: () => void;
  onRespond?: (item: ItemRecord) => void;
}> = ({ item, onClose, onRespond }) => {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-detail-modal-title"
    >
      <div className="brutal-card w-full max-w-2xl bg-[#FFFDF8] overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 bg-[#FFD91A] border-b-[2.5px] border-[#111111]">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`px-2.5 py-1 text-xs font-extrabold border-2 border-[#111111] rounded-lg uppercase ${
                item.reportType === 'lost' ? 'bg-[#FF4D91] text-white' : 'bg-[#55CC42] text-[#111111]'
              }`}
            >
              {item.reportType}
            </span>
            <span className="font-mono-num text-xs font-bold text-[#111111] truncate">
              {item.reportId}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border-2 border-[#111111] bg-white hover:bg-neutral-100 cursor-pointer"
            aria-label="Close item details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
            <div className="rounded-xl overflow-hidden border-2 border-[#111111]">
              <ImageWithFallback
                src={item.imageUrl}
                alt={item.itemName}
                className="w-full h-56 object-cover"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge status={item.status} />
                <span className="text-xs font-semibold text-neutral-700">{item.category}</span>
              </div>
              <h3
                id="item-detail-modal-title"
                className="font-display font-extrabold text-2xl text-[#111111]"
              >
                {item.itemName}
              </h3>
              <p className="text-sm text-neutral-700 leading-relaxed">{item.description}</p>

              <div className="pt-2 border-t border-black/10 space-y-1.5 text-sm">
                <p>
                  <span className="font-bold">Color:</span> {item.color}
                  {item.brand ? ` · Brand: ${item.brand}` : ''}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#FF4D91] shrink-0" />
                  <span>{item.location}</span>
                </p>
                <p className="font-mono-num text-xs text-neutral-700">
                  Reported: {item.date} at {item.time} · By {item.reporterName}
                </p>
              </div>
            </div>
          </div>

          {item.contactInfo ? (
            <div className="p-3.5 rounded-xl bg-[#E8FCE4] border-2 border-[#111111] text-sm">
              <span className="font-bold">Owner / Finder Contact:</span> {item.contactInfo}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-white border-2 border-[#111111] flex items-center gap-2.5 text-xs text-neutral-700">
              <ShieldCheck className="w-4 h-4 text-[#8056F5] shrink-0" />
              <span>
                Contact details are protected for privacy. Use Respond to message the reporter securely.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <BrutalButton type="button" variant="white" onClick={onClose}>
              Close
            </BrutalButton>
            {onRespond && item.status !== 'Returned' && (
              <BrutalButton
                type="button"
                variant="purple"
                onClick={() => {
                  onClose();
                  onRespond(item);
                }}
              >
                <Send className="w-4 h-4" />
                Contact / Respond
              </BrutalButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ContactRespondModal: React.FC<{
  open: boolean;
  targetItem: ItemRecord | null;
  onClose: () => void;
  onSend: (message: string, contactShare: string) => Promise<void>;
  defaultContact?: string;
}> = ({ open, targetItem, onClose, onSend, defaultContact = '' }) => {
  const [message, setMessage] = useState('');
  const [contactShare, setContactShare] = useState(defaultContact);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setContactShare(defaultContact);
      setError('');
    }
  }, [open, defaultContact, targetItem]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sending) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, sending, onClose]);

  if (!open || !targetItem) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (message.trim().length < 5) {
      setError('Please write a brief message (at least 5 characters) explaining how to verify or return the item.');
      return;
    }
    setSending(true);
    try {
      await onSend(message.trim(), contactShare.trim());
      setMessage('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to send response.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-respond-title"
    >
      <div className="brutal-card w-full max-w-lg bg-[#FFFDF8] p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#6238D6] uppercase tracking-wide">
              Secure Coordinate & Respond
            </p>
            <h3
              id="contact-respond-title"
              className="font-display font-extrabold text-xl text-[#111111] mt-0.5"
            >
              Message about &quot;{targetItem.itemName}&quot;
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border-2 border-[#111111] bg-white hover:bg-neutral-100 cursor-pointer"
            aria-label="Close response dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[#FFE4EE] border-2 border-[#111111] text-sm font-semibold text-[#111111]">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="respond-message"
              className="block text-sm font-bold text-[#111111] mb-1.5"
            >
              Your Message
            </label>
            <textarea
              id="respond-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Hi! I believe this matches my item. I can meet at the Student Union desk or describe an identifying detail..."
              className="brutal-input w-full p-3 text-sm"
              required
            />
          </div>

          <div>
            <label
              htmlFor="respond-contact-share"
              className="block text-sm font-bold text-[#111111] mb-1.5"
            >
              Contact Info to Share with {targetItem.reporterName}
            </label>
            <input
              id="respond-contact-share"
              type="text"
              value={contactShare}
              onChange={(e) => setContactShare(e.target.value)}
              placeholder="Email or phone number"
              className="brutal-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <BrutalButton type="button" variant="white" onClick={onClose} disabled={sending}>
              Cancel
            </BrutalButton>
            <BrutalButton type="submit" variant="purple" disabled={sending}>
              <Send className="w-4 h-4" />
              {sending ? 'Sending...' : 'Send Notification'}
            </BrutalButton>
          </div>
        </form>
      </div>
    </div>
  );
};
