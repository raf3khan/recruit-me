import { headers } from "next/headers";
import { isTestMode } from "@/lib/mode";

/**
 * The public address of this site, for the opt-out link in every email. Outside test mode it
 * must come from APP_URL, never from a request header a sender could spoof. Null when unset.
 */
export async function appUrl(): Promise<string | null> {
  if (process.env.APP_URL) return process.env.APP_URL;
  if (!isTestMode()) return null;
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  return `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
}
