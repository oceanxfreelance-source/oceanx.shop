/**
 * Builds the original starter products with the same generators and QA as
 * the AI Product Factory, and stores them as "Awaiting Review" with a
 * publish request in the Approval Centre. Nothing is published.
 *   npm run seed:starter
 */
import { createServiceClient } from "../src/lib/supabase/admin";
import { STARTER_SPECS } from "../src/lib/factory/starter-specs";
import { buildProduct, runQa } from "../src/lib/factory/build";
import { persistBuiltProduct } from "../src/lib/factory/persist";
import { requestApproval } from "../src/lib/ai/tasks";
import { slugify } from "../src/lib/utils";

async function main() {
  const supabase = createServiceClient();
  const { data: cats } = await supabase.from("product_categories").select("slug");
  const categorySlugs = (cats ?? []).map((c) => c.slug);
  for (const spec of STARTER_SPECS) {
    const { data: existing } = await supabase.from("products").select("id").eq("slug", slugify(spec.product.name)).maybeSingle();
    if (existing) {
      console.log(`• ${spec.product.name}: already exists, skipped`);
      continue;
    }
    const build = await buildProduct(spec);
    const qa = await runQa(spec, build, { categorySlugs });
    if (!qa.passed) {
      console.error(`✗ ${spec.product.name}: QA failed — ${qa.summary}`);
      continue;
    }
    const productId = await persistBuiltProduct({ spec, build, source: "manual" });
    const approval = await requestApproval({
      actionType: "publish_product",
      title: `Publish product: ${spec.product.name}`,
      summary: `Starter product built from the OceanX template library.\n\nQA score: ${qa.score}/100 — ${qa.summary}\n\nSuggested prices: MVR ${spec.product.suggested_price_mvr} / USD ${spec.product.suggested_price_usd}. Review the listing and prices before approving.`,
      payload: { product_id: productId },
      targetTable: "products",
      targetId: productId,
    });
    console.log(`✓ ${spec.product.name}: ${build.files.length} files, QA ${qa.score}/100, approval ${approval.approval_number}`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
