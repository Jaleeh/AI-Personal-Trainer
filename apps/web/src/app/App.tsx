import { useAuth } from 'react-oidc-context';

export function App() {
  const auth = useAuth();

  if (auth.isLoading || auth.activeNavigator) {
    return (
      <main className="screen" aria-busy="true">
        <p className="status">Loading…</p>
      </main>
    );
  }

  return (
    <main className="screen">
      <p className="eyebrow">PERSONAL TRAINER</p>
      {auth.isAuthenticated ? <SignedIn /> : <SignedOut />}
    </main>
  );
}

function SignedOut() {
  const auth = useAuth();

  return (
    <>
      <h1 className="title">Your trainer is ready.</h1>
      <section className="card">
        <p className="lead">Sign in or create an account to plan meals and training.</p>
        <button className="btn" type="button" onClick={() => void auth.signinRedirect()}>
          Sign in
        </button>
      </section>
      {auth.error && (
        <p role="alert" className="status">
          Sign-in failed. Please try again.
        </p>
      )}
    </>
  );
}

function SignedIn() {
  const auth = useAuth();
  const profile = auth.user?.profile;
  const displayName = profile?.name ?? profile?.email ?? 'there';

  return (
    <>
      <h1 className="title">Hello, {displayName}</h1>
      <section className="card">
        <p className="lead">You are signed in.</p>
        <button className="btn" type="button" onClick={() => void auth.signoutRedirect()}>
          Sign out
        </button>
      </section>
    </>
  );
}
