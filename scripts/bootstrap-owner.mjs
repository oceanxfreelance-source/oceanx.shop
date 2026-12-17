#!/usr/bin/env node
/**
 * One-time owner account setup, run during `vercel-build` after migrations.
 *
 * If OWNER_BOOTSTRAP_USERNAME and OWNER_BOOTSTRAP_PASSWORD are set and the
 * store has NO owner yet, this creates that account (already confirmed) and
 * makes it the owner. Once any owner exists it does nothing, so it can never
 * be used to take over a store. Remove the two variables after first login.
 *
 * The username signs in on the normal login page ("admin" → an internal
 * address on a domain that can't be registered publicly). If an account with
 * that address already exists, its password is reset to the bootstrap one,
 * so nobody who pre-registered it can keep access.
 *
 * Never fails the build: problems are logged and the deploy continues.
 */

const USERNAME_EMAIL_DOMAIN = "users.oceanx.local"; // keep in sync with src/lib/usernames.ts
const log = (m) => console.log(`[owner-setup] ${m}`);

async function main() {
  const username = process.env.OWNER_BOOTSTRAP_USERNAME?.trim().toLowerCase();
  const password = process.env.OWNER_BOOTSTRAP_PASSWORD ?? "";
  if (!username || !password) return; // not requested

  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return log("Skipped: Supabase URL or service key is not available in this build.");
  if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) return log("Skipped: the username must be 3–32 letters, digits, dots, dashes or underscores.");
  if (password.length < 12 || /^\d+$/.test(password)) return log("Skipped: the password must be at least 12 characters and not only digits.");

  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const api = async (path, init = {}) => {
    const res = await fetch(`${url}${path}`, { ...init, headers: { ...headers, ...init.headers } });
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    return { ok: res.ok, status: res.status, body };
  };

  const owners = await api("/rest/v1/profiles?role=eq.owner&select=id&limit=1");
  if (!owners.ok) return log(`Skipped: could not check for an owner (HTTP ${owners.status}).`);
  if (Array.isArray(owners.body) && owners.body.length) return log("An owner already exists, nothing to do. You can remove OWNER_BOOTSTRAP_USERNAME and OWNER_BOOTSTRAP_PASSWORD.");

  const email = `${username}@${USERNAME_EMAIL_DOMAIN}`;
  const displayName = username === "admin" ? "Admin" : username;
  const created = await api("/auth/v1/admin/users", {
    method: "POST",
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: displayName } }),
  });
  if (!created.ok) {
    // Already registered: find it and reset its password so only the bootstrap password works.
    const list = await api(`/auth/v1/admin/users?per_page=1000`);
    const users = list.body?.users ?? [];
    const existing = users.find((u) => u.email?.toLowerCase() === email);
    if (!existing) return log(`Could not create the account (HTTP ${created.status}).`);
    const upd = await api(`/auth/v1/admin/users/${existing.id}`, { method: "PUT", body: JSON.stringify({ password, email_confirm: true, user_metadata: { full_name: displayName } }) });
    if (!upd.ok) return log(`Could not update the existing account (HTTP ${upd.status}).`);
  }

  const promoted = await api("/rest/v1/rpc/promote_to_owner", { method: "POST", body: JSON.stringify({ p_email: email }) });
  await api(`/rest/v1/profiles?email=eq.${encodeURIComponent(email)}`, { method: "PATCH", body: JSON.stringify({ full_name: displayName }) });
  if (!promoted.ok) return log(`The account exists but could not be made owner (HTTP ${promoted.status}).`);
  log(`Owner account "${username}" is ready. Sign in with that username on /login, then remove OWNER_BOOTSTRAP_USERNAME and OWNER_BOOTSTRAP_PASSWORD from the environment.`);
}

main().catch((err) => log(`Skipped after an error: ${err instanceof Error ? err.message : String(err)}`));
