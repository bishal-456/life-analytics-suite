import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/ui-kit";
import {
  Plus, Search, Trash2, X, Tag as TagIcon, FileText, Clock,
  Pin, Star, Archive, LayoutGrid, LayoutList, ArrowUpDown,
  BookOpen, Users, CheckSquare, GraduationCap, Palette,
  ChevronDown, RotateCcw, StickyNote,
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_app/notes")({ component: NotesPage });

type Note = { id: string; title: string; content: string; tags: string[]; updated_at: string; created_at: string };

type NoteMeta = { pinned: boolean; starred: boolean; color: string | null; archived: boolean };

const BUILTIN_TAGS = ["study", "ideas", "personal"] as const;

const TAG_PALETTE = [
  "bg-primary/10 text-primary border-primary/20",
  "bg-warning/10 text-warning border-warning/20",
  "bg-destructive/10 text-destructive border-destructive/20",
  "bg-success/10 text-success border-success/20",
  "bg-chart-2/10 text-chart-2 border-chart-2/20",
  "bg-chart-4/10 text-chart-4 border-chart-4/20",
  "bg-chart-5/10 text-chart-5 border-chart-5/20",
];

const NOTE_COLORS = [
  { id: "default", label: "Default", dot: "bg-border", card: "" },
  { id: "rose", label: "Rose", dot: "bg-rose-400", card: "bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40" },
  { id: "amber", label: "Amber", dot: "bg-amber-400", card: "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40" },
  { id: "emerald", label: "Emerald", dot: "bg-emerald-400", card: "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40" },
  { id: "blue", label: "Blue", dot: "bg-blue-400", card: "bg-blue-50/60 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/40" },
  { id: "violet", label: "Violet", dot: "bg-violet-400", card: "bg-violet-50/60 dark:bg-violet-950/20 border-violet-200 dark:border-violet-800/40" },
  { id: "cyan", label: "Cyan", dot: "bg-cyan-400", card: "bg-cyan-50/60 dark:bg-cyan-950/20 border-cyan-200 dark:border-cyan-800/40" },
];

const SORT_OPTIONS = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "alpha", label: "A → Z" },
  { id: "words", label: "Most words" },
];

const TEMPLATES = [
  { id: "blank", label: "Blank", icon: FileText, content: "", tags: [] },
  { id: "journal", label: "Daily Journal", icon: BookOpen, content: "## Today's Reflection\n\n**What went well:**\n\n**What I learned:**\n\n**Tomorrow's focus:**\n", tags: ["personal"] },
  { id: "meeting", label: "Meeting Notes", icon: Users, content: "## Meeting: [Title]\n\n**Date:**\n**Attendees:**\n\n**Agenda:**\n\n**Key Decisions:**\n\n**Action Items:**\n- [ ] \n", tags: [] },
  { id: "todo", label: "To-Do List", icon: CheckSquare, content: "## Tasks\n\n- [ ] Task 1\n- [ ] Task 2\n- [ ] Task 3\n", tags: [] },
  { id: "learning", label: "Learning Notes", icon: GraduationCap, content: "## Topic: [Subject]\n\n**Key Concepts:**\n\n**Summary:**\n\n**Questions to explore:**\n", tags: ["study"] },
];

