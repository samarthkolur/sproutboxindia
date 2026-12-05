// The origin the visitor actually used.
//
// Inside the auth() middleware wrapper, next-auth rewrites req.nextUrl to the
// AUTH_URL / NEXTAUTH_URL origin. On Vercel that variable can be set for every
// environment, so on this branch's own address `new URL(path, req.nextUrl)`
// pointed at the production site, and a signed-in visitor on /login was sent
// to the other deployment (where they have no session) and looped. The Host
// headers still carry the real address, so build redirects from those.
export function requestOrigin(headers: Headers, fallback: string): string {
  const host = (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0]?.trim();
  if (!host) return fallback;
  const forwardedProto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = forwardedProto || new URL(fallback).protocol.replace(":", "");
  return `${proto}://${host}`;
}
