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

type AvatarDef =
  | { id: string; label: string; kind: "gradient"; icon: any; bg: string }
  | { id: string; label: string; kind: "person"; imageUrl: string };

export const AVATARS: AvatarDef[] = [
  { id: "cosmos",   label: "Cosmos",   kind: "gradient", icon: Sparkles,  bg: "from-violet-500 via-purple-600 to-indigo-700" },
  { id: "flame",    label: "Flame",    kind: "gradient", icon: Flame,     bg: "from-orange-400 via-red-500 to-rose-600" },
  { id: "storm",    label: "Storm",    kind: "gradient", icon: Zap,       bg: "from-yellow-400 via-amber-500 to-orange-500" },
  { id: "ocean",    label: "Ocean",    kind: "gradient", icon: Waves,     bg: "from-cyan-400 via-blue-500 to-blue-700" },
  { id: "forest",   label: "Forest",   kind: "gradient", icon: Leaf,      bg: "from-emerald-400 via-green-500 to-teal-600" },
  { id: "lunar",    label: "Lunar",    kind: "gradient", icon: Moon,      bg: "from-indigo-500 via-violet-600 to-purple-700" },
  { id: "solar",    label: "Solar",    kind: "gradient", icon: Sun,       bg: "from-amber-300 via-yellow-400 to-orange-500" },
  { id: "summit",   label: "Summit",   kind: "gradient", icon: Mountain,  bg: "from-stone-400 via-slate-500 to-gray-700" },
  { id: "crystal",  label: "Crystal",  kind: "gradient", icon: Gem,       bg: "from-sky-400 via-cyan-500 to-blue-600" },
  { id: "royale",   label: "Royale",   kind: "gradient", icon: Crown,     bg: "from-yellow-400 via-amber-500 to-yellow-600" },
  { id: "arctic",   label: "Arctic",   kind: "gradient", icon: Snowflake, bg: "from-sky-300 via-blue-400 to-indigo-500" },
  { id: "passion",  label: "Passion",  kind: "gradient", icon: Heart,     bg: "from-rose-400 via-pink-500 to-fuchsia-600" },
  { id: "stellar",  label: "Stellar",  kind: "gradient", icon: Star,      bg: "from-yellow-300 via-amber-400 to-orange-400" },
  { id: "guardian", label: "Guardian", kind: "gradient", icon: Shield,    bg: "from-blue-500 via-blue-600 to-indigo-700" },
  { id: "prism",    label: "Prism",    kind: "gradient", icon: Aperture,  bg: "from-teal-400 via-cyan-500 to-blue-500" },
  { id: "nexus",    label: "Nexus",    kind: "gradient", icon: Hexagon,   bg: "from-purple-400 via-violet-500 to-indigo-600" },
  { id: "p-bizman",     label: "Executive",   kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=BusinessManSuit&backgroundColor=e8edf4&clothesColor=3c4a6e" },
  { id: "p-casual",     label: "Casual",      kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=CasualDarkSweater&backgroundColor=e8edf4&clothesColor=2d3748" },
  { id: "p-woman-pro",  label: "Pro Woman",   kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=ProfessionalWomanBlue&backgroundColor=e8f0f4" },
  { id: "p-artist",     label: "Artist",      kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=ArtistHatMustache&backgroundColor=f0ece8" },
  { id: "p-bizwomen",   label: "Manager",     kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=BusinessWomanDark&backgroundColor=edf0f4" },
  { id: "p-reader",     label: "Bookworm",    kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=ReaderBookStudent&backgroundColor=e8f4ec" },
  { id: "p-prof-m",     label: "Professor",   kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=ProfessorGlassesAcademic&backgroundColor=e8edf4" },
  { id: "p-tech-w",     label: "Tech Lead",   kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=TechLeadWomanPony&backgroundColor=ece8f4" },
  { id: "p-gamer",      label: "Gamer",       kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=GamerHeadphonesLaptop&backgroundColor=e8f0f4" },
  { id: "p-shortw",     label: "Creative",    kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=CreativeShortHairTeal&backgroundColor=e8f4f0" },
  { id: "p-exec-m",     label: "Director",    kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=DirectorSuitGreenTie&backgroundColor=e8edf4" },
  { id: "p-athlete-w",  label: "Athlete",     kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=AthleteWomanCrossed&backgroundColor=f4ece8" },
  { id: "p-doctor",     label: "Doctor",      kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=DoctorLabCoatGlasses&backgroundColor=e8f4f4" },
  { id: "p-office",     label: "Officer",     kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=OfficeManBlueShirt&backgroundColor=e8f0f4" },
  { id: "p-brown",      label: "Casual Guy",  kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=CasualManBrownVneck&backgroundColor=f0ece8" },
  { id: "p-bunw",       label: "Designer",    kind: "person", imageUrl: "https://api.dicebear.com/9.x/avataaars/svg?seed=DesignerBunHairPen&backgroundColor=f4e8f0" },
];

export type AvatarId = string;

const ICON_SIZES = { xs: "h-3.5 w-3.5", sm: "h-4 w-4", md: "h-5 w-5", lg: "h-8 w-8" };
const CONTAINER_SIZES = {
  xs: "h-7 w-7 rounded-xl",
  sm: "h-9 w-9 rounded-xl",
  md: "h-11 w-11 rounded-2xl",
  lg: "h-16 w-16 rounded-3xl",
};

export function AvatarDisplay({ avatar, size = "md" }: { avatar: string | null; size?: "xs" | "sm" | "md" | "lg" }) {
  const found = AVATARS.find(a => a.id === avatar) ?? AVATARS[0];

  if (found.kind === "person") {
    return (
      <div className={`shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800 ${CONTAINER_SIZES[size]} shadow-md`}>
        <img
          src={found.imageUrl}
          alt={found.label}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  const Icon = found.icon;
  return (
    <div className={`grid shrink-0 place-items-center bg-gradient-to-br ${found.bg} ${CONTAINER_SIZES[size]} shadow-md`}>
      <Icon className={`${ICON_SIZES[size]} text-white drop-shadow`} strokeWidth={1.75} />
    </div>
  );
}

function AvatarButton({
  a, isSelected, onClick, size = "md",
}: {
  a: AvatarDef;
  isSelected: boolean;
  onClick: () => void;
  size?: "sm" | "md";
}) {
  const baseClass = `group relative flex aspect-square items-center justify-center transition-all hover:scale-105 hover:shadow-lg ${
    isSelected ? "ring-4 ring-primary ring-offset-2 scale-105 shadow-lg" : "shadow-sm"
  }`;

  if (a.kind === "person") {
    return (
      <button type="button" onClick={onClick} title={a.label}
        className={`${baseClass} overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800`}>
        <img src={a.imageUrl} alt={a.label} className="h-full w-full object-cover" loading="lazy" />
        {isSelected && (
          <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
            <CheckCircle2 className="h-3.5 w-3.5" />
          </span>
        )}
      </button>
    );
  }

  const Icon = a.icon;
  return (
    <button type="button" onClick={onClick} title={a.label}
      className={`${baseClass} flex-col gap-1 rounded-2xl bg-gradient-to-br ${a.bg}`}>
      <Icon className={`${size === "sm" ? "h-5 w-5" : "h-7 w-7"} text-white drop-shadow`} strokeWidth={1.5} />
      {size !== "sm" && <span className="text-[10px] font-semibold text-white/90 drop-shadow">{a.label}</span>}
      {isSelected && (
        <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
          <CheckCircle2 className="h-3.5 w-3.5" />
        </span>
      )}
    </button>
  );
}

const GRADIENT_AVATARS = AVATARS.filter(a => a.kind === "gradient");
const PERSON_AVATARS = AVATARS.filter(a => a.kind === "person");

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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background bg-gradient-hero px-5 py-10">
      <div className="mb-8 flex items-center gap-2">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-primary text-primary-foreground shadow-elegant">
          <Activity className="h-4 w-4" />
        </div>
        <span className="font-semibold tracking-tight">Life Analytics</span>
      </div>

      <div className="w-full max-w-lg rounded-3xl border bg-card p-6 shadow-elegant sm:p-8">
        {/* Step indicators */}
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

            {/* Gradient avatars */}
            <p className="mt-5 mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Gradient</p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {GRADIENT_AVATARS.map(a => (
                <AvatarButton key={a.id} a={a} isSelected={selectedAvatar === a.id} onClick={() => setSelectedAvatar(a.id)} />
              ))}
            </div>

            {/* Person avatars */}
            <p className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Characters</p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {PERSON_AVATARS.map(a => (
                <AvatarButton key={a.id} a={a} isSelected={selectedAvatar === a.id} onClick={() => setSelectedAvatar(a.id)} />
              ))}
            </div>

            <div className="mt-5 flex items-center gap-4 rounded-2xl bg-secondary/50 px-4 py-3">
              <AvatarDisplay avatar={selectedAvatar} size="lg" />
              <div>
                <div className="text-base font-bold">{AVATARS.find(a => a.id === selectedAvatar)?.label ?? "Avatar"}</div>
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
