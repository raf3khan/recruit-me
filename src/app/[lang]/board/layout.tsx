import type { Metadata } from "next";

/** Kept out of search engines until the lawyer has looked at republishing job ads. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function BoardLayout({ children }: LayoutProps<"/[lang]/board">) {
  return <div className="main public">{children}</div>;
}
