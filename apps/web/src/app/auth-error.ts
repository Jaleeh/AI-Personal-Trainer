import type { ErrorContext } from 'react-oidc-context';

/** A failed sign-in reads as one; any other auth error tells the user they were signed out. */
export function getAuthErrorMessage(source: ErrorContext['source']): string {
  if (source === 'signinCallback' || source === 'signinRedirect') {
    return 'Sign-in failed. Please try again.';
  }

  return "You've been signed out. Please sign in again.";
}
