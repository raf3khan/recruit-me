import type { Metadata } from "next";

/** The recipient's stop page: public, never indexed. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function OptOutLayout({ children }: LayoutProps<"/[lang]/opt-out">) {
  return <div className="main public">{children}</div>;
}
