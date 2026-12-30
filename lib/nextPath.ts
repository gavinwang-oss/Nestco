/** Where to go after login. Only allows paths on this site, never another domain. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || /^\/[/\\]/.test(value) || /[\u0000-\u001f\\]/.test(value)) return "/";
  return value;
}

export const loginPath = (next: string) => `/login?next=${encodeURIComponent(next)}`;
