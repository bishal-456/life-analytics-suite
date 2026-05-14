import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/ui-kit";
import { Plus, Search, Trash2, X, Tag as TagIcon, FileText, Clock } from "lucide-react";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_app/notes")({ component: NotesPage });

type Note = { id: string; title: string; content: string; tags: string[]; updated_at: string };

const BUILTIN = ["study", "ideas", "personal"] as const;

const TAG_PALETTE = [
  "bg-primary/10 text-primary",
  "bg-warning/10 text-warning",
  "bg-destructive/10 text-destructive",
  "bg-success/10 text-success",
  "bg-chart-2/10 text-chart-2",
  "bg-chart-4/10 text-chart-4",
  "bg-chart-5/10 text-chart-5",
];

const CARD_ACCENTS = [
  "from-violet-500/10 via-transparent to-transparent border-violet-500/20",
  "from-blue-500/10 via-transparent to-transparent border-blue-500/20",
  "from-emerald-500/10 via-transparent to-transparent border-emerald-500/20",
  "from-amber-500/10 via-transparent to-transparent border-amber-500/20",
  "from-rose-500/10 via-transparent to-transparent border-rose-500/20",
  "from-cyan-500/10 via-transparent to-transparent border-cyan-500/20",
  "from-orange-500/10 via-transparent to-transparent border-orange-500/20",
];

const CARD_DOT_COLORS = [
  "bg-violet-500",
  "bg-blue-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-orange-500",
];

