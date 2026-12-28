import {
  REQUEST_STATUS_META,
  type RequestStatus,
  type StatusTone,
} from '@manutix/shared';
import { cn } from '@/lib/utils';

const TONE_CLASSES: Record<StatusTone, string> = {
  info: 'bg-sky-50 text-sky-800 border-sky-200',
  indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  orange: 'bg-orange-50 text-orange-800 border-orange-200',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-300',
  danger: 'bg-red-50 text-red-800 border-red-200',
};

export function StatusBadge({
  status,
  className,
}: {
  status: RequestStatus;
  className?: string;
}) {
  const meta = REQUEST_STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold',
        TONE_CLASSES[meta.tone],
        className,
      )}
    >
      {meta.label}
    </span>
  );
}
