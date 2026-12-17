/**
 * Staff can sign in with a username instead of an email address. A username
 * maps to an internal address on a domain nobody can receive mail on, and
 * that domain can't be used to register on the public sign-up form.
 */
export const USERNAME_EMAIL_DOMAIN = "users.oceanx.local";

export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,31}$/;

/** "admin" → "admin@users.oceanx.local"; email addresses pass through unchanged. */
export function loginIdToEmail(loginId: string) {
  const v = loginId.trim().toLowerCase();
  return v.includes("@") ? v : `${v}@${USERNAME_EMAIL_DOMAIN}`;
}

export function isUsernameEmail(email: string) {
  return email.trim().toLowerCase().endsWith(`@${USERNAME_EMAIL_DOMAIN}`);
}
