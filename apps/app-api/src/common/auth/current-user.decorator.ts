import { CurrentUser as LibraryCurrentUser } from '@nestjs/authentication';

export type AuthUser = { id: string };

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}

/** The verified caller of the request. */
export const CurrentUser = LibraryCurrentUser;
