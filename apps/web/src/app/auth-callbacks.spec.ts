import { expect, test } from 'vitest';
import { isSignoutReturn } from './auth-callbacks';

const ORIGIN = 'http://localhost:9080';

test('treats a return with only a state as a sign-out return', () => {
  const url = new URL(`${ORIGIN}/?state=abc`);

  const result = isSignoutReturn(url, ORIGIN);

  expect(result).toBe(true);
});

test('does not treat a successful sign-in return as a sign-out return', () => {
  const url = new URL(`${ORIGIN}/?code=xyz&state=abc`);

  const result = isSignoutReturn(url, ORIGIN);

  expect(result).toBe(false);
});

test('does not treat a failed sign-in return as a sign-out return', () => {
  const url = new URL(`${ORIGIN}/?error=access_denied&state=abc`);

  const result = isSignoutReturn(url, ORIGIN);

  expect(result).toBe(false);
});

test('does not treat any return as a sign-out return when no logout redirect is set', () => {
  const url = new URL(`${ORIGIN}/?state=abc`);

  const result = isSignoutReturn(url, undefined);

  expect(result).toBe(false);
});
