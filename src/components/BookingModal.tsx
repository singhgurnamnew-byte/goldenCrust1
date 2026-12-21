import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Clock, Users, X } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import { submitTableBooking, type BookingRecord } from '../utils/analytics';
import { validateCustomerPhone } from '../utils/phone';

interface BookingModalProps {
  open: boolean;
  restaurantName: string;
  bookingEnabled: boolean;
  onClose: () => void;
}

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function BookingModal({
  open,
  restaurantName,
  bookingEnabled,
  onClose,
}: BookingModalProps) {
  const today = getTodayDateString();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [guests, setGuests] = useState(2);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('19:30');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const resetForm = () => {
    setName('');
    setPhone('');
    setGuests(2);
    setDate(getTodayDateString());
    setTime('19:30');
    setNotes('');
    setError(null);
    setConfirmedBooking(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!bookingEnabled) {
      setError('Table bookings are currently paused. Please call us directly.');
      return;
    }

    const phoneCheck = validateCustomerPhone(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error ?? 'Please enter a valid mobile number.');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const booking = await submitTableBooking({
        name,
        phone: phoneCheck.normalized,
        guests,
        date,
        time,
        notes,
      });
      setConfirmedBooking(booking);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to submit booking right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
      onClick={handleClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#9a4306]">Table Reservation</p>
            <h2
              id="booking-modal-title"
              className="font-display mt-1 text-2xl font-semibold text-[#1c1917]"
            >
              Book a table at {restaurantName || RESTAURANT_CONFIG.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close booking dialog"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#e4e0d8] text-[#57534e] hover:bg-[#f3f1ec] hover:text-[#1c1917] transition-colors duration-150 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {confirmedBooking ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#15803d]"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold text-[#14532d]">
                    Booking request received
                  </h3>
                  <p className="mt-1 text-sm text-[#166534]">
                    Reference{' '}
                    <span className="font-mono font-semibold">{confirmedBooking.id}</span>{' '}
                    for {confirmedBooking.name}.
                  </p>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#e4e0d8] bg-[#faf9f6] p-4 text-sm">
              <div>
                <dt className="text-xs text-[#57534e]">Date</dt>
                <dd className="mt-0.5 font-semibold text-[#1c1917]">
                  {confirmedBooking.date}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#57534e]">Time</dt>
                <dd className="mt-0.5 font-semibold text-[#1c1917]">
                  {confirmedBooking.time}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#57534e]">Guests</dt>
                <dd className="mt-0.5 font-semibold text-[#1c1917]">
                  {confirmedBooking.guests}{' '}
                  {confirmedBooking.guests === 1 ? 'person' : 'people'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#57534e]">Phone</dt>
                <dd className="mt-0.5 font-semibold text-[#1c1917] tabular-nums">
                  {confirmedBooking.phone}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white px-4 py-2 text-sm font-semibold text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer"
              >
                Book another table
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-[#9a4306] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7c3504] transition-colors duration-150 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-sm text-[#991b1b]"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="booking-name"
                  className="block text-xs font-semibold text-[#1c1917]"
                >
                  Full Name
                </label>
                <input
                  id="booking-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Gurpreet Singh"
                  className="mt-1.5 w-full rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="booking-phone"
                  className="block text-xs font-semibold text-[#1c1917]"
                >
                  Valid Mobile Number
                </label>
                <input
                  id="booking-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +91 98152 47890"
                  className="mt-1.5 w-full rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="booking-guests"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1c1917]"
                >
                  <Users className="h-3.5 w-3.5 text-[#9a4306]" aria-hidden="true" />
                  <span>Guests</span>
                </label>
                <select
                  id="booking-guests"
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2.5 text-sm text-[#1c1917] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                >
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((count) => (
                    <option key={count} value={count}>
                      {count} {count === 1 ? 'Guest' : 'Guests'}
                    </option>
                  ))}
                  <option value={15}>15 Guests</option>
                  <option value={20}>20 Guests</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="booking-date"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1c1917]"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#9a4306]" aria-hidden="true" />
                  <span>Date</span>
                </label>
                <input
                  id="booking-date"
                  type="date"
                  required
                  min={today}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2.5 text-sm text-[#1c1917] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="booking-time"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1c1917]"
                >
                  <Clock className="h-3.5 w-3.5 text-[#9a4306]" aria-hidden="true" />
                  <span>Time</span>
                </label>
                <input
                  id="booking-time"
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2.5 text-sm text-[#1c1917] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="booking-notes"
                className="block text-xs font-semibold text-[#1c1917]"
              >
                Special Requests (optional)
              </label>
              <textarea
                id="booking-notes"
                rows={2}
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any seating preference or occasion notes..."
                className="mt-1.5 w-full resize-none rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#e4e0d8] bg-white px-4 py-2 text-sm font-semibold text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#9a4306] px-5 py-2 text-sm font-semibold text-white hover:bg-[#7c3504] disabled:opacity-60 transition-colors duration-150 cursor-pointer"
              >
                {submitting ? 'Confirming...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
