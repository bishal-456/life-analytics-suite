import { useEffect, useRef, useState } from "react";
import { Bell, Check, X, AlertTriangle, BellRing } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow, format } from "date-fns";

type Notification = {
  id: string; title: string; body: string | null;
  kind: string; link: string | null; read: boolean; created_at: string;
};

function playSound(type: "ding" | "warning" = "ding") {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.35, ctx.currentTime);
    master.connect(ctx.destination);

    if (type === "warning") {
      [0, 0.22, 0.44].forEach(offset => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g); g.connect(master);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(520, ctx.currentTime + offset);
        g.gain.setValueAtTime(0.5, ctx.currentTime + offset);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.18);
      });
    } else {
      [[880, 0], [1100, 0.18]].forEach(([freq, offset]) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g); g.connect(master);
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + offset);
        g.gain.setValueAtTime(0.4, ctx.currentTime + offset);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.45);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.45);
      });
    }
    setTimeout(() => ctx.close(), 2000);
  } catch {}
}

function requestNotifPermission() {
  if (typeof Notification !== "undefined" && Notification.permission === "default") {
    Notification.requestPermission();
  }
}

function fireBrowserNotif(title: string, body?: string, urgent = false) {
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    new Notification(title, { body, icon: "/favicon.ico", tag: urgent ? "urgent" : "info" });
  }
  playSound(urgent ? "warning" : "ding");
}

export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [incompleteTasks, setIncompleteTasks] = useState(0);
  const [ringing, setRinging] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const prevUnread = useRef(0);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from("notifications").select("*")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(40);
    setItems((data ?? []) as Notification[]);
  };

  const checkIncompleteTasks = async () => {
    if (!user) return;
    const today = format(new Date(), "yyyy-MM-dd");
    const { data } = await supabase.from("tasks").select("id").eq("user_id", user.id).eq("task_date", today).eq("completed", false);
    const count = data?.length ?? 0;
    setIncompleteTasks(count);

    if (count > 0) {
      const key = `incomplete_notif_${user.id}_${today}`;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
        await supabase.from("notifications").insert({
          user_id: user.id,
          title: "Tasks or Plan is Incomplete",
          body: `${count} incomplete task${count > 1 ? "s" : ""} remaining today.`,
          kind: "alert",
        });
        fireBrowserNotif("Your Tasks or Plan is Incomplete", `You have ${count} task${count > 1 ? "s" : ""} left for today.`, true);
        setRinging(true);
        setTimeout(() => setRinging(false), 3000);
      }
    }
  };

  const sendDailyReminder = async () => {
    if (!user) return;
    const today = format(new Date(), "yyyy-MM-dd");
    const key = `daily_reminder_${user.id}_${today}`;
    if (localStorage.getItem(key)) return;

    const { data } = await supabase.from("tasks").select("id, title").eq("user_id", user.id).eq("task_date", today);
    if (data && data.length > 0) {
      localStorage.setItem(key, "1");
      const titles = (data as { id: string; title: string }[]).slice(0, 3).map(t => `• ${t.title}`).join("\n");
      await supabase.from("notifications").insert({
        user_id: user.id,
        title: `You have ${data.length} task${data.length > 1 ? "s" : ""} scheduled today`,
        body: titles,
        kind: "info",
      });
      fireBrowserNotif(
        `Life Analytics — ${data.length} task${data.length > 1 ? "s" : ""} today`,
        (data as { id: string; title: string }[]).slice(0, 2).map(t => t.title).join(", ")
      );
    }
  };

  useEffect(() => {
    if (!user) return;
    requestNotifPermission();
    load();
    sendDailyReminder();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    checkIncompleteTasks();
    const interval = setInterval(checkIncompleteTasks, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("notif:" + user.id + ":" + Math.random().toString(36).slice(2));
    ch.on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, () => load()).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    const unread = items.filter(i => !i.read).length;
    if (unread > prevUnread.current && prevUnread.current >= 0 && items.length > 0) {
      const hasAlert = items.filter(i => !i.read).some(i => i.kind === "alert");
      playSound(hasAlert ? "warning" : "ding");
      if (hasAlert) { setRinging(true); setTimeout(() => setRinging(false), 3000); }
    }
    prevUnread.current = unread;
  }, [items]);

  const unread = items.filter(i => !i.read).length;

  const markAll = async () => {
    if (!user) return;
    setItems(items.map(i => ({ ...i, read: true })));
    await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
  };

  const remove = async (id: string) => {
    setItems(items.filter(i => i.id !== id));
    await supabase.from("notifications").delete().eq("id", id);
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="relative rounded-lg p-2 hover:bg-accent"
        aria-label="Notifications"
      >
        {ringing
          ? <BellRing className="h-5 w-5 text-destructive animate-pulse" />
          : <Bell className={`h-5 w-5 ${unread > 0 ? "text-primary" : ""}`} />
        }
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
        {incompleteTasks > 0 && unread === 0 && (
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-warning animate-pulse" />
        )}
      </button>

      {open && (
        <div className="fixed inset-x-2 top-[3.5rem] z-50 rounded-2xl border bg-popover shadow-glow sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[22rem]">
          {/* Incomplete tasks banner */}
          {incompleteTasks > 0 && (
            <div className="flex items-start gap-2.5 rounded-t-2xl border-b border-destructive/20 bg-destructive/8 px-4 py-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <div>
                <p className="text-sm font-bold text-destructive">Your Tasks or Plan is Incomplete</p>
                <p className="text-xs text-destructive/80 mt-0.5">{incompleteTasks} task{incompleteTasks > 1 ? "s" : ""} still pending for today</p>
              </div>
            </div>
          )}

          {/* Header */}
          <div className={`flex items-center justify-between border-b px-4 py-2.5 ${incompleteTasks > 0 ? "" : "rounded-t-2xl"}`}>
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <button onClick={markAll} className="flex items-center gap-1 text-xs text-primary hover:underline">
                <Check className="h-3 w-3" /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[60vh] overflow-y-auto sm:max-h-96">
            {items.length === 0 && (
              <div className="px-4 py-8 text-center text-xs text-muted-foreground">You're all caught up 🎉</div>
            )}
            {items.map(n => {
              const isAlert = n.kind === "alert";
              const isWarn = n.kind === "warning";
              return (
                <div key={n.id}
                  className={`group flex items-start gap-2 border-b px-4 py-3 last:border-0 ${
                    isAlert ? "bg-destructive/5" : !n.read ? "bg-accent/40" : ""
                  }`}
                >
                  <div className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    isAlert ? "bg-destructive" : isWarn ? "bg-warning" : n.kind === "success" ? "bg-success" : "bg-primary"
                  }`} />
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm leading-snug ${isAlert ? "font-bold text-destructive" : "font-medium"}`}>
                      {isAlert ? "Your Tasks or Plan is Incomplete" : n.title}
                    </div>
                    {n.body && (
                      <div className={`mt-0.5 text-xs ${isAlert ? "text-destructive/80 font-medium" : "text-muted-foreground"}`}>
                        {n.body}
                      </div>
                    )}
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                    </div>
                  </div>
                  <button onClick={() => remove(n.id)} className="opacity-0 transition group-hover:opacity-100">
                    <X className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export async function pushNotification(userId: string, title: string, body?: string, kind: "info" | "success" | "warning" | "alert" = "info") {
  await supabase.from("notifications").insert({ user_id: userId, title, body, kind });
}
