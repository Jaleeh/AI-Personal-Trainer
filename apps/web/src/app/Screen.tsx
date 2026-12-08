import type { JSX, ReactNode } from 'react';

interface ScreenProps {
  children: ReactNode;
  isBusy?: boolean;
}

export function Screen({ children, isBusy }: ScreenProps): JSX.Element {
  return (
    <main className="mx-auto max-w-120 px-7 pt-14 pb-6" aria-busy={isBusy}>
      {children}
    </main>
  );
}

interface StatusMessageProps {
  children: ReactNode;
  role?: 'alert';
}

export function StatusMessage({
  children,
  role,
}: StatusMessageProps): JSX.Element {
  return (
    <p role={role} className="mt-4 text-on-frame">
      {children}
    </p>
  );
}
