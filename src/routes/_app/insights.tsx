import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/ui-kit";
import { ChevronLeft, ChevronRight, X, Loader2 } from "lucide-react";
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays,
  isSameMonth, isToday, addMonths, subMonths, parseISO,
} from "date-fns";

export const Route = createFileRoute("/_app/insights")({ component: InsightsPage });

const MOODS = [
  { v: "happy", e: "😊" }, { v: "neutral", e: "😐" }, { v: "tired", e: "😴" },
  { v: "stressed", e: "😣" }, { v: "sad", e: "😢" },
];
const moodEmoji = (m?: string | null) => MOODS.find(x => x.v === m)?.e ?? "";

type DayData = {
  tasks: any[];
  expenses: any[];
  income: any[];
  events: any[];
  notes: any[];
  log?: any;
};

function InsightsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cursor, setCursor] = useState(new Date());
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [income, setIncome] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [editingDate, setEditingDate] = useState<Date | null>(null);

  const monthStart = startOfMonth(cursor);
  const monthEnd = endOfMonth(cursor);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const since = format(gridStart, "yyyy-MM-dd");
    const until = format(gridEnd, "yyyy-MM-dd");

    const [l, t, e, inc, ev, n] = await Promise.all([
      supabase.from("daily_logs").select("*").eq("user_id", user.id).gte("log_date", since).lte("log_date", until),
      supabase.from("tasks").select("*").eq("user_id", user.id).gte("task_date", since).lte("task_date", until),
      supabase.from("expenses").select("*").eq("user_id", user.id).gte("expense_date", since).lte("expense_date", until),
      supabase.from("income").select("*").eq("user_id", user.id).gte("income_date", since).lte("income_date", until),
      supabase.from("planner_events").select("*").eq("user_id", user.id).gte("event_date", since).lte("event_date", until),
      supabase.from("notes").select("*").eq("user_id", user.id).gte("created_at", `${since}T00:00:00`).lte("created_at", `${until}T23:59:59`),
    ]);

    setLogs(l.data ?? []);
    setTasks(t.data ?? []);
    setExpenses(e.data ?? []);
    setIncome(inc.data ?? []);
    setEvents(ev.data ?? []);
    setNotes(n.data ?? []);
    setLoading(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, cursor.getMonth(), cursor.getFullYear()]);

  useEffect(() => { refresh(); }, [refresh]);

  const days = useMemo(() => {
    const arr: Date[] = [];
    let d = gridStart;
    while (d <= gridEnd) { arr.push(d); d = addDays(d, 1); }
    return arr;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridStart.toISOString(), gridEnd.toISOString()]);

  const byDate = useMemo(() => {
    const map = new Map<string, DayData>();
    const ensure = (k: string): DayData => {
      if (!map.has(k)) map.set(k, { tasks: [], expenses: [], income: [], events: [], notes: [] });
      return map.get(k)!;
    };
    tasks.forEach(t => ensure(t.task_date).tasks.push(t));
    expenses.forEach(e => ensure(e.expense_date).expenses.push(e));
    income.forEach(i => ensure(i.income_date).income.push(i));
    events.forEach(ev => ensure(ev.event_date).events.push(ev));
    notes.forEach(n => { try { ensure(format(parseISO(n.created_at), "yyyy-MM-dd")).notes.push(n); } catch {} });
    logs.forEach(l => { ensure(l.log_date).log = l; });
    return map;
  }, [tasks, expenses, income, events, notes, logs]);

  const moveDay = async (oldDate: Date, newDate: Date) => {
    if (!user) return;
    const oldKey = format(oldDate, "yyyy-MM-dd");
    const newKey = format(newDate, "yyyy-MM-dd");
    if (oldKey === newKey) { setEditingDate(null); return; }
    await Promise.all([
      supabase.from("tasks").update({ task_date: newKey }).eq("user_id", user.id).eq("task_date", oldKey),
      supabase.from("expenses").update({ expense_date: newKey }).eq("user_id", user.id).eq("expense_date", oldKey),
      supabase.from("income").update({ income_date: newKey }).eq("user_id", user.id).eq("income_date", oldKey),
      supabase.from("planner_events").update({ event_date: newKey }).eq("user_id", user.id).eq("event_date", oldKey),
      supabase.from("daily_logs").update({ log_date: newKey }).eq("user_id", user.id).eq("log_date", oldKey),
    ]);
    setEditingDate(null);
    setCursor(newDate);
    refresh();
  };

  /* Month summary counts */
  const monthTotals = useMemo(() => {
    const allKeys = Array.from(byDate.entries())
      .filter(([k]) => { try { return isSameMonth(parseISO(k), cursor); } catch { return false; } });
    return {
      tasks: allKeys.reduce((s, [, d]) => s + d.tasks.length, 0),
      completed: allKeys.reduce((s, [, d]) => s + d.tasks.filter(t => t.completed).length, 0),
      expenses: allKeys.reduce((s, [, d]) => s + d.expenses.reduce((a: number, e: any) => a + Number(e.amount), 0), 0),
      income: allKeys.reduce((s, [, d]) => s + d.income.reduce((a: number, i: any) => a + Number(i.amount), 0), 0),
      events: allKeys.reduce((s, [, d]) => s + d.events.length, 0),
      notes: allKeys.reduce((s, [, d]) => s + d.notes.length, 0),
      activeDays: allKeys.filter(([, d]) => d.tasks.length + d.expenses.length + d.income.length + d.events.length + d.notes.length + (d.log ? 1 : 0) > 0).length,
    };
  }, [byDate, cursor]);

  return (
    <div className="space-y-5">
      <PageHeader title="Insights Calendar" subtitle="Everything you do, at a glance" />

      {/* Month summary */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Active Days", value: monthTotals.activeDays, color: "text-primary" },
          { label: "Tasks Done", value: `${monthTotals.completed}/${monthTotals.tasks}`, color: "text-blue-500" },
          { label: "Income", value: `Rs. ${monthTotals.income.toLocaleString()}`, color: "text-emerald-500" },
          { label: "Spent", value: `Rs. ${monthTotals.expenses.toLocaleString()}`, color: "text-rose-500" },
        ].map(s => (
          <div key={s.label} className="rounded-2xl border bg-card px-4 py-3">
            <div className={`text-lg font-bold ${s.color}`}>{s.value}</div>
            <div className="text-[11px] font-medium text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Calendar */}
      <div className="rounded-3xl border bg-gradient-to-br from-card via-card to-accent/20 p-3 shadow-elegant sm:p-5">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground sm:text-xs">{format(cursor, "yyyy")}</div>
            <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
              {format(cursor, "MMMM")}
              {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setCursor(c => subMonths(c, 1))} className="rounded-xl border bg-background/60 p-2 hover:bg-accent transition"><ChevronLeft className="h-4 w-4" /></button>
            <button onClick={() => setCursor(new Date())} className="rounded-xl border bg-background/60 px-3 py-2 text-xs font-medium hover:bg-accent transition">Today</button>
            <button onClick={() => setCursor(c => addMonths(c, 1))} className="rounded-xl border bg-background/60 p-2 hover:bg-accent transition"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>

        {/* Weekday labels */}
        <div className="mb-2 grid grid-cols-7 gap-1 text-center">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
            <div key={d} className="py-1 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[10px]">{d}</div>
          ))}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {days.map((d) => {
            const key = format(d, "yyyy-MM-dd");
            const data = byDate.get(key);
            const inMonth = isSameMonth(d, cursor);
            const today = isToday(d);
            const taskCount = data?.tasks.length ?? 0;
            const expenseCount = data?.expenses.length ?? 0;
            const incomeCount = data?.income.length ?? 0;
            const eventCount = data?.events.length ?? 0;
            const noteCount = data?.notes.length ?? 0;
            const hasLog = !!data?.log;
            const activity = taskCount + expenseCount + incomeCount + eventCount + noteCount + (hasLog ? 1 : 0);
            const intensity = Math.min(activity, 6);

            return (
              <button
                key={key}
                onClick={() => navigate({ to: "/insights/$date", params: { date: key } })}
                onDoubleClick={(ev) => { ev.preventDefault(); setEditingDate(d); }}
                className={[
                  "group relative flex aspect-square flex-col rounded-xl border p-1 text-left transition-all sm:p-1.5",
                  inMonth ? "bg-background/60" : "bg-muted/20",
                  "hover:border-primary/60 hover:scale-[1.04] active:scale-95",
                  today ? "border-primary/60 ring-2 ring-primary/20" : "border-border/60",
                ].join(" ")}
                style={intensity && inMonth ? { background: `color-mix(in oklab, var(--primary) ${intensity * 9}%, var(--background))` } : undefined}
              >
                {/* Day number */}
                <div className="flex items-start justify-between">
                  <span className={`text-[11px] font-bold leading-none sm:text-xs ${today ? "grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground" : inMonth ? "" : "text-muted-foreground/40"}`}>
                    {format(d, "d")}
                  </span>
                  {data?.log?.mood && (
                    <span className="text-[10px] leading-none sm:text-xs">{moodEmoji(data.log.mood)}</span>
                  )}
                </div>

                {/* Activity dots */}
                {activity > 0 && inMonth && (
                  <div className="mt-auto flex flex-wrap gap-0.5 pt-0.5">
                    {taskCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-blue-400" title="Tasks" />}
                    {expenseCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" title="Expenses" />}
                    {incomeCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="Income" />}
                    {eventCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-violet-400" title="Events" />}
                    {noteCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="Notes" />}
                    {hasLog && <span className="h-1.5 w-1.5 rounded-full bg-sky-400" title="Daily log" />}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
            {[
              { color: "bg-blue-400", label: "Tasks" },
              { color: "bg-rose-400", label: "Expenses" },
              { color: "bg-emerald-400", label: "Income" },
              { color: "bg-violet-400", label: "Events" },
              { color: "bg-amber-400", label: "Notes" },
              { color: "bg-sky-400", label: "Daily log" },
            ].map(({ color, label }) => (
              <span key={label} className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${color}`} />
                {label}
              </span>
            ))}
          </div>
          <span className="text-[10px] text-muted-foreground">Tap day · Double-tap to move</span>
        </div>
      </div>

      {editingDate && (
        <DateEditor
          date={editingDate}
          onClose={() => setEditingDate(null)}
          onSave={(nd) => moveDay(editingDate, nd)}
        />
      )}
    </div>
  );
}

function DateEditor({ date, onClose, onSave }: { date: Date; onClose: () => void; onSave: (d: Date) => void }) {
  const [val, setVal] = useState(format(date, "yyyy-MM-dd"));
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl border bg-card p-5 shadow-elegant" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">Move day to…</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">All entries from {format(date, "MMM d, yyyy")} will move to the new date.</p>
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
