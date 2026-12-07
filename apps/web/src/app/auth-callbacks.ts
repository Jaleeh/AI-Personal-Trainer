const SIGNIN_RESPONSE_PARAMS = ['code', 'error'];

/** Tells a sign-out return apart from a sign-in return, since both come back to the same URL with a `state`. */
export function isSignoutReturn(url: URL, logoutRedirect: string | undefined): boolean {
  if (!logoutRedirect || !url.href.startsWith(logoutRedirect)) {
    return false;
  }

  const hasSigninResponse = SIGNIN_RESPONSE_PARAMS.some((name) => url.searchParams.has(name));

  return url.searchParams.has('state') && !hasSigninResponse;
}