const toneFor = (tag: string) =>
  TAG_PALETTE[Math.abs(tag.split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % TAG_PALETTE.length];

const accentFor = (id: string) =>
  CARD_ACCENTS[Math.abs(id.split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % CARD_ACCENTS.length];

const dotFor = (id: string) =>
  CARD_DOT_COLORS[Math.abs(id.split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % CARD_DOT_COLORS.length];

function NotesPage() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [q, setQ] = useState("");
  const [activeTag, setActiveTag] = useState<string>("All");
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [isNew, setIsNew] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("notes")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .then(({ data }) => setNotes((data ?? []) as Note[]));
  }, [user]);

  const allTags = useMemo(() => {
    const set = new Set<string>(BUILTIN);
    notes.forEach((n) => n.tags.forEach((t) => set.add(t.toLowerCase())));
    return ["All", ...Array.from(set)];
  }, [notes]);

  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim();
    return notes.filter((n) => {
      if (activeTag !== "All" && !n.tags.map((t) => t.toLowerCase()).includes(activeTag.toLowerCase()))
        return false;
      if (s && !(n.title.toLowerCase().includes(s) || n.content.toLowerCase().includes(s) || n.tags.some((t) => t.toLowerCase().includes(s))))
        return false;
      return true;
    });
  }, [notes, q, activeTag]);

  const openNew = () => {
    const tag = activeTag === "All" ? [] : [activeTag.toLowerCase()];
    setEditingNote({ id: "", title: "Untitled note", content: "", tags: tag, updated_at: "" });
    setIsNew(true);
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
      setNotes((arr) => [data as Note, ...arr]);
      toast.success("Note saved");
    } else {
      const { error } = await supabase.from("notes")
        .update({ title: draft.title, content: draft.content, tags: draft.tags }).eq("id", draft.id);
      if (error) { toast.error(error.message); return; }
      setNotes((arr) =>
        arr.map((x) => (x.id === draft.id ? { ...draft, updated_at: now } : x))
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      );
      toast.success("Note saved");
    }
    closeEditor();
  };

  const remove = async (id: string) => {
    if (!id) { closeEditor(); return; }
    setNotes((arr) => arr.filter((x) => x.id !== id));
    closeEditor();
    await supabase.from("notes").delete().eq("id", id);
  };

  return (
    <div>
      <PageHeader
        title="Notes"
        action={
          <button onClick={openNew}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-elegant">
            <Plus className="h-4 w-4" /> New Note
          </button>
        }
      />

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes or tags…"
          className="w-full rounded-xl border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary" />
      </div>

      {/* Tag filter pills */}
      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 text-xs font-medium scrollbar-hide">
        {allTags.map((t) => (
          <button key={t} onClick={() => setActiveTag(t)}
            className={`shrink-0 rounded-full border px-3 py-1.5 capitalize transition ${
              activeTag === t
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-primary/40"
            }`}>
            {t}
          </button>
        ))}
      </div>

      {/* Notes grid */}
      <div className="mt-4">
        {filtered.length === 0 && <EmptyState title="No notes" hint="Tap New Note to start" />}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filtered.map((n) => {
            const accent = accentFor(n.id || n.title);
            const dot = dotFor(n.id || n.title);
            const wordCount = n.content.trim().split(/\s+/).filter(Boolean).length;
            const preview = n.content.trim().slice(0, 120) + (n.content.length > 120 ? "…" : "");
            const timeAgo = n.updated_at ? formatDistanceToNow(new Date(n.updated_at), { addSuffix: true }) : "";
            return (
              <button key={n.id} onClick={() => openExisting(n)}
                className={`group relative flex flex-col gap-2.5 overflow-hidden rounded-2xl border bg-gradient-to-br p-4 text-left shadow-sm transition-all hover:shadow-md hover:scale-[1.01] active:scale-[0.99] ${accent}`}>
                {/* Decorative top strip */}
                <div className={`absolute left-0 top-0 h-1 w-full rounded-t-2xl ${dot}`} />

                <div className="flex items-start justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${dot} bg-opacity-15`}
                      style={{ background: `color-mix(in oklab, currentColor 12%, transparent)` }}>
                      <FileText className="h-3.5 w-3.5" style={{ color: "inherit" }} />
                    </div>
                    <span className="truncate text-sm font-bold leading-tight">{n.title}</span>
                  </div>
                </div>

                {preview && (
                  <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">{preview}</p>
                )}

                <div className="flex items-center justify-between gap-2">
                  {n.tags.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {n.tags.slice(0, 3).map((t) => (
                        <span key={t} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${toneFor(t)}`}>
                          {t}
                        </span>
                      ))}
                      {n.tags.length > 3 && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          +{n.tags.length - 3}
                        </span>
                      )}
                    </div>
                  ) : <div />}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {wordCount > 0 && (
                      <span className="text-[10px] text-muted-foreground/60">{wordCount}w</span>
                    )}
                    <div className="flex items-center gap-0.5 text-[10px] text-muted-foreground/60">
                      <Clock className="h-2.5 w-2.5" />
                      <span>{timeAgo}</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {editingNote && (
        <NoteEditor note={editingNote} isNew={isNew} onSave={save} onClose={closeEditor} onDelete={() => remove(editingNote.id)} />
      )}
    </div>
  );
}

function NoteEditor({ note, isNew, onSave, onClose, onDelete }: {
  note: Note; isNew: boolean; onSave: (n: Note) => void; onClose: () => void; onDelete: () => void;
}) {
  const [draft, setDraft] = useState<Note>(note);
  const [tagInput, setTagInput] = useState("");

  const addTag = (raw: string) => {
    const t = raw.trim().toLowerCase();
    if (!t || draft.tags.includes(t)) { setTagInput(""); return; }
    setDraft((d) => ({ ...d, tags: [...d.tags, t] }));
    setTagInput("");
  };

  const removeTag = (t: string) => setDraft((d) => ({ ...d, tags: d.tags.filter((x) => x !== t) }));

  const handleSave = () => {
    const pending = tagInput.trim().toLowerCase();
    const finalTags = pending && !draft.tags.includes(pending) ? [...draft.tags, pending] : draft.tags;
    onSave({ ...draft, tags: finalTags });
  };

  const wordCount = draft.content.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-2xl rounded-t-3xl border bg-card shadow-glow sm:rounded-3xl overflow-hidden">
        {/* Header */}
        <div className="border-b bg-gradient-to-r from-primary/5 via-transparent to-transparent px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <FileText className="h-4 w-4" />
              </div>
              <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="flex-1 bg-transparent text-lg font-bold outline-none placeholder:text-muted-foreground/50"
                placeholder="Note title" />
            </div>
            <button onClick={onClose} className="shrink-0 rounded-lg p-1.5 hover:bg-accent"><X className="h-4 w-4" /></button>
          </div>
          {!isNew && note.updated_at && (
            <div className="mt-1.5 flex items-center gap-1 pl-10 text-[11px] text-muted-foreground/60">
              <Clock className="h-3 w-3" />
              <span>Last edited {formatDistanceToNow(new Date(note.updated_at), { addSuffix: true })}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Content area */}
          <div className="relative">
            <textarea value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              rows={10} placeholder="Write your thoughts…"
              className="w-full resize-none rounded-2xl border bg-background/60 p-4 text-sm leading-relaxed outline-none focus:border-primary focus:bg-background transition-colors" />
            {wordCount > 0 && (
              <div className="absolute bottom-2 right-3 text-[10px] text-muted-foreground/40 pointer-events-none">
                {wordCount} words
              </div>
            )}
          </div>

          {/* Tags section */}
          <div className="rounded-2xl border bg-accent/20 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <TagIcon className="h-3 w-3" /> Tags
            </div>

            <div className="mb-2 flex flex-wrap gap-1.5">
              {BUILTIN.map((b) => {
                const has = draft.tags.includes(b);
                return (
                  <button key={b} type="button"
                    onClick={() => setDraft((d) => has ? { ...d, tags: d.tags.filter((x) => x !== b) } : { ...d, tags: [...d.tags, b] })}
                    className={`rounded-full px-2.5 py-1 text-xs capitalize font-medium transition-all ${
                      has ? `${toneFor(b)} ring-1 ring-current/30 shadow-sm` : "bg-background border text-muted-foreground hover:border-primary/40"
                    }`}>
                    {b}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {draft.tags.filter((t) => !(BUILTIN as readonly string[]).includes(t)).map((t) => (
                <span key={t} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs capitalize font-medium ${toneFor(t)}`}>
                  {t}
                  <button type="button" onClick={() => removeTag(t)} className="leading-none opacity-60 hover:opacity-100 transition-opacity">
                    ×
                  </button>
                </span>
              ))}
              <div className="flex items-center gap-1">
                <input value={tagInput} onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tagInput); }
                    if (e.key === "Backspace" && !tagInput && draft.tags.length > 0) removeTag(draft.tags[draft.tags.length - 1]);
                  }}
                  placeholder="+ add tag, press Enter"
                  className="min-w-[130px] rounded-full border bg-background px-2.5 py-1 text-xs outline-none focus:border-primary transition-colors" />
                {tagInput.trim() && (
                  <button type="button" onClick={() => addTag(tagInput)}
                    className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-sm">
                    Add
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            {!isNew && (
              <button onClick={onDelete}
                className="rounded-xl p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <div className="flex-1" />
            <button onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium hover:bg-accent transition-colors">
              Cancel
            </button>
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
