import { PRIORITY_META, type PriorityCode } from '@manutix/shared';
import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

const PRIORITY_CLASSES: Record<PriorityCode, string> = {
  BAIXA: 'bg-slate-100 text-slate-700 border-slate-300',
  MEDIA: 'bg-sky-50 text-sky-800 border-sky-200',
  ALTA: 'bg-orange-50 text-orange-800 border-orange-200',
  URGENTE: 'bg-red-50 text-red-800 border-red-300',
};

export function PriorityBadge({
  priority,
  className,
}: {
  priority: PriorityCode;
  className?: string;
}) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold',
        PRIORITY_CLASSES[priority],
        className,
      )}
    >
      {priority === 'URGENTE' && (
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{meta.label}</span>
    </span>
  );
}
