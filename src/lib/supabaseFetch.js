const AUTH_TIMEOUT_MS = 15000;
const READ_TIMEOUT_MS = 20000;
const WRITE_TIMEOUT_MS = 60000;

function namedError(name, message) {
  const error = new Error(message);
  error.name = name;
  return error;
}

// Supabase requests have no time limit of their own, and every data request
// waits for the login check, so one stalled request would hang the whole app.
export function createSupabaseFetch(
  anonKey,
  {
    fetch: baseFetch = (...args) => globalThis.fetch(...args),
    authTimeout = AUTH_TIMEOUT_MS,
    readTimeout = READ_TIMEOUT_MS,
    writeTimeout = WRITE_TIMEOUT_MS,
  } = {},
) {
  return async (input, init = {}) => {
    const { pathname } = new URL(typeof input === "string" ? input : input.url ?? input);
    const method = (init.method || "GET").toUpperCase();
    const isAuth = pathname.startsWith("/auth/");
    const isWrite = !isAuth && method !== "GET" && method !== "HEAD";

    // When a login cannot be renewed, supabase-js falls back to the public key.
    // The database then returns empty lists, which look like missing data.
    if (
      pathname.startsWith("/rest/") &&
      new Headers(init.headers).get("Authorization") === `Bearer ${anonKey}`
    ) {
      throw namedError(
        "Login problem",
        "Your login could not be confirmed. Check your internet connection and try again, or log in again.",
      );
    }

    const controller = new AbortController();
    const abortFromCaller = () => controller.abort(init.signal.reason);
    if (init.signal?.aborted) abortFromCaller();
    else init.signal?.addEventListener("abort", abortFromCaller, { once: true });

    // Not cleared when the headers arrive: the body can stall too. Aborting a
    // request that has already finished does nothing.
    const limit = isAuth ? authTimeout : isWrite ? writeTimeout : readTimeout;
    setTimeout(() => {
      controller.abort(
        namedError(
          "Connection problem",
          isWrite
            ? "The server took too long to respond. Your changes may or may not have been saved, so check the list before trying again."
            : "The server took too long to respond. Check your internet connection and try again.",
        ),
      );
    }, limit);

    return baseFetch(input, { ...init, signal: controller.signal });
  };
}
