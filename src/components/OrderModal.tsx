import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import { MENU_ITEMS } from '../data/menu';
import {
  submitFoodOrder,
  type OrderItemRecord,
  type OrderRecord,
  type OrderType,
  type SiteMenuItemConfig,
} from '../utils/analytics';
import { formatInr, parsePriceInr } from '../utils/menu';
import { validateCustomerPhone } from '../utils/phone';
import {
  ORDER_STATUS_BADGE_STYLES,
  ORDER_STATUS_LABELS,
  OrderStatusTracker,
} from './OrderStatusTracker';

interface OrderModalProps {
  open: boolean;
  initialDishId: string | null;
  menuItems: SiteMenuItemConfig[];
  restaurantName: string;
  orderingEnabled: boolean;
  liveOrders: OrderRecord[];
  onOrderCreated: (order: OrderRecord) => void;
  onViewMyOrders: () => void;
  onClose: () => void;
}

const ORDER_TYPES: { value: OrderType; label: string }[] = [
  { value: 'pickup', label: 'Pickup' },
  { value: 'dine-in', label: 'Dine-in' },
  { value: 'delivery', label: 'Delivery' },
];

export function OrderModal({
  open,
  initialDishId,
  menuItems,
  restaurantName,
  orderingEnabled,
  liveOrders,
  onOrderCreated,
  onViewMyOrders,
  onClose,
}: OrderModalProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('pickup');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmedOrder(null);
    if (initialDishId) {
      setQuantities({ [initialDishId]: 1 });
    } else {
      setQuantities({});
    }
  }, [open, initialDishId]);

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

  const selectedItems = useMemo<OrderItemRecord[]>(() => {
    return menuItems
      .filter((item) => item.available !== false && (quantities[item.id] ?? 0) > 0)
      .map((item) => ({
        itemId: item.id,
        name: item.name,
        quantity: quantities[item.id],
        unitPrice: parsePriceInr(item.price),
      }));
  }, [menuItems, quantities]);

  const totalItems = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.quantity, 0),
    [selectedItems],
  );

  const totalAmount = useMemo(
    () =>
      selectedItems.reduce(
        (sum, item) => sum + (item.unitPrice ?? 0) * item.quantity,
        0,
      ),
    [selectedItems],
  );

  if (!open) return null;

  const adjustQuantity = (itemId: string, delta: number) => {
    setQuantities((prev) => {
      const nextQty = Math.max(0, Math.min(50, (prev[itemId] ?? 0) + delta));
      const updated = { ...prev };
      if (nextQty === 0) {
        delete updated[itemId];
      } else {
        updated[itemId] = nextQty;
      }
      return updated;
    });
  };

  const resetForm = () => {
    setQuantities(initialDishId ? { [initialDishId]: 1 } : {});
    setCustomerName('');
    setPhone('');
    setOrderType('pickup');
    setAddress('');
    setNotes('');
    setError(null);
    setConfirmedOrder(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!orderingEnabled) {
      setError('Online ordering is currently paused. Please call us directly.');
      return;
    }
    if (selectedItems.length === 0) {
      setError('Please select at least one dish to order.');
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
      const order = await submitFoodOrder({
        customerName,
        phone: phoneCheck.normalized,
        orderType,
        address,
        notes,
        items: selectedItems,
      });
      setConfirmedOrder(order);
      onOrderCreated(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order right now.');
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
        aria-labelledby="order-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#e4e0d8] bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#e4e0d8] px-6 py-4">
          <div>
            <p className="text-xs font-medium text-[#9a4306]">Online Order</p>
            <h2
              id="order-modal-title"
              className="font-display mt-0.5 text-2xl font-semibold text-[#1c1917]"
            >
              Order from {restaurantName || RESTAURANT_CONFIG.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close order dialog"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#e4e0d8] text-[#57534e] hover:bg-[#f3f1ec] hover:text-[#1c1917] transition-colors duration-150 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          {confirmedOrder ? (() => {
            const activeOrder =
              liveOrders.find((item) => item.id === confirmedOrder.id) ??
              confirmedOrder;
            return (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#15803d]"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="text-sm font-semibold text-[#14532d]">
                          Order placed successfully
                        </h3>
                        <p className="mt-1 text-sm text-[#166534]">
                          Order ID{' '}
                          <span className="font-mono font-semibold">
                            {activeOrder.id}
                          </span>{' '}
                          for {activeOrder.customerName}.
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        ORDER_STATUS_BADGE_STYLES[activeOrder.status]
                      }`}
                    >
                      {ORDER_STATUS_LABELS[activeOrder.status]}
                    </span>
                  </div>

                  <div className="mt-3 rounded-lg bg-white/80 p-3">
                    <OrderStatusTracker status={activeOrder.status} compact />
                  </div>
                </div>

                <div className="rounded-xl border border-[#e4e0d8] bg-[#faf9f6] p-4 text-sm">
                  <div className="flex items-center justify-between border-b border-[#e4e0d8] pb-2.5 text-xs text-[#57534e]">
                    <span className="capitalize">Type: {activeOrder.orderType}</span>
                    <span className="tabular-nums">{activeOrder.phone}</span>
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {activeOrder.items.map((item) => (
                      <li
                        key={item.itemId}
                        className="flex items-center justify-between text-[#1c1917]"
                      >
                        <span>
                          {item.name} × {item.quantity}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {item.unitPrice
                            ? formatInr(item.unitPrice * item.quantity)
                            : '—'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {activeOrder.totalAmount > 0 && (
                    <div className="mt-3 flex items-center justify-between border-t border-[#e4e0d8] pt-2.5 font-semibold text-[#1c1917]">
                      <span>Total Amount</span>
                      <span className="tabular-nums text-[#9a4306]">
                        {formatInr(activeOrder.totalAmount)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onViewMyOrders();
                    }}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white px-4 py-2 text-sm font-semibold text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer"
                  >
                    Order History &amp; Live Status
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
            );
          })() : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-sm text-[#991b1b]"
                >
                  {error}
                </div>
              )}

              {/* Dish Selector */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1c1917]">
                    Select Dishes
                  </span>
                  <span className="text-xs font-medium text-[#9a4306] tabular-nums">
                    {totalItems} {totalItems === 1 ? 'item' : 'items'}
                    {totalAmount > 0 ? ` · ${formatInr(totalAmount)}` : ''}
                  </span>
                </div>

                <ul className="mt-2 max-h-56 divide-y divide-[#e4e0d8] overflow-y-auto rounded-xl border border-[#e4e0d8] bg-[#faf9f6]">
                  {menuItems.map((item) => {
                    const qty = quantities[item.id] ?? 0;
                    const isAvailable = item.available !== false;
                    return (
                      <li
                        key={item.id}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                          isAvailable ? '' : 'opacity-55'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#1c1917]">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-[#57534e]">
                            {isAvailable
                              ? item.price ?? 'Price confirmed on call'
                              : 'Currently unavailable'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => adjustQuantity(item.id, -1)}
                            disabled={qty === 0 || !isAvailable}
                            aria-label={`Remove one ${item.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white text-[#1c1917] hover:bg-[#f3f1ec] disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="w-6 text-center text-sm font-semibold text-[#1c1917] tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustQuantity(item.id, 1)}
                            disabled={!isAvailable}
                            aria-label={`Add one ${item.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white text-[#1c1917] hover:bg-[#f3f1ec] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Order Type */}
              <div>
                <span className="block text-xs font-semibold text-[#1c1917]">
                  Order Type
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {ORDER_TYPES.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setOrderType(option.value)}
                      className={`min-h-[40px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        orderType === option.value
                          ? 'border-[#9a4306] bg-[#fef3c7] text-[#9a4306]'
                          : 'border-[#e4e0d8] bg-[#faf9f6] text-[#57534e] hover:bg-[#f3f1ec]'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Customer Details */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="order-customer-name"
                    className="block text-xs font-semibold text-[#1c1917]"
                  >
                    Full Name
                  </label>
                  <input
                    id="order-customer-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Manpreet Kaur"
                    className="mt-1.5 w-full rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="order-customer-phone"
                    className="block text-xs font-semibold text-[#1c1917]"
                  >
                    Valid Mobile Number
                  </label>
                  <input
                    id="order-customer-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 98152 47890"
                    className="mt-1.5 w-full rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {orderType === 'delivery' && (
                <div>
                  <label
                    htmlFor="order-delivery-address"
                    className="block text-xs font-semibold text-[#1c1917]"
                  >
                    Delivery Address
                  </label>
                  <input
                    id="order-delivery-address"
                    type="text"
                    required
                    minLength={5}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House no., street, landmark in Gurdaspur..."
                    className="mt-1.5 w-full rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="order-notes"
                  className="block text-xs font-semibold text-[#1c1917]"
                >
                  Order Notes (optional)
                </label>
                <textarea
                  id="order-notes"
                  rows={2}
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Spice level, extra cheese, pickup time..."
                  className="mt-1.5 w-full resize-none rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-sm text-[#1c1917] placeholder:text-[#a8a29e] focus:border-[#9a4306] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-col-reverse gap-2.5 border-t border-[#e4e0d8] pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={handleClose}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#e4e0d8] bg-white px-4 py-2 text-sm font-semibold text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || totalItems === 0}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#9a4306] px-5 py-2 text-sm font-semibold text-white hover:bg-[#7c3504] disabled:opacity-60 transition-colors duration-150 cursor-pointer"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Placing Order...'
                      : totalAmount > 0
                        ? `Place Order (${formatInr(totalAmount)})`
                        : `Place Order (${totalItems})`}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
