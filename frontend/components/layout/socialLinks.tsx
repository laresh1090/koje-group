"use client"

import { usePathname } from "next/navigation";
import WhatsappIcon from "@/components/layout/whatsappIcon";
import { GROUP_SOCIALS, INITIATIVE_SOCIALS } from "@/data/socials";
import { isInitiativePath } from "@/utils/sitePath";

/** The brand's social icons as bare <a> tags — the caller supplies the
 *  wrapper, since header, footer and sidebar each style them differently. */
export default function SocialLinks() {
  const socials = isInitiativePath(usePathname()) ? INITIATIVE_SOCIALS : GROUP_SOCIALS;

  return (
    <>
      {socials.map((s) => {
        const external = s.href.startsWith("http");
        return (
          <a
            key={s.label}
            href={s.href}
            aria-label={s.label}
            className="d-inline-flex align-items-center justify-content-center"
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {s.icon === "whatsapp" ? <WhatsappIcon /> : <i className={s.icon}></i>}
          </a>
        );
      })}
    </>
  );
}
