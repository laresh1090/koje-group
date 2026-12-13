"use client"

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { toSiteHref } from "@/utils/sitePath";

/**
 * Drop-in for next/link that keeps visitors inside the Koje Initiative
 * section: on a /initiative/... page, links to shared pages (About,
 * Events, Contact...) get the /initiative prefix. Everywhere else it
 * behaves exactly like next/link.
 */
export default function SiteLink({ href, ...props }: ComponentProps<typeof Link>) {
  const pathname = usePathname();
  const resolved = typeof href === "string" ? toSiteHref(href, pathname) : href;
  return <Link href={resolved} {...props} />;
}
