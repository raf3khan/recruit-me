import { NextResponse, type NextRequest } from "next/server";
import { isUuid } from "@/lib/feed/ids";

/** Sends "/" and any path without a language to the Arabic (default) or English version. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // A board job id that can't exist gets a real 404 here: once the page streams, its status is fixed at 200.
  const boardId = /^\/(ar|en)\/board\/([^/]+)\/?$/.exec(pathname)?.[2];
  if (boardId !== undefined && !isUuid(boardId)) return NextResponse.rewrite(request.nextUrl, { status: 404 });
  // Same for an opt-out link whose token can't exist.
  const optOutToken = /^\/(ar|en)\/opt-out\/([^/]+)\/?$/.exec(pathname)?.[2];
  if (optOutToken !== undefined && !/^[A-Za-z0-9_-]{20,64}$/.test(optOutToken)) return NextResponse.rewrite(request.nextUrl, { status: 404 });
  if (/^\/(ar|en)(\/|$)/.test(pathname)) return;
  const prefersEnglish = (request.headers.get("accept-language") ?? "").toLowerCase().startsWith("en");
  const url = request.nextUrl.clone();
  url.pathname = `/${prefersEnglish ? "en" : "ar"}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico|.*\\..*).*)"],
};
