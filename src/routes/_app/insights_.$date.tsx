import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  ArrowLeft, ListChecks, Wallet, NotebookPen, CalendarDays, Smile,
  Clock, Smartphone, Check, Pencil, X, ChevronLeft, ChevronRight,
  TrendingUp, TrendingDown, ArrowUpRight, ArrowDownLeft, Loader2,
  BookOpen,
} from "lucide-react";
import { format, parseISO, addDays, subDays, isValid } from "date-fns";
import { useCurrency } from "@/lib/currency";

export const Route = createFileRoute("/_app/insights_/$date")({ component: DayDetailPage });

const MOODS = [
  { v: "happy", e: "😊", label: "Happy", color: "text-yellow-500 bg-yellow-50 dark:bg-yellow-950/30" },
  { v: "neutral", e: "😐", label: "Neutral", color: "text-slate-500 bg-slate-50 dark:bg-slate-950/30" },
  { v: "tired", e: "😴", label: "Tired", color: "text-purple-500 bg-purple-50 dark:bg-purple-950/30" },
  { v: "stressed", e: "😣", label: "Stressed", color: "text-red-500 bg-red-50 dark:bg-red-950/30" },
  { v: "sad", e: "😢", label: "Sad", color: "text-blue-500 bg-blue-50 dark:bg-blue-950/30" },
];
const moodInfo = (m?: string | null) => MOODS.find(x => x.v === m) ?? { e: "·", label: m ?? "Unknown", color: "text-muted-foreground bg-accent" };

const EXPENSE_CAT_ICONS: Record<string, string> = {
  food: "🍔", transport: "🚗", shopping: "🛍️", health: "💊",
  entertainment: "🎬", utilities: "💡", education: "📚", travel: "✈️",
  rent: "🏠", other: "📦",
};

