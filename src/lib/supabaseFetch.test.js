import assert from "node:assert/strict";
import test from "node:test";
import { createSupabaseFetch } from "./supabaseFetch.js";

const REST = "https://example.test/rest/v1/quotations";
const AUTH = "https://example.test/auth/v1/token";
const signedIn = { Authorization: "Bearer user-token" };

function stalledFetch(_input, { signal }) {
  return new Promise((_resolve, reject) => {
    const keepAlive = setTimeout(() => {}, 5000);
    signal.addEventListener("abort", () => {
      clearTimeout(keepAlive);
      reject(signal.reason);
    });
  });
}

test("stalled reads, logins and saves each stop at their own limit", async () => {
  const request = createSupabaseFetch("anon", {
    fetch: stalledFetch,
    authTimeout: 20,
    readTimeout: 40,
    writeTimeout: 60,
  });

  await assert.rejects(request(REST, { headers: signedIn }), /took too long/);
  await assert.rejects(request(AUTH, { method: "POST" }), /Check your internet/);
  await assert.rejects(
    request(REST, { method: "POST", headers: signedIn }),
    /may or may not have been saved/,
  );
});

test("a response whose body stalls is also stopped", async () => {
  const request = createSupabaseFetch("anon", {
    readTimeout: 30,
    fetch: async (_input, { signal }) =>
      new Response(
        new ReadableStream({
          start(stream) {
            const keepAlive = setTimeout(() => {}, 5000);
            signal.addEventListener("abort", () => {
              clearTimeout(keepAlive);
              stream.error(signal.reason);
            });
          },
        }),
      ),
  });

  const response = await request(REST, { headers: signedIn });
  await assert.rejects(response.text(), /took too long/);
});

test("data requests without a user login fail instead of returning nothing", async () => {
  let calls = 0;
  const request = createSupabaseFetch("anon", {
    fetch: async () => {
      calls += 1;
      return new Response("[]");
    },
  });
  const anonymous = { headers: { Authorization: "Bearer anon" } };

  await assert.rejects(request(REST, anonymous), /login could not be confirmed/);
  assert.equal(calls, 0);
  await request(AUTH, { method: "POST", ...anonymous });
  await request(REST, { headers: signedIn });
  assert.equal(calls, 2);
});

test("a caller can still cancel its own request", async () => {
  const request = createSupabaseFetch("anon", { fetch: stalledFetch });
  const controller = new AbortController();
  const pending = request(REST, { headers: signedIn, signal: controller.signal });
  controller.abort(new Error("cancelled by caller"));
  await assert.rejects(pending, /cancelled by caller/);
});
