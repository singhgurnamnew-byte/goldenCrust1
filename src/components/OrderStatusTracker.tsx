import { CheckCircle2, ChefHat, Clock, XCircle } from 'lucide-react';
import type { OrderStatus } from '../utils/analytics';

export const ORDER_STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  pending: 'border-[#fde68a] bg-[#fef3c7] text-[#92400e]',
  preparing: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]',
  completed: 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]',
  cancelled: 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Order Placed',
  preparing: 'Preparing',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const STEPS: { key: Exclude<OrderStatus, 'cancelled'>; label: string; Icon: typeof Clock }[] = [
  { key: 'pending', label: 'Placed', Icon: Clock },
  { key: 'preparing', label: 'Preparing', Icon: ChefHat },
  { key: 'completed', label: 'Ready', Icon: CheckCircle2 },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'pending') return 0;
  if (status === 'preparing') return 1;
  if (status === 'completed') return 2;
  return -1;
}

interface OrderStatusTrackerProps {
  status: OrderStatus;
  compact?: boolean;
}

export function OrderStatusTracker({
  status,
  compact = false,
}: OrderStatusTrackerProps) {
  if (status === 'cancelled') {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-medium text-[#991b1b]">
        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>This order was cancelled.</span>
      </div>
    );
  }

  const activeIndex = getStepIndex(status);

  return (
    <div className={compact ? 'pt-2' : 'pt-3'}>
      <div className="grid grid-cols-3 gap-2">
        {STEPS.map((step, index) => {
          const isReached = index <= activeIndex;
          const isCurrent = index === activeIndex;
          const Icon = step.Icon;
          return (
            <div key={step.key} className="flex flex-col items-start gap-1.5">
              <div
                className={`h-1.5 w-full rounded-full transition-colors duration-300 ${
                  isReached ? 'bg-[#9a4306]' : 'bg-[#e4e0d8]'
                }`}
              />
              <div
                className={`flex items-center gap-1 text-[11px] font-semibold ${
                  isCurrent
                    ? 'text-[#9a4306]'
                    : isReached
                      ? 'text-[#1c1917]'
                      : 'text-[#a8a29e]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{step.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