const toneFor = (tag: string) =>
  TAG_PALETTE[Math.abs(tag.split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % TAG_PALETTE.length];

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const readingTime = (s: string) => Math.max(1, Math.ceil(wordCount(s) / 200));

const META_KEY = (userId: string) => `note_meta_${userId}`;

function useNoteMeta(userId: string | undefined) {
  const [meta, setMeta] = useState<Record<string, NoteMeta>>(() => {
    if (!userId || typeof window === "undefined") return {};
    try { return JSON.parse(localStorage.getItem(META_KEY(userId)) ?? "{}"); } catch { return {}; }
  });

  const getMeta = useCallback((id: string): NoteMeta =>
    meta[id] ?? { pinned: false, starred: false, color: null, archived: false }, [meta]);

  const patchMeta = useCallback((id: string, patch: Partial<NoteMeta>) => {
    setMeta(prev => {
      const next = { ...prev, [id]: { ...getMeta(id), ...patch } };
      if (userId) localStorage.setItem(META_KEY(userId), JSON.stringify(next));
      return next;
    });
  }, [userId, getMeta]);

  return { getMeta, patchMeta };
}

function NotesPage() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [q, setQ] = useState("");
  const [activeTag, setActiveTag] = useState("All");
  const [filterTab, setFilterTab] = useState<"all" | "starred" | "archived">("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "alpha" | "words">("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showSort, setShowSort] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const { getMeta, patchMeta } = useNoteMeta(user?.id);

  useEffect(() => {
    if (!user) return;
    supabase.from("notes").select("*").eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .then(({ data }) => setNotes((data ?? []) as Note[]));
  }, [user]);

  const allTags = useMemo(() => {
    const set = new Set<string>(BUILTIN_TAGS);
    notes.forEach(n => n.tags.forEach(t => set.add(t.toLowerCase())));
    return ["All", ...Array.from(set)];
  }, [notes]);

  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim();
    return notes
      .filter(n => {
        const m = getMeta(n.id);
        if (filterTab === "starred") return m.starred && !m.archived;
        if (filterTab === "archived") return m.archived;
        return !m.archived;
      })
      .filter(n => {
        if (activeTag !== "All" && !n.tags.map(t => t.toLowerCase()).includes(activeTag.toLowerCase())) return false;
        if (s && !(n.title.toLowerCase().includes(s) || n.content.toLowerCase().includes(s) || n.tags.some(t => t.toLowerCase().includes(s)))) return false;
        return true;
      })
      .sort((a, b) => {
        const ma = getMeta(a.id), mb = getMeta(b.id);
        if (ma.pinned !== mb.pinned) return ma.pinned ? -1 : 1;
        if (sortBy === "newest") return b.updated_at.localeCompare(a.updated_at);
        if (sortBy === "oldest") return a.updated_at.localeCompare(b.updated_at);
        if (sortBy === "alpha") return a.title.localeCompare(b.title);
        if (sortBy === "words") return wordCount(b.content) - wordCount(a.content);
        return 0;
      });
  }, [notes, q, activeTag, filterTab, sortBy, getMeta]);

  const stats = useMemo(() => ({
    total: notes.filter(n => !getMeta(n.id).archived).length,
    starred: notes.filter(n => getMeta(n.id).starred).length,
    archived: notes.filter(n => getMeta(n.id).archived).length,
    words: notes.reduce((s, n) => s + wordCount(n.content), 0),
  }), [notes, getMeta]);

  const openNew = (template?: typeof TEMPLATES[0]) => {
    const tags = template?.tags ?? (activeTag === "All" ? [] : [activeTag.toLowerCase()]);
    setEditingNote({ id: "", title: template?.id === "blank" || !template ? "Untitled note" : template.label, content: template?.content ?? "", tags, updated_at: "", created_at: "" });
    setIsNew(true);
    setShowTemplates(false);
  };

  const openExisting = (n: Note) => { setEditingNote(n); setIsNew(false); };
  const closeEditor = () => { setEditingNote(null); setIsNew(false); };

  const save = async (draft: Note) => {
    if (!user) return;
    const now = new Date().toISOString();
    if (isNew) {
      const { data, error } = await supabase.from("notes")
        .insert({ user_id: user.id, title: draft.title, content: draft.content, tags: draft.tags })
        .select().single();
      if (error) { toast.error(error.message); return; }
      setNotes(arr => [data as Note, ...arr]);
      toast.success("Note created");
    } else {
      const { error } = await supabase.from("notes")
        .update({ title: draft.title, content: draft.content, tags: draft.tags }).eq("id", draft.id);
      if (error) { toast.error(error.message); return; }
      setNotes(arr => arr.map(x => x.id === draft.id ? { ...draft, updated_at: now } : x).sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
      toast.success("Note saved");
    }
    closeEditor();
  };

  const remove = async (id: string) => {
    if (!id) { closeEditor(); return; }
    setNotes(arr => arr.filter(x => x.id !== id));
    closeEditor();
    await supabase.from("notes").delete().eq("id", id);
    toast.success("Note deleted");
  };

  return (
    <div>
      <PageHeader title="Notes"
        action={
          <div className="flex items-center gap-2">
            <button onClick={() => setViewMode(v => v === "grid" ? "list" : "grid")}
              className="grid h-9 w-9 place-items-center rounded-xl border bg-card text-muted-foreground hover:bg-accent hover:text-foreground transition">
              {viewMode === "grid" ? <LayoutList className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
            </button>
            <button onClick={() => setShowTemplates(true)}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-elegant">
              <Plus className="h-4 w-4" /> New Note
            </button>
          </div>
        }
      />

      {/* Stats bar */}
      <div className="mb-4 grid grid-cols-4 gap-2">
        {[
          { label: "Notes", value: stats.total },
          { label: "Starred", value: stats.starred },
          { label: "Archived", value: stats.archived },
          { label: "Words", value: stats.words.toLocaleString() },
        ].map(s => (
          <div key={s.label} className="rounded-xl border bg-card/60 px-3 py-2 text-center">
            <div className="text-base font-bold">{s.value}</div>
            <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="mb-3 flex gap-1 rounded-xl border bg-secondary/30 p-1">
        {(["all", "starred", "archived"] as const).map(tab => (
          <button key={tab} onClick={() => setFilterTab(tab)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold capitalize transition ${filterTab === tab ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {tab === "starred" ? "⭐ Starred" : tab === "archived" ? "📦 Archived" : "All Notes"}
          </button>
        ))}
      </div>

      {/* Search + sort */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search notes, tags, content…"
            className="w-full rounded-xl border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary" />
        </div>
        <div className="relative">
          <button onClick={() => setShowSort(s => !s)}
            className="flex h-10 items-center gap-1.5 rounded-xl border bg-card px-3 text-xs font-medium hover:bg-accent transition">
            <ArrowUpDown className="h-3.5 w-3.5" />
            {SORT_OPTIONS.find(s => s.id === sortBy)?.label}
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          </button>
          {showSort && (
            <div className="absolute right-0 top-11 z-20 w-40 rounded-2xl border bg-card shadow-glow overflow-hidden" onClick={() => setShowSort(false)}>
              {SORT_OPTIONS.map(opt => (
                <button key={opt.id} onClick={() => setSortBy(opt.id as any)}
                  className={`flex w-full items-center gap-2 px-3 py-2.5 text-xs font-medium hover:bg-accent transition ${sortBy === opt.id ? "text-primary" : "text-muted-foreground"}`}>
                  {sortBy === opt.id && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tag pills */}
      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 text-xs font-medium scrollbar-hide">
        {allTags.map(t => (
          <button key={t} onClick={() => setActiveTag(t)}
            className={`shrink-0 rounded-full border px-3 py-1.5 capitalize transition ${activeTag === t ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary/40"}`}>
            {t}
          </button>
        ))}
      </div>

      {/* Notes grid/list */}
      <div className="mt-4">
        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed py-16 text-center">
            <StickyNote className="h-10 w-10 text-muted-foreground/30" />
            <div>
              <div className="text-sm font-semibold text-muted-foreground">
                {filterTab === "archived" ? "No archived notes" : filterTab === "starred" ? "No starred notes yet" : "No notes found"}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground/60">
                {filterTab === "all" ? "Click \"New Note\" to create your first note" : ""}
              </div>
            </div>
          </div>
        )}

        <div className={viewMode === "grid" ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : "space-y-2"}>
          {filtered.map(n => {
            const m = getMeta(n.id);
            const colorObj = NOTE_COLORS.find(c => c.id === (m.color ?? "default")) ?? NOTE_COLORS[0];
            const wc = wordCount(n.content);
            const rt = readingTime(n.content);
            const preview = n.content.trim().slice(0, viewMode === "grid" ? 100 : 60) + (n.content.length > (viewMode === "grid" ? 100 : 60) ? "…" : "");
            const timeAgo = n.updated_at ? formatDistanceToNow(new Date(n.updated_at), { addSuffix: true }) : "";

            return (
              <div key={n.id} className={`group relative rounded-2xl border transition-all hover:shadow-md ${colorObj.card || "bg-card"}`}>
                {/* Pin indicator */}
                {m.pinned && (
                  <div className="absolute -top-1.5 left-3 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow">
                    <Pin className="h-2.5 w-2.5" /> Pinned
                  </div>
                )}

                <button onClick={() => openExisting(n)} className="w-full text-left p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold leading-tight">{n.title}</div>
                      {preview && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{preview}</p>}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {n.tags.slice(0, 2).map(t => (
                        <span key={t} className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${toneFor(t)}`}>{t}</span>
                      ))}
                      {n.tags.length > 2 && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">+{n.tags.length - 2}</span>}
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[10px] text-muted-foreground/60">
                      {wc > 0 && <span>{wc}w · {rt}m read</span>}
                      <span className="flex items-center gap-0.5"><Clock className="h-2.5 w-2.5" /> {timeAgo}</span>
                    </div>
                  </div>
                </button>

                {/* Action buttons (hover) */}
                <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <button onClick={e => { e.stopPropagation(); patchMeta(n.id, { pinned: !m.pinned }); }}
                    title={m.pinned ? "Unpin" : "Pin"}
                    className={`grid h-7 w-7 place-items-center rounded-lg transition hover:bg-background/80 ${m.pinned ? "text-primary" : "text-muted-foreground"}`}>
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={e => { e.stopPropagation(); patchMeta(n.id, { starred: !m.starred }); }}
                    title={m.starred ? "Unstar" : "Star"}
                    className={`grid h-7 w-7 place-items-center rounded-lg transition hover:bg-background/80 ${m.starred ? "text-yellow-500" : "text-muted-foreground"}`}>
                    <Star className={`h-3.5 w-3.5 ${m.starred ? "fill-yellow-500" : ""}`} />
                  </button>
                  <button onClick={e => { e.stopPropagation(); patchMeta(n.id, { archived: !m.archived }); toast.success(m.archived ? "Restored from archive" : "Archived"); }}
                    title={m.archived ? "Restore" : "Archive"}
                    className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground transition hover:bg-background/80">
                    {m.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Template picker modal */}
      {showTemplates && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm p-4" onClick={() => setShowTemplates(false)}>
          <div className="w-full max-w-sm rounded-3xl border bg-card shadow-glow overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h3 className="text-sm font-bold">Start from template</h3>
                <p className="text-xs text-muted-foreground">Choose a format for your note</p>
              </div>
              <button onClick={() => setShowTemplates(false)} className="rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-3 space-y-1.5">
              {TEMPLATES.map(t => {
                const Icon = t.icon;
                return (
                  <button key={t.id} onClick={() => openNew(t)}
                    className="flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-accent">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{t.label}</div>
                      <div className="text-xs text-muted-foreground">{t.id === "blank" ? "Start fresh" : t.tags.length ? `Tagged: ${t.tags.join(", ")}` : "No preset tags"}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {editingNote && (
        <NoteEditor
          note={editingNote} isNew={isNew}
          initialMeta={getMeta(editingNote.id)}
          onMeta={(id, p) => patchMeta(id, p)}
          onSave={save} onClose={closeEditor}
          onDelete={() => remove(editingNote.id)}
        />
      )}
    </div>
  );
}

function NoteEditor({ note, isNew, initialMeta, onMeta, onSave, onClose, onDelete }: {
  note: Note; isNew: boolean;
  initialMeta: NoteMeta;
  onMeta: (id: string, p: Partial<NoteMeta>) => void;
  onSave: (n: Note) => void; onClose: () => void; onDelete: () => void;
}) {
  const [draft, setDraft] = useState<Note>(note);
  const [tagInput, setTagInput] = useState("");
  const [localMeta, setLocalMeta] = useState<NoteMeta>(initialMeta);
  const [showColorPicker, setShowColorPicker] = useState(false);

  const wc = wordCount(draft.content);
  const rt = readingTime(draft.content);

  const applyMeta = (patch: Partial<NoteMeta>) => {
    setLocalMeta(p => ({ ...p, ...patch }));
    if (draft.id) onMeta(draft.id, patch);
  };

  const addTag = (raw: string) => {
    const t = raw.trim().toLowerCase();
    if (!t || draft.tags.includes(t)) { setTagInput(""); return; }
    setDraft(d => ({ ...d, tags: [...d.tags, t] }));
    setTagInput("");
  };

  const removeTag = (t: string) => setDraft(d => ({ ...d, tags: d.tags.filter(x => x !== t) }));

  const handleSave = () => {
    const pending = tagInput.trim().toLowerCase();
    const finalTags = pending && !draft.tags.includes(pending) ? [...draft.tags, pending] : draft.tags;
    if (draft.id && Object.keys(localMeta).length) onMeta(draft.id, localMeta);
    onSave({ ...draft, tags: finalTags });
  };

  const currentColor = NOTE_COLORS.find(c => c.id === (localMeta.color ?? "default")) ?? NOTE_COLORS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm sm:items-center">
      <div className={`w-full max-w-2xl rounded-t-3xl border shadow-glow sm:rounded-3xl overflow-hidden ${currentColor.card || "bg-card"}`}>
        {/* Header */}
        <div className="border-b px-5 pt-5 pb-4">
          <div className="flex items-center gap-2">
            {/* Meta action buttons */}
            <div className="flex items-center gap-1">
              <button onClick={() => applyMeta({ pinned: !localMeta.pinned })}
                title={localMeta.pinned ? "Unpin" : "Pin"}
                className={`grid h-8 w-8 place-items-center rounded-xl transition hover:bg-background/60 ${localMeta.pinned ? "text-primary bg-primary/10" : "text-muted-foreground"}`}>
                <Pin className="h-4 w-4" />
              </button>
              <button onClick={() => applyMeta({ starred: !localMeta.starred })}
                title={localMeta.starred ? "Unstar" : "Star"}
                className={`grid h-8 w-8 place-items-center rounded-xl transition hover:bg-background/60 ${localMeta.starred ? "text-yellow-500" : "text-muted-foreground"}`}>
                <Star className={`h-4 w-4 ${localMeta.starred ? "fill-yellow-500" : ""}`} />
              </button>
              <div className="relative">
                <button onClick={() => setShowColorPicker(p => !p)}
                  title="Note color"
                  className="grid h-8 w-8 place-items-center rounded-xl text-muted-foreground transition hover:bg-background/60">
                  <Palette className="h-4 w-4" />
                </button>
                {showColorPicker && (
                  <div className="absolute left-0 top-10 z-30 flex gap-1.5 rounded-2xl border bg-card p-2 shadow-glow" onClick={e => e.stopPropagation()}>
                    {NOTE_COLORS.map(c => (
                      <button key={c.id} onClick={() => { applyMeta({ color: c.id }); setShowColorPicker(false); }}
                        title={c.label}
                        className={`h-6 w-6 rounded-full border-2 transition hover:scale-110 ${c.dot} ${localMeta.color === c.id || (!localMeta.color && c.id === "default") ? "border-primary scale-110" : "border-transparent"}`} />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}
              className="flex-1 bg-transparent text-lg font-bold outline-none placeholder:text-muted-foreground/50"
              placeholder="Note title" />
            <button onClick={onClose} className="shrink-0 rounded-lg p-1.5 hover:bg-background/60"><X className="h-4 w-4" /></button>
          </div>

          {wc > 0 && (
            <div className="mt-1 flex items-center gap-3 pl-[calc(3*2rem+0.5rem)] text-[11px] text-muted-foreground/60">
              <span>{wc} words</span>
              <span>{draft.content.length} chars</span>
              <span>{rt} min read</span>
              {draft.updated_at && <span className="flex items-center gap-1"><Clock className="h-2.5 w-2.5" /> {formatDistanceToNow(new Date(draft.updated_at), { addSuffix: true })}</span>}
            </div>
          )}
        </div>

        <div className="px-5 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Content textarea */}
          <div className="relative">
            <textarea value={draft.content} onChange={e => setDraft({ ...draft, content: e.target.value })}
              rows={12} placeholder="Write your thoughts… (supports markdown formatting)"
              className="w-full resize-none rounded-2xl border bg-background/60 p-4 font-mono text-sm leading-relaxed outline-none focus:border-primary focus:bg-background transition-colors" />
          </div>

          {/* Tags section */}
          <div className="rounded-2xl border bg-background/40 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <TagIcon className="h-3 w-3" /> Tags
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {BUILTIN_TAGS.map(b => {
                const has = draft.tags.includes(b);
                return (
                  <button key={b} type="button"
                    onClick={() => setDraft(d => has ? { ...d, tags: d.tags.filter(x => x !== b) } : { ...d, tags: [...d.tags, b] })}
                    className={`rounded-full border px-2.5 py-1 text-xs capitalize font-medium transition-all ${has ? `${toneFor(b)} ring-1 ring-current/30` : "bg-background/60 border-border text-muted-foreground hover:border-primary/40"}`}>
                    {b}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {draft.tags.filter(t => !(BUILTIN_TAGS as readonly string[]).includes(t)).map(t => (
                <span key={t} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs capitalize font-medium ${toneFor(t)}`}>
                  {t}
                  <button type="button" onClick={() => removeTag(t)} className="leading-none opacity-60 hover:opacity-100">×</button>
                </span>
              ))}
              <div className="flex items-center gap-1">
                <input value={tagInput} onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tagInput); }
                    if (e.key === "Backspace" && !tagInput && draft.tags.length > 0) removeTag(draft.tags[draft.tags.length - 1]);
                  }}
                  placeholder="+ add tag, Enter"
                  className="min-w-[120px] rounded-full border bg-background/60 px-2.5 py-1 text-xs outline-none focus:border-primary" />
                {tagInput.trim() && (
                  <button type="button" onClick={() => addTag(tagInput)}
                    className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">Add</button>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {!isNew && (
              <button onClick={onDelete} className="rounded-xl p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            {!isNew && (
              <button onClick={() => { onMeta(draft.id, { archived: !localMeta.archived }); setLocalMeta(p => ({ ...p, archived: !p.archived })); toast.success(localMeta.archived ? "Restored" : "Archived"); onClose(); }}
                className="rounded-xl p-2 text-muted-foreground hover:bg-accent transition-colors" title="Archive">
                <Archive className="h-4 w-4" />
              </button>
            )}
            <div className="flex-1" />
            <button onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium hover:bg-background/60 transition-colors">Cancel</button>
            <button onClick={handleSave}
              className="rounded-xl bg-gradient-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-elegant hover:opacity-90 transition-opacity">
              Save note
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
