import { PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { ConfirmButton } from "@/components/common/ConfirmButton";
import { UNIT_BG } from "@/components/stays/unitColors";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { uuid } from "@/lib/ids";
import { api, useWrite } from "@/lib/queries";
import { topicProgress } from "@/lib/tasks";
import type { Task, Topic } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { inv } from "./common";

export function TopicsDialog({ open, topics, tasks, onClose }: { open: boolean; topics: Topic[]; tasks: Task[]; onClose: () => void }) {
  const save = useWrite((t: Topic) => api().saveTopic(t), { invalidate: inv });
  const del = useWrite((id: string) => api().deleteTopic(id), { ok: "Thema gelöscht.", invalidate: inv });
  const [name, setName] = useState("");
  const add = (e: { preventDefault(): void }) => {
    e.preventDefault();
    const n = name.trim().slice(0, 40);
    if (!n) return;
    save.mutate(
      { id: uuid(), name: n, description: "", color: topics.length % UNIT_BG.length, order: Math.max(-1, ...topics.map((t) => t.order)) + 1 },
      { onSuccess: () => setName("") },
    );
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Themen</DialogTitle>
          <DialogDescription>Aufgaben lassen sich einem Thema zuordnen. Beim Löschen bleiben die Aufgaben erhalten, nur ohne Thema.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {topics.map((t) => <TopicRow key={t.id} topic={t} count={topicProgress(tasks, t.id).total} onSave={(x) => save.mutate(x)} onDelete={() => del.mutate(t.id)} />)}
          {!topics.length && <p className="text-sm text-muted-foreground">Noch keine Themen.</p>}
          <form onSubmit={add} className="flex gap-2 border-t pt-3">
            <Input aria-label="Neues Thema" placeholder="Neues Thema, z. B. Musik" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" variant="outline" disabled={!name.trim() || save.isPending}><PlusIcon /> Hinzufügen</Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TopicRow({ topic: t, count, onSave, onDelete }: { topic: Topic; count: number; onSave: (t: Topic) => void; onDelete: () => void }) {
  const [name, setName] = useState(t.name);
  const [desc, setDesc] = useState(t.description);
  useEffect(() => setName(t.name), [t.name]);
  useEffect(() => setDesc(t.description), [t.description]);
  const commitName = () => {
    const n = name.trim().slice(0, 40);
    if (n && n !== t.name) onSave({ ...t, name: n });
    else setName(t.name);
  };
  const commitDesc = () => {
    const d = desc.trim().slice(0, 1000);
    if (d !== t.description) onSave({ ...t, description: d });
  };
  return (
    <div className="grid gap-2 border-t pt-3 first:border-0 first:pt-0">
      <div className="flex items-center gap-2">
        <Input aria-label="Name des Themas" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} onBlur={commitName} onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()} />
        <ConfirmButton variant="ghost" onConfirm={onDelete}>Löschen</ConfirmButton>
      </div>
      <Textarea aria-label={`Beschreibung für ${t.name}`} placeholder="Beschreibung (optional)" rows={2} maxLength={1000} value={desc} onChange={(e) => setDesc(e.target.value)} onBlur={commitDesc} />
      <div className="flex items-center gap-1.5" role="radiogroup" aria-label={`Farbe für ${t.name}`}>
        {UNIT_BG.map((bg, i) => (
          <button
            key={bg}
            type="button"
            role="radio"
            aria-checked={t.color === i}
            aria-label={`Farbe ${i + 1}`}
            onClick={() => t.color !== i && onSave({ ...t, color: i })}
            className={cn("size-6 rounded-full ring-offset-2 ring-offset-background aria-checked:ring-2 aria-checked:ring-foreground", bg)}
          />
        ))}
        <span className="ml-auto text-xs text-muted-foreground">{count} {count === 1 ? "Aufgabe" : "Aufgaben"}</span>
      </div>
    </div>
  );
}
