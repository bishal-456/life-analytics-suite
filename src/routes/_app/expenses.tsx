import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Card, EmptyState } from "@/components/ui-kit";
import {
  Plus, Trash2, Pencil, ChevronLeft, ChevronRight, X,
  TrendingDown, TrendingUp, UtensilsCrossed, Plane, GraduationCap,
  Package, Heart, ShoppingBag, Home, Zap, Wallet, ArrowDownLeft, ArrowUpRight,
  Briefcase, Gift, TrendingUp as InvestIcon, Star,
} from "lucide-react";
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from "date-fns";
import { ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { toast } from "sonner";
import { CURRENCIES, useCurrency } from "@/lib/currency";

export const Route = createFileRoute("/_app/expenses")({ component: ExpensesPage });

const PRESET_CATEGORIES = ["Food", "Travel", "Study", "Health", "Shopping", "Housing", "Utilities", "Misc"] as const;
const INCOME_CATEGORIES = ["Salary", "Freelance", "Business", "Investment", "Gift", "Other"] as const;

const PALETTE = ["var(--color-success)", "var(--color-primary)", "var(--color-warning)", "var(--color-destructive)", "var(--color-chart-2)", "var(--color-chart-4)", "var(--color-chart-5)"];
const BASE_COLORS: Record<string, string> = {
  Food: "var(--color-success)",
  Travel: "var(--color-primary)",
  Study: "var(--color-warning)",
  Health: "var(--color-chart-2)",
  Shopping: "var(--color-chart-4)",
  Housing: "var(--color-chart-5)",
  Utilities: "var(--color-chart-2)",
  Misc: "var(--color-destructive)",
};
const INCOME_COLORS: Record<string, string> = {
  Salary: "var(--color-success)",
  Freelance: "var(--color-primary)",
  Business: "var(--color-warning)",
  Investment: "var(--color-chart-2)",
  Gift: "var(--color-chart-4)",
  Other: "var(--color-chart-5)",
};
const ICONS: Record<string, any> = {
  Food: UtensilsCrossed,
  Travel: Plane,
  Study: GraduationCap,
  Health: Heart,
  Shopping: ShoppingBag,
  Housing: Home,
  Utilities: Zap,
  Misc: Package,
  Salary: Briefcase,
  Freelance: Star,
  Business: Briefcase,
  Investment: InvestIcon,
  Gift: Gift,
  Other: Wallet,
};
const colorFor = (cat: string) =>
  BASE_COLORS[cat] ?? INCOME_COLORS[cat] ??
  PALETTE[Math.abs(cat.split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % PALETTE.length];

type Expense = { id: string; amount: number; category: string; description: string | null; expense_date: string };
type Income = { id: string; amount: number; category: string; description: string | null; income_date: string };

const fmt = (sym: string, n: number, decimals = 2) => `${sym}${n.toFixed(decimals)}`;

function ExpensesPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Expense[]>([]);
  const [incomeItems, setIncomeItems] = useState<Income[]>([]);
  const [prevTotal, setPrevTotal] = useState(0);
  const [month, setMonth] = useState(new Date());
  const [editing, setEditing] = useState<Expense | null>(null);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showAddIncome, setShowAddIncome] = useState(false);
  const { code: currency, setCode: setCurrency, symbol, decimals } = useCurrency();
  const curInfo = { symbol };

  useEffect(() => {
    if (!user) return;
    const start = format(startOfMonth(month), "yyyy-MM-dd");
    const end = format(endOfMonth(month), "yyyy-MM-dd");
    const prevStart = format(startOfMonth(subMonths(month, 1)), "yyyy-MM-dd");
    const prevEnd = format(endOfMonth(subMonths(month, 1)), "yyyy-MM-dd");
    Promise.all([
      supabase.from("expenses").select("*").eq("user_id", user.id).gte("expense_date", start).lte("expense_date", end).order("expense_date", { ascending: false }),
      supabase.from("expenses").select("amount").eq("user_id", user.id).gte("expense_date", prevStart).lte("expense_date", prevEnd),
      supabase.from("income").select("*").eq("user_id", user.id).gte("income_date", start).lte("income_date", end).order("income_date", { ascending: false }),
    ]).then(([cur, prev, inc]) => {
      setItems((cur.data ?? []) as Expense[]);
      setPrevTotal((prev.data ?? []).reduce((s: number, e: any) => s + Number(e.amount), 0));
      setIncomeItems((inc.data ?? []) as Income[]);
    });
  }, [user, month]);

  const total = items.reduce((s, e) => s + Number(e.amount), 0);
  const totalIncome = incomeItems.reduce((s, e) => s + Number(e.amount), 0);
  const delta = prevTotal === 0 ? 0 : ((total - prevTotal) / prevTotal) * 100;
  const net = totalIncome - total;

  const byCat = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach(e => map.set(e.category, (map.get(e.category) ?? 0) + Number(e.amount)));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value })).filter(x => x.value > 0).sort((a, b) => b.value - a.value);
  }, [items]);

  const remove = async (id: string) => {
    setItems(arr => arr.filter(x => x.id !== id));
    await supabase.from("expenses").delete().eq("id", id);
  };

  const removeIncome = async (id: string) => {
    setIncomeItems(arr => arr.filter(x => x.id !== id));
    await supabase.from("income").delete().eq("id", id);
  };

  return (
    <div>
      <PageHeader title="Expenses"
        action={
          <div className="flex items-center gap-1.5 sm:gap-2">
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}
              className="rounded-xl border bg-background px-2 py-2 text-xs font-medium outline-none focus:border-primary sm:px-2.5">
              {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.symbol} {c.code}</option>)}
            </select>
            <button onClick={() => setShowAddIncome(true)}
              className="flex items-center gap-1 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 px-2.5 py-2 text-xs font-semibold text-white shadow-elegant sm:gap-1.5 sm:px-3 sm:text-sm">
              <ArrowDownLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Add Income</span>
              <span className="sm:hidden">Income</span>
            </button>
            <button onClick={() => setShowAdd(true)}
              className="flex items-center gap-1 rounded-xl bg-gradient-primary px-2.5 py-2 text-xs font-semibold text-primary-foreground shadow-elegant sm:gap-1.5 sm:px-3 sm:text-sm">
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Add Expense</span>
              <span className="sm:hidden">Expense</span>
            </button>
          </div>
        } />

      {/* Summary */}
      <Card>
        <div className="flex items-center justify-between">
          <button onClick={() => setMonth(subMonths(month, 1))} className="rounded-lg p-1.5 hover:bg-accent"><ChevronLeft className="h-4 w-4" /></button>
          <div className="text-sm font-semibold">{format(month, "MMMM yyyy")}</div>
          <button onClick={() => setMonth(addMonths(month, 1))} className="rounded-lg p-1.5 hover:bg-accent"><ChevronRight className="h-4 w-4" /></button>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-destructive/8 p-2 sm:p-3">
            <div className="flex items-center gap-0.5 text-[9px] font-semibold uppercase tracking-wide text-destructive/70 sm:text-[10px]">
              <ArrowUpRight className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
              <span className="truncate">Expenses</span>
            </div>
            <div className="mt-1 break-all text-sm font-bold leading-tight text-destructive sm:text-lg">{fmt(curInfo.symbol, total, decimals)}</div>
            {prevTotal > 0 && (
              <div className={`mt-0.5 hidden items-center gap-0.5 text-[10px] font-semibold sm:flex ${delta > 0 ? "text-destructive" : "text-success"}`}>
                {delta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {Math.abs(delta).toFixed(0)}% vs last mo
              </div>
            )}
          </div>
          <div className="rounded-xl bg-success/8 p-2 sm:p-3">
            <div className="flex items-center gap-0.5 text-[9px] font-semibold uppercase tracking-wide text-success/70 sm:text-[10px]">
              <ArrowDownLeft className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
              <span className="truncate">Income</span>
            </div>
            <div className="mt-1 break-all text-sm font-bold leading-tight text-success sm:text-lg">{fmt(curInfo.symbol, totalIncome, decimals)}</div>
          </div>
          <div className={`rounded-xl p-2 sm:p-3 ${net >= 0 ? "bg-primary/8" : "bg-destructive/8"}`}>
            <div className={`text-[9px] font-semibold uppercase tracking-wide sm:text-[10px] ${net >= 0 ? "text-primary/70" : "text-destructive/70"}`}>Net</div>
            <div className={`mt-1 break-all text-sm font-bold leading-tight sm:text-lg ${net >= 0 ? "text-primary" : "text-destructive"}`}>
              {net >= 0 ? "+" : ""}{fmt(curInfo.symbol, net, decimals)}
            </div>
          </div>
        </div>
      </Card>

      {byCat.length > 0 && (
        <Card className="mt-4">
          <h3 className="mb-3 text-sm font-semibold">By Category</h3>
          <div className="flex items-center gap-4">
            <div className="h-32 w-32 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byCat} dataKey="value" nameKey="name" innerRadius={36} outerRadius={56} paddingAngle={2}>
                    {byCat.map(c => <Cell key={c.name} fill={colorFor(c.name)} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-2">
              {byCat.map(c => {
                const Icon = ICONS[c.name] ?? Package;
                const pct = (c.value / total) * 100;
                const col = colorFor(c.name);
                return (
                  <div key={c.name} className="flex items-center gap-2 text-sm">
                    <div className="grid h-6 w-6 place-items-center rounded-md" style={{ background: `color-mix(in oklab, ${col} 15%, transparent)`, color: col }}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <span className="flex-1 truncate">{c.name}</span>
                    <span className="font-semibold">{fmt(curInfo.symbol, c.value, 0)}</span>
                    <span className="w-9 text-right text-xs text-muted-foreground">{pct.toFixed(0)}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {/* Income list */}
      <Card className="mt-4">
        <h3 className="mb-3 text-sm font-semibold flex items-center gap-1.5">
          <ArrowDownLeft className="h-4 w-4 text-success" /> Income
        </h3>
        <div className="space-y-2">
          {incomeItems.length === 0 && <EmptyState title="No income recorded" />}
          {incomeItems.map(e => {
            const Icon = ICONS[e.category] ?? Wallet;
            const col = INCOME_COLORS[e.category] ?? "var(--color-success)";
            return (
              <div key={e.id} className="flex items-center gap-2 rounded-xl border border-success/10 bg-success/5 p-2 sm:gap-3 sm:p-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg sm:h-9 sm:w-9" style={{ background: `color-mix(in oklab, ${col} 15%, transparent)`, color: col }}>
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium sm:text-sm">{e.description || e.category}</div>
                  <div className="text-[10px] text-muted-foreground sm:text-xs">{e.category} · {format(new Date(e.income_date), "MMM d")}</div>
                </div>
                <div className="shrink-0 text-xs font-semibold text-success sm:text-sm">{fmt(curInfo.symbol, Number(e.amount), decimals)}</div>
                <button onClick={() => setEditingIncome(e)} className="rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground sm:p-1.5"><Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" /></button>
                <button onClick={() => removeIncome(e.id)} className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:p-1.5"><Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" /></button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Expense list */}
      <Card className="mt-4">
        <h3 className="mb-3 text-sm font-semibold flex items-center gap-1.5">
          <ArrowUpRight className="h-4 w-4 text-destructive" /> Recent Expenses
        </h3>
        <div className="space-y-2">
          {items.length === 0 && <EmptyState title="No expenses yet" />}
          {items.map(e => {
            const Icon = ICONS[e.category] ?? Package;
            const col = colorFor(e.category);
            return (
              <div key={e.id} className="flex items-center gap-2 rounded-xl bg-secondary/40 p-2 sm:gap-3 sm:p-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg sm:h-9 sm:w-9" style={{ background: `color-mix(in oklab, ${col} 15%, transparent)`, color: col }}>
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium sm:text-sm">{e.description || e.category}</div>
                  <div className="text-[10px] text-muted-foreground sm:text-xs">{e.category} · {format(new Date(e.expense_date), "MMM d")}</div>
                </div>
                <div className="shrink-0 text-xs font-semibold sm:text-sm">{fmt(curInfo.symbol, Number(e.amount), decimals)}</div>
                <button onClick={() => setEditing(e)} className="rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-foreground sm:p-1.5"><Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" /></button>
                <button onClick={() => remove(e.id)} className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:p-1.5"><Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" /></button>
              </div>
            );
          })}
        </div>
      </Card>

      {(showAdd || editing) && (
        <ExpenseModal
          symbol={curInfo.symbol}
          initial={editing ?? undefined}
          onClose={() => { setShowAdd(false); setEditing(null); }}
          onSave={async (payload) => {
            if (!user) return;
            if (editing) {
              setItems(arr => arr.map(x => x.id === editing.id ? { ...x, ...payload } as Expense : x));
              const { error } = await supabase.from("expenses").update(payload).eq("id", editing.id);
              if (error) toast.error(error.message);
            } else {
              const tempId = "tmp-" + Date.now();
              const optimistic = { id: tempId, ...payload } as Expense;
              setItems(arr => [optimistic, ...arr]);
              const { data, error } = await supabase.from("expenses").insert({
                amount: payload.amount!,
                category: payload.category!,
                description: payload.description ?? null,
                expense_date: payload.expense_date!,
                user_id: user.id,
              }).select().single();
              if (error) { toast.error(error.message); setItems(arr => arr.filter(x => x.id !== tempId)); }
              else setItems(arr => arr.map(x => x.id === tempId ? data as Expense : x));
            }
            setShowAdd(false); setEditing(null);
          }} />
      )}

      {(showAddIncome || editingIncome) && (
        <IncomeModal
          symbol={curInfo.symbol}
          initial={editingIncome ?? undefined}
          onClose={() => { setShowAddIncome(false); setEditingIncome(null); }}
          onSave={async (payload) => {
            if (!user) return;
            if (editingIncome) {
              setIncomeItems(arr => arr.map(x => x.id === editingIncome.id ? { ...x, ...payload } as Income : x));
              const { error } = await supabase.from("income").update(payload).eq("id", editingIncome.id);
              if (error) toast.error(error.message);
            } else {
              const tempId = "tmp-" + Date.now();
              const optimistic = { id: tempId, ...payload } as Income;
              setIncomeItems(arr => [optimistic, ...arr]);
              const { data, error } = await supabase.from("income").insert({
                amount: payload.amount!,
                category: payload.category!,
                description: payload.description ?? null,
                income_date: payload.income_date!,
                user_id: user.id,
              }).select().single();
              if (error) { toast.error(error.message); setIncomeItems(arr => arr.filter(x => x.id !== tempId)); }
              else setIncomeItems(arr => arr.map(x => x.id === tempId ? data as Income : x));
            }
            setShowAddIncome(false); setEditingIncome(null);
          }} />
      )}
    </div>
  );
}

function ExpenseModal({ initial, symbol, onSave, onClose }: { initial?: Expense; symbol: string; onSave: (p: Partial<Expense>) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(initial?.amount?.toString() ?? "");
  const initialCat = initial?.category ?? "";
  const isPreset = (PRESET_CATEGORIES as readonly string[]).includes(initialCat);
  const [categoryChoice, setCategoryChoice] = useState<string>(isPreset ? initialCat : (initialCat ? "__custom__" : "Food"));
  const [customCategory, setCustomCategory] = useState<string>(!isPreset && initialCat ? initialCat : "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [date, setDate] = useState(initial?.expense_date ?? format(new Date(), "yyyy-MM-dd"));

  const finalCategory = categoryChoice === "__custom__" ? customCategory.trim() : categoryChoice;
  const canSave = !!amount && Number(amount) > 0 && !!finalCategory;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl border bg-card p-5 shadow-glow sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold">{initial ? "Edit expense" : "New expense"}</h3>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">{symbol}</span>
            <input type="number" step="0.01" min="0" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border bg-background py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-primary" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Category</label>
            <select value={categoryChoice} onChange={(e) => setCategoryChoice(e.target.value)}
              className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary">
              {PRESET_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              <option value="__custom__">+ Custom category…</option>
            </select>
          </div>
          {categoryChoice === "__custom__" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Custom category name</label>
              <input autoFocus placeholder="e.g. Gym, Subscriptions, Gifts…" value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary" />
            </div>
          )}
          <input placeholder="Note (optional)" value={description ?? ""} onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary" />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary" />
        </div>
        {categoryChoice === "__custom__" && !customCategory.trim() && (
          <p className="mt-2 text-xs text-destructive">Please enter a category name.</p>
        )}
        <button disabled={!canSave}
          onClick={() => onSave({ amount: Number(amount), category: finalCategory, description: description || null, expense_date: date })}
          className="mt-4 w-full rounded-xl bg-gradient-primary py-2.5 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-50">
          {initial ? "Save changes" : "Add expense"}
        </button>
      </div>
    </div>
  );
}

function IncomeModal({ initial, symbol, onSave, onClose }: { initial?: Income; symbol: string; onSave: (p: Partial<Income>) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(initial?.amount?.toString() ?? "");
  const initialCat = initial?.category ?? "";
  const isPreset = (INCOME_CATEGORIES as readonly string[]).includes(initialCat);
  const [categoryChoice, setCategoryChoice] = useState<string>(isPreset ? initialCat : (initialCat ? "__custom__" : "Salary"));
  const [customCategory, setCustomCategory] = useState<string>(!isPreset && initialCat ? initialCat : "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [date, setDate] = useState(initial?.income_date ?? format(new Date(), "yyyy-MM-dd"));

  const finalCategory = categoryChoice === "__custom__" ? customCategory.trim() : categoryChoice;
  const canSave = !!amount && Number(amount) > 0 && !!finalCategory;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl border bg-card p-5 shadow-glow sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-lg bg-success/15 text-success">
              <ArrowDownLeft className="h-4 w-4" />
            </div>
            <h3 className="text-base font-semibold">{initial ? "Edit income" : "New income"}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">{symbol}</span>
            <input type="number" step="0.01" min="0" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border bg-background py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-success" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Category</label>
            <select value={categoryChoice} onChange={(e) => setCategoryChoice(e.target.value)}
              className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-success">
              {INCOME_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              <option value="__custom__">+ Custom category…</option>
            </select>
          </div>
          {categoryChoice === "__custom__" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Custom category name</label>
              <input autoFocus placeholder="e.g. Rental, Bonus, Dividends…" value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-success" />
            </div>
          )}
          <input placeholder="Note (optional)" value={description ?? ""} onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-success" />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-success" />
        </div>
        {categoryChoice === "__custom__" && !customCategory.trim() && (
          <p className="mt-2 text-xs text-destructive">Please enter a category name.</p>
        )}
        <button disabled={!canSave}
          onClick={() => onSave({ amount: Number(amount), category: finalCategory, description: description || null, income_date: date })}
          className="mt-4 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 py-2.5 text-sm font-semibold text-white shadow-elegant disabled:opacity-50">
          {initial ? "Save changes" : "Add income"}
        </button>
      </div>
    </div>
  );
}
