import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Activity, CheckCircle2, ChevronRight, Loader2,
  Sparkles, Flame, Zap, Waves, Leaf, Moon, Sun,
  Mountain, Gem, Crown, Snowflake, Heart, Star,
  Shield, Aperture, Hexagon,
} from "lucide-react";

export const Route = createFileRoute("/onboarding")({ component: OnboardingPage });

export const AVATARS = [
  { id: "cosmos",   label: "Cosmos",   icon: Sparkles,  bg: "from-violet-500 via-purple-600 to-indigo-700" },
  { id: "flame",    label: "Flame",    icon: Flame,     bg: "from-orange-400 via-red-500 to-rose-600" },
  { id: "storm",    label: "Storm",    icon: Zap,       bg: "from-yellow-400 via-amber-500 to-orange-500" },
  { id: "ocean",    label: "Ocean",    icon: Waves,     bg: "from-cyan-400 via-blue-500 to-blue-700" },
  { id: "forest",   label: "Forest",   icon: Leaf,      bg: "from-emerald-400 via-green-500 to-teal-600" },
  { id: "lunar",    label: "Lunar",    icon: Moon,      bg: "from-indigo-500 via-violet-600 to-purple-700" },
  { id: "solar",    label: "Solar",    icon: Sun,       bg: "from-amber-300 via-yellow-400 to-orange-500" },
  { id: "summit",   label: "Summit",   icon: Mountain,  bg: "from-stone-400 via-slate-500 to-gray-700" },
  { id: "crystal",  label: "Crystal",  icon: Gem,       bg: "from-sky-400 via-cyan-500 to-blue-600" },
  { id: "royale",   label: "Royale",   icon: Crown,     bg: "from-yellow-400 via-amber-500 to-yellow-600" },
  { id: "arctic",   label: "Arctic",   icon: Snowflake, bg: "from-sky-300 via-blue-400 to-indigo-500" },
  { id: "passion",  label: "Passion",  icon: Heart,     bg: "from-rose-400 via-pink-500 to-fuchsia-600" },
  { id: "stellar",  label: "Stellar",  icon: Star,      bg: "from-yellow-300 via-amber-400 to-orange-400" },
  { id: "guardian", label: "Guardian", icon: Shield,    bg: "from-blue-500 via-blue-600 to-indigo-700" },
  { id: "prism",    label: "Prism",    icon: Aperture,  bg: "from-teal-400 via-cyan-500 to-blue-500" },
  { id: "nexus",    label: "Nexus",    icon: Hexagon,   bg: "from-purple-400 via-violet-500 to-indigo-600" },
] as const;

export type AvatarId = typeof AVATARS[number]["id"];

const ICON_SIZES = {
  xs: "h-3.5 w-3.5",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-8 w-8",
};

const CONTAINER_SIZES = {
  xs: "h-7 w-7 rounded-xl",
  sm: "h-9 w-9 rounded-xl",
  md: "h-11 w-11 rounded-2xl",
  lg: "h-16 w-16 rounded-3xl",
};

export function AvatarDisplay({ avatar, size = "md" }: { avatar: string | null; size?: "xs" | "sm" | "md" | "lg" }) {
  const found = AVATARS.find((a) => a.id === avatar) ?? AVATARS[0];
  const Icon = found.icon;
  return (
    <div className={`grid shrink-0 place-items-center bg-gradient-to-br ${found.bg} ${CONTAINER_SIZES[size]} shadow-md`}>
      <Icon className={`${ICON_SIZES[size]} text-white drop-shadow`} strokeWidth={1.75} />
    </div>
  );
}

function OnboardingPage() {
  const nav = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [step, setStep] = useState<"avatar" | "name">("avatar");
  const [selectedAvatar, setSelectedAvatar] = useState<string>("cosmos");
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
    toast.success("Welcome to Life Analytics!");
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

      <div className="w-full max-w-lg rounded-3xl border bg-card p-6 shadow-elegant sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${step === "avatar" ? "bg-gradient-primary text-primary-foreground" : "bg-success text-white"}`}>
            {step === "name" ? <CheckCircle2 className="h-4 w-4" /> : "1"}
          </div>
          <div className={`h-0.5 flex-1 transition-all ${step === "name" ? "bg-primary" : "bg-border"}`} />
          <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all ${step === "name" ? "bg-gradient-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>2</div>
        </div>

        {step === "avatar" && (
          <>
            <h1 className="text-2xl font-bold tracking-tight">Pick your avatar</h1>
            <p className="mt-1 text-sm text-muted-foreground">This represents you across the app</p>

            <div className="mt-5 grid grid-cols-4 gap-2.5">
              {AVATARS.map((a) => {
                const Icon = a.icon;
                const isSelected = selectedAvatar === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelectedAvatar(a.id)}
                    className={`group relative flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-br ${a.bg} transition-all hover:scale-105 hover:shadow-lg ${isSelected ? "ring-4 ring-primary ring-offset-2 scale-105 shadow-lg" : "shadow-sm"}`}
                  >
                    <Icon className="h-7 w-7 text-white drop-shadow" strokeWidth={1.5} />
                    <span className="text-[10px] font-semibold text-white/90 drop-shadow">{a.label}</span>
                    {isSelected && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-center gap-4 rounded-2xl bg-secondary/50 px-4 py-3">
              <AvatarDisplay avatar={selectedAvatar} size="lg" />
              <div>
                <div className="text-base font-bold">{currentAvatar.label}</div>
                <div className="text-xs text-muted-foreground">Your selected avatar</div>
              </div>
            </div>

            <button onClick={() => setStep("name")}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-95">
              Continue <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {step === "name" && (
          <>
            <div className="flex items-center gap-4">
              <AvatarDisplay avatar={selectedAvatar} size="lg" />
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Choose your name</h1>
                <p className="text-sm text-muted-foreground">How should we greet you?</p>
              </div>
            </div>

            <div className="mt-6">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Display name</span>
                <input value={username} onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") finish(); }}
                  placeholder="e.g. Bishal" maxLength={32} autoFocus
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none ring-ring/30 transition focus:border-primary focus:ring-2" />
                <span className="mt-1 block text-xs text-muted-foreground/60">{username.length}/32 characters</span>
              </label>
            </div>

            <div className="mt-4 rounded-2xl border bg-secondary/30 p-4">
              <p className="text-xs font-medium text-muted-foreground">Preview</p>
              <div className="mt-2 flex items-center gap-3">
                <AvatarDisplay avatar={selectedAvatar} size="sm" />
                <span className="font-semibold">{username.trim() || "Your name"}</span>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button onClick={() => setStep("avatar")} className="rounded-xl border px-4 py-3 text-sm font-medium hover:bg-accent">Back</button>
              <button onClick={finish} disabled={busy || !username.trim()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-95 disabled:opacity-50">
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : "Start tracking →"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
