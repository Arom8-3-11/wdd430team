/** Only same-site relative paths are valid redirect targets. */
export function safeNextPath(
  value: string | null | undefined,
  fallback = "/dashboard",
) {
  return value && /^\/(?![/\\])/.test(value) ? value : fallback;
}
