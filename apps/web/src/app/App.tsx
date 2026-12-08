import { useEffect, type JSX, type ReactNode } from 'react';
import { useAuth } from 'react-oidc-context';
import { Screen, StatusMessage } from './Screen';
import { removeCallbackParams } from './auth-callbacks';
import { getAuthErrorMessage } from './auth-error';

export function App(): JSX.Element {
  const auth = useAuth();
  const errorSource = auth.error?.source;

  // The library clears the URL only after a successful return, so a failed one is cleared here.
  useEffect(() => {
    if (errorSource === 'signinCallback' || errorSource === 'signoutCallback') {
      removeCallbackParams();
    }
  }, [errorSource]);

  if (auth.isLoading || auth.activeNavigator) {
    return (
      <Screen isBusy>
        <StatusMessage>Loading…</StatusMessage>
      </Screen>
    );
  }

  return (
    <Screen>
      <p className="text-eyebrow font-bold tracking-widest text-on-frame-muted">
        PERSONAL TRAINER
      </p>
      {auth.isAuthenticated ? <SignedIn /> : <SignedOut />}
    </Screen>
  );
}

function SignedOut() {
  const auth = useAuth();
  const errorSource = auth.error?.source;

  return (
    <>
      <Greeting
        title="Your trainer is ready."
        lead="Sign in or create an account to plan meals and training."
      >
        <ActionButton onClick={() => void auth.signinRedirect()}>
          Sign in
        </ActionButton>
      </Greeting>
      {errorSource && (
        <StatusMessage role="alert">
          {getAuthErrorMessage(errorSource)}
        </StatusMessage>
      )}
    </>
  );
}

function SignedIn() {
  const auth = useAuth();
  const profile = auth.user?.profile;
  const displayName = profile?.name || profile?.email || 'there';

  return (
    <Greeting title={`Hello, ${displayName}`} lead="You are signed in.">
      <ActionButton onClick={() => void auth.signoutRedirect()}>
        Sign out
      </ActionButton>
    </Greeting>
  );
}

interface GreetingProps {
  title: string;
  lead: string;
  children: ReactNode;
}

function Greeting({ title, lead, children }: GreetingProps) {
  return (
    <>
      <h1 className="mt-1 text-title font-bold wrap-anywhere">{title}</h1>
      <section className="mt-5 rounded-card bg-bg px-5 pt-6 pb-5 text-ink shadow-card">
        <p className="leading-normal text-muted">{lead}</p>
        {children}
      </section>
    </>
  );
}

interface ActionButtonProps {
  children: ReactNode;
  onClick: () => void;
}

function ActionButton({ children, onClick }: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 flex min-h-13 w-full cursor-pointer items-center justify-center rounded-control bg-frame text-button font-bold text-on-frame transition-[scale,opacity] duration-(--duration-fast) ease-out-expo hover:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ink active:scale-98 motion-reduce:transition-none"
    >
      {children}
    </button>
  );
}
