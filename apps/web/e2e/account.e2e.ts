import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { fetchUsersByEmail } from './keycloak-admin';
import { getActionLink, waitForEmail } from './mailpit';

const CONSENT_LABEL = 'I agree to the app processing my health data';
const PASSWORD = 'a-long-local-test-password';

interface NewUser {
  email: string;
  firstName: string;
  lastName: string;
}

function createNewUser(): NewUser {
  return {
    email: `user-${randomUUID()}@example.com`,
    firstName: 'Alex',
    lastName: 'Trainee',
  };
}

async function openRegistration(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: 'Register' }).click();
}

async function fillRegistration(page: Page, user: NewUser): Promise<void> {
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('First name').fill(user.firstName);
  await page.getByLabel('Last name').fill(user.lastName);
}

async function signUp(page: Page, user: NewUser): Promise<void> {
  await openRegistration(page);
  await fillRegistration(page, user);
  await page.getByLabel(CONSENT_LABEL).check();
  await page.getByRole('button', { name: 'Register' }).click();

  const email = await waitForEmail({ to: user.email, subject: 'Verify email' });
  await page.goto(getActionLink(email));

  await page.getByLabel('New Password').fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Submit' }).click();
}

test('signs up with consent and lands in the app', async ({ page }) => {
  const user = createNewUser();

  await signUp(page, user);

  await expect(
    page.getByRole('heading', { name: 'Hello, Alex Trainee' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
});

test('refuses sign-up without consent', async ({ page }) => {
  const user = createNewUser();
  await openRegistration(page);
  await fillRegistration(page, user);

  await page.getByRole('button', { name: 'Register' }).click();

  await expect(
    page.getByText('You must agree to the app processing your health data.'),
  ).toBeVisible();
  expect(await fetchUsersByEmail(user.email)).toEqual([]);
});

test('signs out', async ({ page }) => {
  const user = createNewUser();
  await signUp(page, user);

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
});

test('sends a password reset email', async ({ browser, page }) => {
  const user = createNewUser();
  await signUp(page, user);
  const freshContext = await browser.newContext();
  const freshPage = await freshContext.newPage();
  await freshPage.goto('/');
  await freshPage.getByRole('button', { name: 'Sign in' }).click();
  await freshPage.getByRole('link', { name: 'Forgot Password?' }).click();
  await freshPage.getByLabel('Email').fill(user.email);

  await freshPage.getByRole('button', { name: 'Submit' }).click();

  const email = await waitForEmail({
    to: user.email,
    subject: 'Reset password',
  });
  expect(getActionLink(email)).toContain('/realms/trainer/');
  await freshContext.close();
});
