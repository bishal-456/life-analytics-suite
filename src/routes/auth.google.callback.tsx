import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Activity } from "lucide-react";

export const Route = createFileRoute("/auth/google/callback")({ component: GoogleCallback });

function GoogleCallback() {
  const nav = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Supabase automatically exchanges the OAuth code in the URL hash/query.
    // We just need to listen for the session to be established.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        subscription.unsubscribe();
        nav({ to: "/dashboard" });
      } else if (event === "SIGNED_OUT") {
        setError("Sign-in failed. Please try again.");
      }
    });

    // Also check if a session already exists (in case the event fires before we subscribe)
    supabase.auth.getSession().then(({ data: { session }, error: err }) => {
      if (err) {
        setError(err.message);
        return;
      }
      if (session) {
        subscription.unsubscribe();
        nav({ to: "/dashboard" });
      }
    });

    return () => subscription.unsubscribe();
  }, [nav]);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background bg-gradient-hero px-5">
        <div className="grid h-12 w-12 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <Activity className="h-6 w-6" />
        </div>
        <div className="text-center">
          <p className="font-semibold text-destructive">Google sign-in failed</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        </div>
        <button
          onClick={() => nav({ to: "/login" })}
          className="rounded-xl bg-gradient-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow"
        >
          Back to login
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background bg-gradient-hero">
      <div className="relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-primary text-primary-foreground shadow-glow">
        <Activity className="h-7 w-7" />
        <span className="absolute -bottom-1 -right-1 h-4 w-4 animate-ping rounded-full bg-primary opacity-75" />
      </div>
      <div className="text-center">
        <p className="font-semibold">Signing you in…</p>
        <p className="mt-0.5 text-sm text-muted-foreground">Please wait while we complete your Google sign-in</p>
      </div>
    </div>
  );
}
