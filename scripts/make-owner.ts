/**
 * Promote an existing account to Owner (CEO). The person must have signed up first.
 *   npm run make-owner -- you@example.com
 */
import { createServiceClient } from "../src/lib/supabase/admin";

async function main() {
  const email = process.argv[2];
  if (!email || !email.includes("@")) {
    console.error("Usage: npm run make-owner -- you@example.com");
    process.exit(1);
  }
  const { data, error } = await createServiceClient().rpc("promote_to_owner", { p_email: email });
  if (error) {
    console.error(`Failed: ${error.message}`);
    process.exit(1);
  }
  console.log(`✓ ${email} is now the Owner (profile ${data}). Sign out and back in, then open /admin.`);
}
main();
