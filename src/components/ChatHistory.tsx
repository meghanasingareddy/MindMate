import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Download, History, Pin, PinOff, Plus, Search, Trash2 } from "lucide-react";
import {
  conversationToMarkdown,
  deleteConversation,
  loadConversations,
  renameConversation,
  setConversationPinned,
  todayKey,
  type Conversation,
} from "@/lib/storage";

interface ChatHistoryProps {
  onOpenConversation: (id: string) => void;
  onStartNewChat: () => void;
  refreshKey: number;
}

const groupLabel = (iso: string): string => {
  const date = new Date(iso);
  const keyHistoryDay = todayKey(date);
  const today = todayKey();
  const yesterday = todayKey(new Date(Date.now() - 86400000));
  if (keyHistoryDay === today) return "Today";
  if (keyHistoryDay === yesterday) return "Yesterday";
  const diffDays = (Date.now() - date.getTime()) / 86400000;
  if (diffDays < 7) return "This week";
  return "Older";
};

const downloadText = (filename: string, text: string, type: string) => {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export const ChatHistory = ({ onOpenConversation, onStartNewChat, refreshKey }: ChatHistoryProps) => {
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [search, setSearch] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const reload = () => setConversations(loadConversations());

  const filtered = useMemo(() => {
    void refreshKey;
    const q = search.trim().toLowerCase();
    const list = loadConversations();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q)),
    );
  }, [search, refreshKey, conversations.length]);

  const groups = useMemo(() => {
    const order = ["Today", "Yesterday", "This week", "Older"];
    const map = new Map<string, Conversation[]>();
    for (const c of filtered) {
      const g = groupLabel(c.updatedAt);
      const list = map.get(g) ?? [];
      list.push(c);
      map.set(g, list);
    }
    return order
      .map((label) => ({ label, items: map.get(label) ?? [] }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  const saveRename = (id: string) => {
    const title = draftTitle.trim();
    if (!title) return;
    renameConversation(id, title);
    setRenamingId(null);
    reload();
    toast.success("Conversation renamed.");
  };

  const remove = (id: string) => {
    deleteConversation(id);
    setConfirmDeleteId(null);
    reload();
    toast.success("Conversation deleted.");
  };

  const exportOne = (conv: Conversation) => {
    const safe = conv.title.replace(/[^a-z0-9-_ ]/gi, "").trim().slice(0, 60) || "conversation";
    downloadText(`${safe}.md`, conversationToMarkdown(conv), "text/markdown");
    toast.success("Conversation exported as Markdown.");
  };

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <div className="container mx-auto max-w-4xl space-y-6 px-4 py-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Chat history</h1>
            <p className="mt-1 text-muted-foreground">
              Your saved conversations, on this device. Pin, rename, export or delete any of them.
            </p>
          </div>
          <Button onClick={onStartNewChat}>
            <Plus className="mr-2 h-4 w-4" /> New conversation
          </Button>
        </header>

        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations…"
            aria-label="Search conversations"
          />
        </div>

        {filtered.length === 0 ? (
          <Card className="border-0 bg-card/60 p-10 text-center shadow-soft">
            <History className="mx-auto mb-3 h-9 w-9 text-primary" />
            <p className="text-muted-foreground">
              {conversations.length === 0
                ? "No saved conversations yet. Start a chat and it will be saved here (unless you turn off chat history in Profile)."
                : "No conversations match your search."}
            </p>
          </Card>
        ) : (
          groups.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {group.label}
              </h2>
              <div className="space-y-2">
                {group.items.map((conv) => (
                  <Card key={conv.id} className="border-0 bg-card/80 px-4 py-3 shadow-soft">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-0 flex-1">
                        {renamingId === conv.id ? (
                          <div className="flex gap-2">
                            <Input
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveRename(conv.id);
                                if (e.key === "Escape") setRenamingId(null);
                              }}
                              aria-label="New conversation title"
                              autoFocus
                            />
                            <Button size="sm" onClick={() => saveRename(conv.id)}>Save</Button>
                            <Button size="sm" variant="ghost" onClick={() => setRenamingId(null)}>Cancel</Button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="block max-w-full truncate text-left font-medium text-foreground hover:text-primary"
                              onClick={() => onOpenConversation(conv.id)}
                              title={conv.title}
                            >
                              {conv.pinned && <Pin className="mr-1.5 inline h-4 w-4 text-primary" aria-label="Pinned" />}
                              {conv.title}
                            </button>
                            <p className="text-xs text-muted-foreground">
                              {conv.messages.length} message{conv.messages.length === 1 ? "" : "s"} ·{" "}
                              {new Date(conv.updatedAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </>
                        )}
                      </div>
                      {renamingId !== conv.id && (
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost" size="sm" className="h-8 w-8 p-0"
                            onClick={() => { setConversationPinned(conv.id, !conv.pinned); reload(); }}
                            aria-label={conv.pinned ? "Unpin conversation" : "Pin conversation"}
                            title={conv.pinned ? "Unpin" : "Pin"}
                          >
                            {conv.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            onClick={() => { setRenamingId(conv.id); setDraftTitle(conv.title); }}
                          >
                            Rename
                          </Button>
                          <Button
                            variant="ghost" size="sm" className="h-8 w-8 p-0"
                            onClick={() => exportOne(conv)}
                            aria-label="Export conversation"
                            title="Export (.md)"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          {confirmDeleteId === conv.id ? (
                            <>
                              <Button variant="destructive" size="sm" onClick={() => remove(conv.id)}>Delete?</Button>
                              <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>Keep</Button>
                            </>
                          ) : (
                            <Button
                              variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                              onClick={() => setConfirmDeleteId(conv.id)}
                              aria-label="Delete conversation"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => onOpenConversation(conv.id)}>
                            Open
                          </Button>
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
};
