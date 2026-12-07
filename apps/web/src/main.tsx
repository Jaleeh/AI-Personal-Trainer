import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-700.css';
import './styles/tokens.css';
import './styles/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from 'react-oidc-context';
import type { UserManagerSettings } from 'oidc-client-ts';
import { App } from './app/App';
import { fetchRuntimeConfig, type RuntimeConfig } from './app/runtime-config';

const root = createRoot(document.getElementById('root')!);

fetchRuntimeConfig().then(renderApp, renderStartupError);

function renderApp(config: RuntimeConfig): void {
  root.render(
    <StrictMode>
      <AuthProvider
        authority={config.oidcIssuerUrl}
        client_id={config.oidcClientId}
        redirect_uri={window.location.origin}
        post_logout_redirect_uri={window.location.origin}
        scope="openid profile email"
        onSigninCallback={removeCallbackParams}
        matchSignoutCallback={isSignoutCallback}
        onSignoutCallback={removeCallbackParams}
      >
        <App />
      </AuthProvider>
    </StrictMode>,
  );
}

function renderStartupError(error: unknown): void {
  const message = error instanceof Error ? error.message : 'The app could not start.';

  root.render(
    <main className="screen">
      <p role="alert" className="startup-error">
        {message}
      </p>
    </main>,
  );
}

// The code and state must leave the URL, or a reload replays a used code.
function removeCallbackParams(): void {
  window.history.replaceState({}, document.title, window.location.pathname);
}

function isSignoutCallback(settings: UserManagerSettings): boolean {
  const isAtLogoutRedirect = window.location.href.startsWith(settings.post_logout_redirect_uri ?? '');

  return isAtLogoutRedirect && new URLSearchParams(window.location.search).has('state');
}
