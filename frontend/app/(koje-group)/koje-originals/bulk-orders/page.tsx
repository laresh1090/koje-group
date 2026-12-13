import { redirect } from "next/navigation";
import { PRODUCTION_HREF } from "@/data/originals";

/** Short alias for the Bulk Order page. */
export default function BulkOrdersRedirect() {
  redirect(PRODUCTION_HREF);
}
