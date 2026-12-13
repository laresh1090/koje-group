import Link from "next/link";
import { usePathname } from "next/navigation"
import { toSiteHref } from "@/utils/sitePath";

type navProps = {
    href: string,
    children: React.ReactNode,
    className?: string,
    /** Extra pathnames that should also mark this link active. Used by parent
     *  tabs like "Our Arms", whose own href is "#" but which must highlight
     *  while any of their submenu pages is open. */
    activePaths?: string[],
    newPage?: boolean,
}


export default function NavLink({ href, children, className, activePaths, newPage }: navProps) {

    const pathName = usePathname();

    // On /initiative/... pages, shared links (About, Events...) stay
    // inside the initiative section — see utils/sitePath.ts. New-tab links
    // (the arms menu) always point at the real arm page.
    const resolved = newPage ? href : toSiteHref(href, pathName);
    const resolvedActive = activePaths?.map((p) => toSiteHref(p, pathName));

    const isActive = pathName === resolved || (resolvedActive?.includes(pathName) ?? false);

    const targetAttr = newPage ? { target: "_blank", rel: "noopener noreferrer" } : {};

    return (
        <Link href={resolved} className={[className, isActive && "activate"].filter(Boolean).join(" ")} role="button" {...targetAttr}>
            {children}
        </Link>
    )

}
