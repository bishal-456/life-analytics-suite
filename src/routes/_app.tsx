import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { NotificationBell } from "@/components/notification-bell";
import { AvatarDisplay, AVATARS } from "@/routes/onboarding";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  LayoutDashboard, ListChecks, Smile, Wallet, Sparkles,
  CalendarDays, NotebookPen, FileBarChart, Sun, Moon, LogOut,
  Activity, Menu, X, LifeBuoy, Pencil, Loader2, CheckCircle2, User, Settings,
} from "lucide-react";

export const Route = createFileRoute("/_app")({ component: AppLayout });

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/assistant", label: "Helper / Assistant", icon: LifeBuoy },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/mood", label: "Mood", icon: Smile },
  { to: "/expenses", label: "Expenses", icon: Wallet },
  { to: "/insights", label: "Insights", icon: Sparkles },
  { to: "/planner", label: "Planner", icon: CalendarDays },
  { to: "/notes", label: "Notes", icon: NotebookPen },
  { to: "/reports", label: "Reports", icon: FileBarChart },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function ProfileModal({ onClose, currentAvatar, currentName, userId, onSaved }: {
  onClose: () => void;
  currentAvatar: string | null;
  currentName: string;
  userId: string;
  onSaved: () => void;
}) {
  const [selectedAvatar, setSelectedAvatar] = useState(currentAvatar ?? "cosmos");
  const [name, setName] = useState(currentName);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length < 2) return toast.error("Name must be at least 2 characters");
    setBusy(true);
    const [metaRes, profileRes] = await Promise.all([
      supabase.auth.updateUser({ data: { display_name: trimmed, avatar: selectedAvatar } }),
      supabase.from("profiles").update({ display_name: trimmed }).eq("id", userId),
    ]);
    if (metaRes.error) { toast.error(metaRes.error.message); setBusy(false); return; }
    if (profileRes.error) { toast.error(profileRes.error.message); setBusy(false); return; }
    toast.success("Profile updated!");
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-3xl border bg-card shadow-glow overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between border-b bg-gradient-to-r from-primary/5 to-transparent px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-lg bg-primary/10 text-primary">
              <User className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold">Edit Profile</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>

        <div className="p-5 space-y-4">
          {/* Avatar grid */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gradient</p>
            <div className="grid grid-cols-8 gap-1.5">
              {AVATARS.filter(a => a.kind === "gradient").map((a) => {
                const isSelected = selectedAvatar === a.id;
                const Icon = (a as any).icon;
                return (
                  <button key={a.id} type="button" onClick={() => setSelectedAvatar(a.id)}
                    title={a.label}
                    className={`relative flex aspect-square items-center justify-center rounded-xl bg-gradient-to-br ${(a as any).bg} transition-all hover:scale-105 hover:shadow-md ${isSelected ? "ring-2 ring-primary ring-offset-2 scale-105 shadow-md" : ""}`}>
                    <Icon className="h-4 w-4 text-white drop-shadow" strokeWidth={1.75} />
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Characters</p>
            <div className="grid grid-cols-8 gap-1.5">
              {AVATARS.filter(a => a.kind === "person").map((a) => {
                const isSelected = selectedAvatar === a.id;
                return (
                  <button key={a.id} type="button" onClick={() => setSelectedAvatar(a.id)}
                    title={a.label}
                    className={`relative flex aspect-square overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 transition-all hover:scale-105 hover:shadow-md ${isSelected ? "ring-2 ring-primary ring-offset-2 scale-105 shadow-md" : ""}`}>
                    <img src={(a as any).imageUrl} alt={a.label} className="h-full w-full object-cover" loading="lazy" />
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preview + name */}
          <div className="flex items-center gap-4 rounded-2xl bg-secondary/40 p-4">
            <AvatarDisplay avatar={selectedAvatar} size="lg" />
            <div className="flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Display Name</p>
              <input value={name} onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") save(); }}
                placeholder="Your name" maxLength={32}
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm font-semibold outline-none focus:border-primary" />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent">Cancel</button>
            <button onClick={save} disabled={busy || !name.trim()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-50">
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : "Save changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppLayout() {
  const nav = useNavigate();
  const { user, profile, loading, signOut, refreshProfile } = useAuth();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });

  // Keep-alive ping: prevents Supabase free-tier project from pausing.
  // Runs once per session; a lightweight query counts as activity.
  useEffect(() => {
    const key = "supabase_keepalive";
    const last = localStorage.getItem(key);
    const now = Date.now();
    if (!last || now - Number(last) > 24 * 60 * 60 * 1000) {
      supabase.from("profiles").select("id").limit(1).then(() => {
        localStorage.setItem(key, String(now));
      });
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) { nav({ to: "/login" }); return; }
    if (profile && !profile.onboarded) { nav({ to: "/onboarding" }); return; }
  }, [user, profile, loading, nav]);

  useEffect(() => { setOpen(false); }, [path]);

  if (loading || !user) return <div className="min-h-screen bg-background" />;

  const displayName = profile?.display_name ?? user.user_metadata?.display_name ?? user.email?.split("@")[0] ?? "You";
  const avatar = profile?.avatar ?? null;

  const UserChip = () => (
    <button
      onClick={() => setShowProfile(true)}
      className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-accent text-left"
    >
      <div className="relative">
        <AvatarDisplay avatar={avatar} size="sm" />
        <span className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full border-2 border-card bg-primary text-primary-foreground opacity-0 transition group-hover:opacity-100">
          <Pencil className="h-2 w-2" />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{displayName}</div>
        <div className="truncate text-[10px] text-muted-foreground">{user.email}</div>
      </div>
    </button>
  );

  const NavList = () => (
    <nav className="space-y-1">
      {NAV.map(({ to, label, icon: Icon }) => {
        const active = path === to;
        return (
          <Link key={to} to={to}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active ? "bg-gradient-primary text-primary-foreground shadow-elegant" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
            <Icon className="h-4 w-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar (desktop) */}
      <aside className="hidden w-64 shrink-0 border-r bg-card/40 p-4 lg:flex lg:flex-col">
        <Link to="/dashboard" className="mb-6 flex items-center gap-2 px-1">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-primary text-primary-foreground shadow-elegant"><Activity className="h-4 w-4" /></div>
          <div className="flex flex-col leading-tight">
            <span className="font-semibold">Life Analytics</span>
            <span className="text-[10px] font-medium tracking-wide text-muted-foreground">Built by Bishal</span>
          </div>
        </Link>

        <NavList />

        <div className="mt-auto space-y-1 border-t pt-4">
          <UserChip />
          <button onClick={toggle} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
          <button onClick={() => signOut().then(() => nav({ to: "/" }))} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-foreground/30 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-72 flex-col border-r bg-card p-4 shadow-glow">
            <div className="mb-6 flex items-center justify-between">
              <Link to="/dashboard" className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-primary text-primary-foreground"><Activity className="h-4 w-4" /></div>
                <div className="flex flex-col leading-tight">
                  <span className="font-semibold">Life Analytics</span>
                  <span className="text-[10px] font-medium tracking-wide text-muted-foreground">Built by Bishal</span>
                </div>
              </Link>
              <button onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-accent"><X className="h-4 w-4" /></button>
            </div>
            <NavList />
            <div className="mt-auto space-y-1 border-t pt-4">
              <UserChip />
              <button onClick={toggle} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {theme === "dark" ? "Light mode" : "Dark mode"}
              </button>
              <button onClick={() => signOut().then(() => nav({ to: "/" }))} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (mobile) */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/80 px-4 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-accent"><Menu className="h-5 w-5" /></button>
          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-primary text-primary-foreground"><Activity className="h-3.5 w-3.5" /></div>
            <span className="text-sm font-semibold">Life Analytics</span>
          </Link>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <button onClick={toggle} className="rounded-lg p-2 hover:bg-accent">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Top bar (desktop) */}
        <header className="sticky top-0 z-30 hidden items-center justify-end gap-3 border-b bg-background/60 px-6 py-3 backdrop-blur lg:flex">
          <NotificationBell />
          <button onClick={() => setShowProfile(true)} className="group flex items-center gap-2 rounded-xl px-2 py-1.5 transition hover:bg-accent">
            <AvatarDisplay avatar={avatar} size="sm" />
            <span className="text-sm font-semibold">{displayName}</span>
            <Pencil className="h-3 w-3 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>

      {showProfile && user && (
        <ProfileModal
          currentAvatar={avatar}
          currentName={displayName}
          userId={user.id}
          onClose={() => setShowProfile(false)}
          onSaved={refreshProfile}
        />
      )}
    </div>
  );
}
