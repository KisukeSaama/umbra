import type { ComponentProps } from "react";
import { Link as RouterLink } from "react-router";

/**
 * A link inside Umbra. `scroll={false}` is for one that changes what a page
 * shows without being another page: a filter, a column, a page of a list.
 */
export default function Link({
  href,
  scroll = true,
  ...props
}: Omit<
  ComponentProps<typeof RouterLink>,
  "to" | "preventScrollReset" | "href"
> & { href: string; scroll?: boolean }) {
  return <RouterLink to={href} preventScrollReset={!scroll} {...props} />;
}
