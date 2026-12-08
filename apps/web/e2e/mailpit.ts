import { expect } from '@playwright/test';

const MAILPIT_API = 'http://localhost:8025/api/v1';
const EMAIL_TIMEOUT_MS = 15_000;
const KEYCLOAK_ACTION_LINK =
  /http:\/\/localhost:8080\/\S*login-actions\/action-token\S*/;

interface MailpitSearchResult {
  messages: { ID: string }[];
}

interface MailpitMessage {
  Text: string;
}

interface EmailQuery {
  to: string;
  subject: string;
}

export async function waitForEmail(query: EmailQuery): Promise<MailpitMessage> {
  let messageId: string | undefined;

  await expect
    .poll(
      async () => {
        messageId = await findMessageId(query);
        return messageId;
      },
      {
        timeout: EMAIL_TIMEOUT_MS,
        message: `email "${query.subject}" to ${query.to}`,
      },
    )
    .toBeDefined();

  return fetchJson<MailpitMessage>(`${MAILPIT_API}/message/${messageId}`);
}

export function getActionLink(message: MailpitMessage): string {
  const link = message.Text.match(KEYCLOAK_ACTION_LINK)?.[0];

  if (!link) {
    throw new Error('No Keycloak action link in the email');
  }

  return link;
}

async function findMessageId({
  to,
  subject,
}: EmailQuery): Promise<string | undefined> {
  const search = new URLSearchParams({
    query: `to:"${to}" subject:"${subject}"`,
  });
  const result = await fetchJson<MailpitSearchResult>(
    `${MAILPIT_API}/search?${search}`,
  );

  return result.messages[0]?.ID;
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`GET ${url} failed: HTTP ${response.status}`);
  }

  return (await response.json()) as T;
}
