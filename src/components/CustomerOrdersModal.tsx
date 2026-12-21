import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw, Search, ShoppingBag, X } from 'lucide-react';
import type { OrderRecord } from '../utils/analytics';
import { formatInr } from '../utils/menu';
import {
  ORDER_STATUS_BADGE_STYLES,
  ORDER_STATUS_LABELS,
  OrderStatusTracker,
} from './OrderStatusTracker';

interface CustomerOrdersModalProps {
  open: boolean;
  orders: OrderRecord[];
  loading: boolean;
  liveConnected: boolean;
  activeLookup: string;
  onApplyLookup: (lookup: string) => void;
  onRefresh: () => void;
  onNewOrder: () => void;
  onClose: () => void;
}

function formatOrderTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CustomerOrdersModal({
  open,
  orders,
  loading,
  liveConnected,
  activeLookup,
  onApplyLookup,
  onRefresh,
  onNewOrder,
  onClose,
}: CustomerOrdersModalProps) {
  const [lookupInput, setLookupInput] = useState(activeLookup);

  useEffect(() => {
    setLookupInput(activeLookup);
  }, [activeLookup]);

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

  const handleLookupSubmit = (event: FormEvent) => {
    event.preventDefault();
    onApplyLookup(lookupInput.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-orders-title"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#e4e0d8] bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#e4e0d8] px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium text-[#9a4306]">Live Order Tracker</p>
              {liveConnected && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2 py-0.5 text-[11px] font-semibold text-[#166534]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#16a34a]" />
                  Live
                </span>
              )}
            </div>
            <h2
              id="customer-orders-title"
              className="font-display mt-0.5 text-2xl font-semibold text-[#1c1917]"
            >
              My Orders &amp; History ({orders.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh orders"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3 py-2 text-xs font-semibold text-[#1c1917] hover:bg-[#f3f1ec] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#9a4306] ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close my orders"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#e4e0d8] text-[#57534e] hover:bg-[#f3f1ec] hover:text-[#1c1917] transition-colors duration-150 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Lookup by Order ID or Phone */}
        <form
          onSubmit={handleLookupSubmit}
          className="flex flex-col gap-2 border-b border-[#e4e0d8] bg-[#faf9f6] px-6 py-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#57534e]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Track by Order ID (e.g. ORD-A1B2C3) or phone number..."
              className="w-full rounded-lg border border-[#e4e0d8] bg-white py-2 pr-3 pl-9 text-xs text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-[#1c1917] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9a4306] transition-colors cursor-pointer"
            >
              Track Order
            </button>
            {activeLookup && (
              <button
                type="button"
                onClick={() => {
                  setLookupInput('');
                  onApplyLookup('');
                }}
                className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[#e4e0d8] bg-white px-3 py-1.5 text-xs font-semibold text-[#57534e] hover:bg-[#f3f1ec] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </form>

        {/* Orders List */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#e4e0d8] bg-[#faf9f6] px-5 py-12 text-center">
              <ShoppingBag
                className="mx-auto h-8 w-8 text-[#9a4306]"
                aria-hidden="true"
              />
              <h3 className="font-display mt-3 text-xl font-semibold text-[#1c1917]">
                No orders found yet
              </h3>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#57534e]">
                {activeLookup
                  ? `No orders matched "${activeLookup}". Check your Order ID or phone number.`
                  : 'Place an order from our menu to track live status and see your order history here.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNewOrder();
                }}
                className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#9a4306] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7c3504] transition-colors cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Order Now</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <article
                  key={order.id}
                  className="rounded-2xl border border-[#e4e0d8] bg-[#faf9f6] p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-[#1c1917]">
                          {order.id}
                        </span>
                        <span className="rounded-md border border-[#e4e0d8] bg-white px-2 py-0.5 text-[11px] font-semibold capitalize text-[#57534e]">
                          {order.orderType}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#57534e] tabular-nums">
                        Placed {formatOrderTimestamp(order.createdAt)} ·{' '}
                        {order.customerName}
                      </p>
                    </div>

                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        ORDER_STATUS_BADGE_STYLES[order.status]
                      }`}
                    >
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </div>

                  {/* Live status stepper */}
                  <OrderStatusTracker status={order.status} compact />

                  {/* Items & Total */}
                  <div className="mt-4 rounded-xl border border-[#e4e0d8] bg-white p-3.5 text-xs">
                    <ul className="space-y-1.5">
                      {order.items.map((item) => (
                        <li
                          key={item.itemId}
                          className="flex items-center justify-between text-[#1c1917]"
                        >
                          <span>
                            <span className="font-semibold tabular-nums">
                              {item.quantity} ×
                            </span>{' '}
                            {item.name}
                          </span>
                          <span className="font-medium text-[#57534e] tabular-nums">
                            {item.unitPrice
                              ? formatInr(item.unitPrice * item.quantity)
                              : '—'}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {order.totalAmount > 0 && (
                      <div className="mt-2.5 flex items-center justify-between border-t border-[#e4e0d8] pt-2.5 text-sm font-semibold text-[#1c1917]">
                        <span>Total</span>
                        <span className="tabular-nums text-[#9a4306]">
                          {formatInr(order.totalAmount)}
                        </span>
                      </div>
                    )}

                    {order.address && (
                      <p className="mt-2 border-t border-[#e4e0d8] pt-2 text-[11px] text-[#57534e]">
                        Delivery address: {order.address}
                      </p>
                    )}
                    {order.notes && (
                      <p className="mt-1 text-[11px] text-[#57534e]">
                        Note: {order.notes}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
