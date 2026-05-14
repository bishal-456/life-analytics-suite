import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Activity, CheckCircle2, ChevronRight, Loader2 } from "lucide-react";

export const Route = createFileRoute("/onboarding")({ component: OnboardingPage });

const AVATARS = [
  { id: "lion",    emoji: "🦁", bg: "from-orange-400 to-amber-500" },
  { id: "fox",     emoji: "🦊", bg: "from-orange-500 to-red-500" },
  { id: "wolf",    emoji: "🐺", bg: "from-slate-400 to-slate-600" },
  { id: "panda",   emoji: "🐼", bg: "from-gray-400 to-gray-600" },
  { id: "penguin", emoji: "🐧", bg: "from-sky-400 to-blue-600" },
  { id: "owl",     emoji: "🦉", bg: "from-amber-500 to-orange-700" },
  { id: "tiger",   emoji: "🐯", bg: "from-yellow-400 to-orange-600" },
  { id: "cat",     emoji: "🐱", bg: "from-purple-400 to-violet-600" },
  { id: "dog",     emoji: "🐶", bg: "from-yellow-400 to-amber-500" },
  { id: "frog",    emoji: "🐸", bg: "from-green-400 to-emerald-600" },
  { id: "dragon",  emoji: "🐉", bg: "from-red-500 to-rose-700" },
  { id: "unicorn", emoji: "🦄", bg: "from-pink-400 to-fuchsia-600" },
  { id: "bear",    emoji: "🐻", bg: "from-amber-600 to-amber-800" },
  { id: "koala",   emoji: "🐨", bg: "from-zinc-400 to-zinc-600" },
  { id: "phoenix", emoji: "🔥", bg: "from-red-500 to-yellow-500" },
  { id: "star",    emoji: "⭐", bg: "from-yellow-400 to-orange-500" },
];

export function AvatarDisplay({ avatar, size = "md" }: { avatar: string | null; size?: "sm" | "md" | "lg" }) {
  const found = AVATARS.find((a) => a.id === avatar) ?? AVATARS[0];
  const sizes = { sm: "h-8 w-8 text-base", md: "h-11 w-11 text-xl", lg: "h-16 w-16 text-3xl" };
  return (
    <div className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br ${found.bg} ${sizes[size]}`}>
      {found.emoji}
    </div>
  );
}

function OnboardingPage() {
  const nav = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [step, setStep] = useState<"avatar" | "name">("avatar");
  const [selectedAvatar, setSelectedAvatar] = useState("lion");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) nav({ to: "/login" });
    if (profile?.onboarded) nav({ to: "/dashboard" });
    if (profile?.display_name) setUsername(profile.display_name);
    if (profile?.avatar) setSelectedAvatar(profile.avatar);
  }, [user, profile, nav]);

  const finish = async () => {
    const trimmed = username.trim();
    if (!trimmed) return toast.error("Please enter a display name");
    if (trimmed.length < 2) return toast.error("Name must be at least 2 characters");
    if (!user) return;

    setBusy(true);
    const [metaRes, profileRes] = await Promise.all([
      supabase.auth.updateUser({ data: { display_name: trimmed, avatar: selectedAvatar } }),
      supabase.from("profiles").update({ display_name: trimmed, onboarded: true }).eq("id", user.id),
    ]);

    if (metaRes.error) { toast.error(metaRes.error.message); setBusy(false); return; }
    if (profileRes.error) { toast.error(profileRes.error.message); setBusy(false); return; }

    await refreshProfile();
    toast.success("Welcome to Life Analytics! 🎉");
    nav({ to: "/dashboard" });
  };

  const currentAvatar = AVATARS.find((a) => a.id === selectedAvatar) ?? AVATARS[0];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background bg-gradient-hero px-5 py-10">
      <div className="mb-8 flex items-center gap-2">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-primary text-primary-foreground shadow-elegant">
          <Activity className="h-4 w-4" />
        </div>
        <span className="font-semibold tracking-tight">Life Analytics</span>
      </div>

      <div className="w-full max-w-md rounded-3xl border bg-card p-6 shadow-elegant sm:p-8">
        {/* Progress */}
        <div className="mb-6 flex items-center gap-3">
          <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${step === "avatar" ? "bg-gradient-primary text-primary-foreground" : "bg-success text-white"}`}>
            {step === "name" ? <CheckCircle2 className="h-4 w-4" /> : "1"}
          </div>
          <div className={`h-0.5 flex-1 transition-all ${step === "name" ? "bg-primary" : "bg-border"}`} />
          <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${step === "name" ? "bg-gradient-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
            2
          </div>
        </div>

        {step === "avatar" && (
          <>
            <h1 className="text-2xl font-bold tracking-tight">Pick your avatar</h1>
            <p className="mt-1 text-sm text-muted-foreground">This will represent you across the app</p>

            <div className="mt-6 grid grid-cols-4 gap-3">
              {AVATARS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedAvatar(a.id)}
                  className={`relative flex aspect-square items-center justify-center rounded-2xl bg-gradient-to-br ${a.bg} text-3xl shadow-sm transition-all hover:scale-105 ${selectedAvatar === a.id ? "ring-4 ring-primary ring-offset-2 scale-105" : ""}`}
                >
                  {a.emoji}
                  {selectedAvatar === a.id && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="mt-6 flex items-center gap-3 rounded-2xl bg-secondary/50 px-4 py-3">
              <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br ${currentAvatar.bg} text-2xl`}>
                {currentAvatar.emoji}
              </div>
              <div>
                <div className="text-sm font-semibold capitalize">{currentAvatar.id}</div>
                <div className="text-xs text-muted-foreground">Your selected avatar</div>
              </div>
            </div>

            <button
              onClick={() => setStep("name")}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-95"
            >
              Continue <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {step === "name" && (
          <>
            <div className="flex items-center gap-4">
              <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br ${currentAvatar.bg} text-3xl shadow-elegant`}>
                {currentAvatar.emoji}
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Choose your name</h1>
                <p className="text-sm text-muted-foreground">How should we greet you?</p>
              </div>
            </div>

            <div className="mt-6">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Display name</span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") finish(); }}
                  placeholder="e.g. Bishal"
                  maxLength={32}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none ring-ring/30 transition focus:border-primary focus:ring-2"
                  autoFocus
                />
                <span className="mt-1 block text-xs text-muted-foreground/60">{username.length}/32 characters</span>
              </label>
            </div>

            <div className="mt-4 rounded-2xl border bg-secondary/30 p-4">
              <p className="text-xs font-medium text-muted-foreground">Preview</p>
              <div className="mt-2 flex items-center gap-3">
                <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${currentAvatar.bg} text-xl`}>
                  {currentAvatar.emoji}
                </div>
                <span className="font-semibold">{username.trim() || "Your name"}</span>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setStep("avatar")}
                className="rounded-xl border px-4 py-3 text-sm font-medium hover:bg-accent"
              >
                Back
              </button>
              <button
                onClick={finish}
                disabled={busy || !username.trim()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-95 disabled:opacity-50"
              >
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : "Start tracking →"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
