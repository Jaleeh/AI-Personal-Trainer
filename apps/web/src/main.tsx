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

const STARTUP_ERROR_MESSAGE = "The app couldn't start. Please try again later.";

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('index.html has no #root element');
}
const root = createRoot(rootElement);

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
  console.error('Start-up failed', error);

  root.render(
    <main className="screen">
      <p role="alert" className="status">
        {STARTUP_ERROR_MESSAGE}
      </p>
    </main>,
  );
}

// The code and state must leave the URL, or a reload replays a used code.
function removeCallbackParams(): void {
  window.history.replaceState({}, document.title, window.location.pathname);
}

function isSignoutCallback({ post_logout_redirect_uri: logoutRedirect }: UserManagerSettings): boolean {
  if (!logoutRedirect) {
    return false;
  }

  return window.location.href.startsWith(logoutRedirect) && new URLSearchParams(window.location.search).has('state');
}
