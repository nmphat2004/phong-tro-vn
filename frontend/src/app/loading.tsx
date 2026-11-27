// SCR:COMMON-04
// REQ: WEB-004, PIT-210
import { Skeleton } from '@/components/ui/skeleton';
import { COMMON_MESSAGES } from '@/lib/messages/common';

export default function Loading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-6 px-4 py-8"
      aria-label={COMMON_MESSAGES.loadingLabel}
    >
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-3 rounded-xl border p-4">
            <Skeleton className="h-44 w-full rounded-lg" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