function DayDetailPage() {
  const { date: dateParam } = Route.useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { format: money } = useCurrency();
  const [loading, setLoading] = useState(true);

  const date = useMemo(() => {
    const d = parseISO(dateParam);
    return isValid(d) ? d : new Date();
  }, [dateParam]);
  const dateKey = format(date, "yyyy-MM-dd");

  const [log, setLog] = useState<any | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [income, setIncome] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [editing, setEditing] = useState(false);

  const refresh = async () => {
    if (!user) return;
    setLoading(true);
    const [l, t, e, inc, ev, n] = await Promise.all([
      supabase.from("daily_logs").select("*").eq("user_id", user.id).eq("log_date", dateKey).maybeSingle(),
      supabase.from("tasks").select("*").eq("user_id", user.id).eq("task_date", dateKey).order("created_at"),
      supabase.from("expenses").select("*").eq("user_id", user.id).eq("expense_date", dateKey).order("created_at"),
      supabase.from("income").select("*").eq("user_id", user.id).eq("income_date", dateKey).order("created_at"),
      supabase.from("planner_events").select("*").eq("user_id", user.id).eq("event_date", dateKey).order("event_time", { ascending: true }),
      supabase.from("notes").select("*").eq("user_id", user.id).gte("created_at", `${dateKey}T00:00:00`).lte("created_at", `${dateKey}T23:59:59`),
    ]);
    setLog(l.data ?? null);
    setTasks(t.data ?? []);
    setExpenses(e.data ?? []);
    setIncome(inc.data ?? []);
    setEvents(ev.data ?? []);
    setNotes(n.data ?? []);
    setLoading(false);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [user, dateKey]);

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalIncome = income.reduce((s, i) => s + Number(i.amount), 0);
  const netBalance = totalIncome - totalExpenses;
  const completedTasks = tasks.filter(t => t.completed).length;
  const isEmpty = !log && tasks.length + expenses.length + income.length + events.length + notes.length === 0;

  const goTo = (d: Date) => navigate({ to: "/insights/$date", params: { date: format(d, "yyyy-MM-dd") } });

  const moveDay = async (newDate: Date) => {
    if (!user) return;
    const newKey = format(newDate, "yyyy-MM-dd");
    if (newKey === dateKey) { setEditing(false); return; }
    await Promise.all([
      supabase.from("tasks").update({ task_date: newKey }).eq("user_id", user.id).eq("task_date", dateKey),
      supabase.from("expenses").update({ expense_date: newKey }).eq("user_id", user.id).eq("expense_date", dateKey),
      supabase.from("income").update({ income_date: newKey }).eq("user_id", user.id).eq("income_date", dateKey),
      supabase.from("planner_events").update({ event_date: newKey }).eq("user_id", user.id).eq("event_date", dateKey),
      supabase.from("daily_logs").update({ log_date: newKey }).eq("user_id", user.id).eq("log_date", dateKey),
    ]);
    setEditing(false);
    goTo(newDate);
  };

  const mood = moodInfo(log?.mood);

  return (
    <div className="space-y-4">
      {/* Nav bar */}
      <div className="flex items-center justify-between gap-2">
        <Link to="/insights" className="inline-flex items-center gap-1.5 rounded-xl border bg-card px-3 py-2 text-sm font-medium hover:bg-accent transition">
          <ArrowLeft className="h-4 w-4" /> Calendar
        </Link>
        <div className="flex items-center gap-1">
          <button onClick={() => goTo(subDays(date, 1))} className="rounded-xl border bg-card p-2 hover:bg-accent transition" aria-label="Previous day">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button onClick={() => goTo(addDays(date, 1))} className="rounded-xl border bg-card p-2 hover:bg-accent transition" aria-label="Next day">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hero card */}
      <div className="rounded-3xl border bg-gradient-primary p-5 text-primary-foreground shadow-elegant sm:p-6">
        <div className="text-xs font-medium uppercase tracking-widest opacity-80">{format(date, "EEEE")}</div>
        <div className="mt-1 flex items-end justify-between gap-4">
          <div>
            <div className="text-4xl font-bold leading-none sm:text-5xl">{format(date, "d")}</div>
            <div className="mt-1 text-sm opacity-90 sm:text-base">{format(date, "MMMM yyyy")}</div>
          </div>
          <button onClick={() => setEditing(true)}
            className="rounded-xl bg-white/15 p-2 backdrop-blur hover:bg-white/25 transition" title="Move all entries to another date">
            <Pencil className="h-4 w-4" />
          </button>
        </div>

        {/* Mini stats */}
        <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6">
          <Mini icon={ListChecks} value={`${completedTasks}/${tasks.length}`} label="Tasks" />
          <Mini icon={CalendarDays} value={String(events.length)} label="Events" />
          <Mini icon={NotebookPen} value={String(notes.length)} label="Notes" />
          <Mini icon={ArrowDownLeft} value={money(totalIncome)} label="Income" accent="green" />
          <Mini icon={ArrowUpRight} value={money(totalExpenses)} label="Spent" accent="red" />
          <Mini
            icon={netBalance >= 0 ? TrendingUp : TrendingDown}
            value={`${netBalance >= 0 ? "+" : ""}${money(netBalance)}`}
            label="Net"
            accent={netBalance >= 0 ? "green" : "red"}
          />
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border bg-card py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading activity…
        </div>
      )}

      {/* Empty state */}
      {!loading && isEmpty && (
        <div className="rounded-2xl border border-dashed bg-card/40 py-12 text-center">
          <BookOpen className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
          <p className="text-sm font-medium text-muted-foreground">Nothing was logged on this day</p>
          <p className="mt-1 text-xs text-muted-foreground/60">Go to Tasks, Expenses, or Planner to add entries</p>
        </div>
      )}

      {/* Daily Log */}
      {!loading && log && (
        <Section title="Daily Log" icon={Smile} color="sky">
          <div className="grid grid-cols-3 gap-2">
            <LogStat icon={Clock} value={`${log.study_hours ?? 0}h`} label="Study" />
            <LogStat icon={Clock} value={`${log.work_hours ?? 0}h`} label="Work" />
            <LogStat icon={Smartphone} value={`${log.screen_time ?? 0}h`} label="Screen" />
          </div>
          {log.mood && (
            <div className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${mood.color}`}>
              <span className="text-lg">{mood.e}</span>
              <span className="font-medium capitalize">{mood.label}</span>
            </div>
          )}
          {log.note && (
            <p className="mt-2 rounded-xl bg-accent/40 px-3 py-2 text-xs italic text-muted-foreground">"{log.note}"</p>
          )}
        </Section>
      )}

      {/* Tasks */}
      {!loading && tasks.length > 0 && (
        <Section title="Tasks" icon={ListChecks} count={tasks.length} color="blue"
          badge={`${completedTasks} done`}>
          <ul className="space-y-1.5">
            {tasks.map(t => (
              <li key={t.id} className="flex items-center gap-2 rounded-xl bg-accent/30 px-3 py-2.5 text-sm">
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${t.completed ? "border-success bg-success text-success-foreground" : "border-border"}`}>
                  {t.completed && <Check className="h-3 w-3" />}
                </span>
                <span className={`flex-1 ${t.completed ? "line-through text-muted-foreground" : "font-medium"}`}>{t.title}</span>
                {t.duration_minutes > 0 && (
                  <span className="shrink-0 rounded-full bg-background/60 px-2 py-0.5 text-[10px] text-muted-foreground">{t.duration_minutes}m</span>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Events */}
      {!loading && events.length > 0 && (
        <Section title="Planner Events" icon={CalendarDays} count={events.length} color="violet">
          <ul className="space-y-1.5">
            {events.map(e => (
              <li key={e.id} className="flex items-center gap-2.5 rounded-xl bg-accent/30 px-3 py-2.5 text-sm">
                {e.event_time && (
                  <span className="shrink-0 font-mono text-xs font-semibold text-muted-foreground">{e.event_time.slice(0, 5)}</span>
                )}
                <span className="flex-1 font-medium">{e.title}</span>
                {e.description && <span className="text-xs text-muted-foreground">{e.description}</span>}
                {e.completed && <Check className="h-3.5 w-3.5 shrink-0 text-success" />}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Income */}
      {!loading && income.length > 0 && (
        <Section title="Income" icon={ArrowDownLeft} count={income.length} color="emerald"
          badge={money(totalIncome)}>
          <ul className="space-y-1.5">
            {income.map(i => (
              <li key={i.id} className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 px-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium">{i.description || i.category}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] capitalize text-muted-foreground">{i.category}</div>
                </div>
                <span className="shrink-0 font-bold text-emerald-600 dark:text-emerald-400">+{money(Number(i.amount))}</span>
              </li>
            ))}
            <li className="flex items-center justify-between rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/40 dark:bg-emerald-950/10 px-3 py-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              <span>Total income</span>
              <span>+{money(totalIncome)}</span>
            </li>
          </ul>
        </Section>
      )}

      {/* Expenses */}
      {!loading && expenses.length > 0 && (
        <Section title="Expenses" icon={ArrowUpRight} count={expenses.length} color="rose"
          badge={money(totalExpenses)}>
          <ul className="space-y-1.5">
            {expenses.map(e => (
              <li key={e.id} className="flex items-center justify-between gap-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 px-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">{EXPENSE_CAT_ICONS[e.category?.toLowerCase()] ?? "📦"}</span>
                    <span className="font-medium">{e.description || e.category}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] capitalize text-muted-foreground">{e.category}</div>
                </div>
                <span className="shrink-0 font-bold text-rose-600 dark:text-rose-400">-{money(Number(e.amount))}</span>
              </li>
            ))}
            <li className="flex items-center justify-between rounded-xl border border-rose-200 dark:border-rose-800/40 bg-rose-50/40 dark:bg-rose-950/10 px-3 py-2 text-sm font-bold text-rose-700 dark:text-rose-300">
              <span>Total spent</span>
              <span>-{money(totalExpenses)}</span>
            </li>
          </ul>

          {/* Net balance row when both income and expenses exist */}
          {income.length > 0 && (
            <div className={`mt-2 flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-bold ${netBalance >= 0 ? "border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/40 dark:bg-emerald-950/10 text-emerald-700 dark:text-emerald-300" : "border-rose-200 dark:border-rose-800/40 bg-rose-50/40 dark:bg-rose-950/10 text-rose-700 dark:text-rose-300"}`}>
              <span className="flex items-center gap-1.5">
                {netBalance >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                Net balance
              </span>
              <span>{netBalance >= 0 ? "+" : ""}{money(netBalance)}</span>
            </div>
          )}
        </Section>
      )}

      {/* Notes */}
      {!loading && notes.length > 0 && (
        <Section title="Notes" icon={NotebookPen} count={notes.length} color="amber">
          <ul className="space-y-1.5">
            {notes.map(n => (
              <li key={n.id} className="rounded-xl bg-amber-50/60 dark:bg-amber-950/20 px-3 py-2.5">
                <div className="text-sm font-semibold">{n.title}</div>
                {n.content && <div className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{n.content}</div>}
                {n.tags?.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {n.tags.slice(0, 3).map((tag: string) => (
                      <span key={tag} className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-[10px] font-medium capitalize text-amber-700 dark:text-amber-300">{tag}</span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {editing && <DateEditor date={date} onClose={() => setEditing(false)} onSave={moveDay} />}
    </div>
  );
}

/* ─── Sub-components ────────────────────────────────────────── */

const SECTION_COLORS: Record<string, string> = {
  sky: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
};

function Section({ title, icon: Icon, count, badge, color = "sky", children }: {
  title: string; icon: any; count?: number; badge?: string; color?: string; children: React.ReactNode;
}) {
  const iconClass = SECTION_COLORS[color] ?? SECTION_COLORS.sky;
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <div className={`grid h-7 w-7 place-items-center rounded-lg ${iconClass}`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <span className="text-sm font-semibold">{title}</span>
        {count !== undefined && (
          <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-xs">{count}</span>
        )}
        {badge && (
          <span className="rounded-full border px-2 py-0.5 text-xs font-semibold">{badge}</span>
        )}
      </div>
      {children}
    </div>
  );
}

function Mini({ icon: Icon, value, label, accent }: { icon: any; value: string; label: string; accent?: "green" | "red" }) {
  return (
    <div className="rounded-xl bg-white/15 p-2.5 backdrop-blur text-center">
      <Icon className={`mx-auto h-3.5 w-3.5 opacity-80 ${accent === "green" ? "text-emerald-300" : accent === "red" ? "text-rose-300" : ""}`} />
      <div className={`mt-1 text-sm font-bold leading-tight ${accent === "green" ? "text-emerald-200" : accent === "red" ? "text-rose-200" : ""}`}>{value}</div>
      <div className="text-[9px] uppercase tracking-wide opacity-70">{label}</div>
    </div>
  );
}

function LogStat({ icon: Icon, value, label }: { icon: any; value: string; label: string }) {
  return (
    <div className="rounded-xl bg-accent/40 p-3 text-center">
      <Icon className="mx-auto h-4 w-4 text-muted-foreground" />
      <div className="mt-1 text-base font-bold">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}

function DateEditor({ date, onClose, onSave }: { date: Date; onClose: () => void; onSave: (d: Date) => void }) {
  const [val, setVal] = useState(format(date, "yyyy-MM-dd"));
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl border bg-card p-5 shadow-elegant" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">Move day to…</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          All entries from {format(date, "MMM d, yyyy")} will move to the new date.
        </p>
        <input type="date" value={val} onChange={(e) => setVal(e.target.value)}
          className="mt-4 w-full rounded-xl border bg-background px-3 py-2 text-sm" />
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-xl border px-4 py-2 text-sm hover:bg-accent">Cancel</button>
          <button onClick={() => onSave(parseISO(val))}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
