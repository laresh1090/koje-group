import { WHATSAPP_URL } from "@/components/layout/whatsappIcon";

/**
 * Social links per brand. `icon` is a flaticon class, or "whatsapp" for the
 * inline SVG (the icon font has no WhatsApp glyph). Replace the "#" hrefs
 * with the real profile URLs.
 */
export type Social = { label: string; icon: string; href: string };

export const GROUP_SOCIALS: Social[] = [
  { label: "Facebook", icon: "flaticon-facebook", href: "#" },
  { label: "LinkedIn", icon: "flaticon-linkedin-big-logo", href: "#" },
  { label: "Instagram", icon: "flaticon-instagram", href: "#" },
  { label: "WhatsApp", icon: "whatsapp", href: WHATSAPP_URL },
];

export const INITIATIVE_SOCIALS: Social[] = [
  { label: "Facebook", icon: "flaticon-facebook", href: "#" },
  { label: "Instagram", icon: "flaticon-instagram", href: "#" },
  { label: "WhatsApp", icon: "whatsapp", href: WHATSAPP_URL },
];
