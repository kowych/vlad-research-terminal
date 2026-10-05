import { timingSafeEqual } from "node:crypto";
export function refreshAllowed(request: Request, config: { enabled: boolean; development: boolean; localMode?: boolean; token?: string }) {
  if (!config.enabled) return false;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer /, "") || "";
  if (config.token) {
    const actual = Buffer.from(supplied), expected = Buffer.from(config.token);
    if (actual.length === expected.length && timingSafeEqual(actual, expected)) return true;
  }
  const url = new URL(request.url);
  // Next's production request URL can use localhost while the browser uses 127.0.0.1.
  // Match the direct Host header; never trust forwarded host headers for local access.
  let host: URL;
  try { host = new URL(`${url.protocol}//${request.headers.get("host") || url.host}`); } catch { return false; }

  return (config.development || config.localMode === true) && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    && ["localhost", "127.0.0.1", "[::1]"].includes(host.hostname)
    && !host.username && !host.password && host.port === url.port
    && request.headers.get("origin") === host.origin
    && [null, "same-origin"].includes(request.headers.get("sec-fetch-site"));
}
