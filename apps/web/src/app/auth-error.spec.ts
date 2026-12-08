import { expect, test } from 'vitest';
import { getAuthErrorMessage } from './auth-error';

test('reports a failed sign-in when the return from Keycloak fails', () => {
  const message = getAuthErrorMessage('signinCallback');

  expect(message).toBe('Sign-in failed. Please try again.');
});

test('reports a failed sign-in when the redirect to Keycloak fails', () => {
  const message = getAuthErrorMessage('signinRedirect');

  expect(message).toBe('Sign-in failed. Please try again.');
});

test('reports a sign-out, not a failed sign-in, when the session renewal fails', () => {
  const message = getAuthErrorMessage('renewSilent');

  expect(message).toBe("You've been signed out. Please sign in again.");
});
