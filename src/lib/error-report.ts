// Reports errors caught by the app's error boundary. In the browser this logs to the console,
// which is visible in the browser's developer tools and in Vercel's runtime logs.
// It does not depend on any hosted editor.
export function reportError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const route = window.location.pathname;
  const message = error instanceof Error ? error.message : String(error);
  console.error("[shikshak] caught error", { route, ...context, message }, error);
}
