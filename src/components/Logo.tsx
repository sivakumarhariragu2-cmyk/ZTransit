import { Bus } from 'lucide-react';

interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
        <Bus className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            ZTransit
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Chennai MTC
          </span>
        </div>
      )}
    </div>
  );
}
