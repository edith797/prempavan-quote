import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export default function AuthRedirect() {
  const navigate = useNavigate();
  const location = useLocation();
  const pathnameRef = useRef(location.pathname);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    let active = true;

    async function redirect(user) {
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      // If profile is missing (race condition), we can't redirect yet. 
      // useAuthInit will create it, and the next render/event might catch it.
      if (!profile) return;

      if (profile.role === "ADMIN" && !pathnameRef.current.startsWith("/admin")) {
        navigate("/admin/dashboard", { replace: true });
      }

      if (profile.role === "USER" && !pathnameRef.current.startsWith("/user")) {
        navigate("/user/dashboard", { replace: true });
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
        setTimeout(() => {
          if (active) {
            redirect(session?.user).catch((error) => {
              console.error("Could not redirect the signed-in user:", error);
            });
          }
        }, 500);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  return null;
}