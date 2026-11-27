// SCR:COMMON-04
// REQ: WEB-004, PIT-210
import Link from 'next/link';
import { COMMON_MESSAGES } from '@/lib/messages/common';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <span className="text-4xl font-bold text-primary">
        {COMMON_MESSAGES.notFoundCode}
      </span>
      <h1 className="mt-2 text-2xl font-semibold text-foreground">
        {COMMON_MESSAGES.notFoundTitle}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {COMMON_MESSAGES.notFoundDescription}
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {COMMON_MESSAGES.backHomeButton}
      </Link>
    </div>
  );
}
