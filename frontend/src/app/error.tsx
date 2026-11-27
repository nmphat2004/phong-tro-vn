'use client';

// SCR:COMMON-04
// REQ: WEB-004, PIT-210
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { COMMON_MESSAGES } from '@/lib/messages/common';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-semibold text-foreground">
        {COMMON_MESSAGES.errorTitle}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {COMMON_MESSAGES.errorDescription}
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button type="button" onClick={reset}>
          {COMMON_MESSAGES.retryButton}
        </Button>
        <Link
          href="/"
          className="inline-flex h-9 items-center justify-center rounded-md border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          {COMMON_MESSAGES.backHomeButton}
        </Link>
      </div>
    </div>
  );
}

