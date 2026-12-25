import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { supabase } from "../lib/supabaseClient";
import LoadError from "./LoadError";

const CHECK_TIMEOUT_MS = 20000;

// Returns the signed-in user's role, or null when nobody is signed in.
async function getRole() {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();
  // A connection failure does not mean the login has ended.
  if (sessionError && isAuthRetryableFetchError(sessionError)) throw sessionError;
  if (!session) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();
  if (error) throw error;
  // A first-time user's profile may still be being created; it is always USER.
  return profile?.role === "ADMIN" ? "ADMIN" : "USER";
}

export default function RequireAuth({ role: requiredRole, children }) {
  const [access, setAccess] = useState({ status: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const update = (next) => {
      if (active) setAccess(next);
    };

    // The login check can also be blocked by another tab, so it gets its own limit.
    const timer = setTimeout(
      () =>
        update({
          status: "error",
          message:
            "The login check took too long. Check your internet connection and try again.",
        }),
      CHECK_TIMEOUT_MS,
    );

    getRole()
      .then((role) => update(role ? { status: "ok", role } : { status: "signedOut" }))
      .catch((error) => {
        console.error("Could not check the login:", error);
        update({ status: "error", message: error.message });
      })
      .finally(() => clearTimeout(timer));

    // Only sign-out matters here. Reacting to the other events, which also fire
    // when the tab regains focus, would discard a half-filled form.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") update({ status: "signedOut" });
    });

    return () => {
      active = false;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [attempt]);

  if (access.status === "checking") {
    return (
      <p role="status" style={{ padding: "48px", textAlign: "center" }}>
        Checking your login...
      </p>
    );
  }
  if (access.status === "error") {
    return (
      <LoadError
        what="your login"
        message={access.message}
        onRetry={() => {
          setAccess({ status: "checking" });
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (access.status === "signedOut") return <Navigate to="/admin/login" replace />;
  if (access.role !== requiredRole) {
    return (
      <Navigate
        to={access.role === "ADMIN" ? "/admin/dashboard" : "/user/dashboard"}
        replace
      />
    );
  }
  return children;
}
