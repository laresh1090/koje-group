import { redirect } from "next/navigation";
import { PRODUCTION_HREF } from "@/data/originals";

/**
 * Koje Production is no longer listed as an arm; uniforms and bulk orders are
 * handled by Koje Originals. The old address still leads there for old links.
 * The old "coming soon" page is in git history if Production gets its own site.
 */
export default function KojeProductionPage() {
  redirect(PRODUCTION_HREF);
}
