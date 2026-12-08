import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TASK_TEMPLATE } from "@/data/taskTemplate";
import { dm } from "@/lib/dates";
import { uuid } from "@/lib/ids";
import { api, useWrite } from "@/lib/queries";
import { dueFromWeeks, localToday, planTemplateImport, relLabel } from "@/lib/tasks";
import type { Task, Topic } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { inv } from "./common";

const key = (topic: string, title: string) => `${topic}\u0000${title}`;

/** Auswahl aus der Vorlage; vorhandene Titel sind ausgegraut, Themen werden per Name wiederverwendet. */
export function TemplateDialog({ open, topics, tasks, wedding, onClose }: { open: boolean; topics: Topic[]; tasks: Task[]; wedding: string; onClose: () => void }) {
  const existing = useMemo(() => new Set(tasks.map((t) => t.title.toLowerCase())), [tasks]);
  const all = useMemo(() => TASK_TEMPLATE.flatMap((g) => g.tasks.filter((t) => !existing.has(t.title.toLowerCase())).map((t) => key(g.topic, t.title))), [existing]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (open) setPicked(new Set(all));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const today = localToday();
  const known = new Set(topics.map((t) => t.name.toLowerCase()));
  const run = useWrite(
    () => {
      const plan = planTemplateImport(TASK_TEMPLATE, (tp, ti) => picked.has(key(tp, ti)), { topics, tasks }, wedding, uuid);
      return api().importTasks(plan.topics, plan.tasks);
    },
    { ok: `${picked.size} Aufgaben importiert.`, invalidate: inv },
  );
  const toggle = (ks: string[], on: boolean) => setPicked((p) => {
    const n = new Set(p);
    ks.forEach((k) => (on ? n.add(k) : n.delete(k)));
    return n;
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Vorlage: typische Aufgaben</DialogTitle>
          <DialogDescription>
            Termine sind relativ zur Hochzeit berechnet und lassen sich danach anpassen. Fehlende Themen werden angelegt, vorhandene Aufgaben übersprungen.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Button size="sm" variant="outline" onClick={() => setPicked(new Set(all))}>Alle</Button>
          <Button size="sm" variant="outline" onClick={() => setPicked(new Set())}>Keine</Button>
          <span className="text-muted-foreground">{picked.size} von {all.length} ausgewählt</span>
        </div>
        <div className="grid gap-4">
          {TASK_TEMPLATE.map((g) => {
            const ks = g.tasks.filter((t) => !existing.has(t.title.toLowerCase())).map((t) => key(g.topic, t.title));
            const on = ks.filter((k) => picked.has(k)).length;
            return (
              <fieldset key={g.topic} className="grid gap-1 rounded-xl border p-3">
                <legend className="px-1">
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={ks.length > 0 && on === ks.length}
                      ref={(el) => { if (el) el.indeterminate = on > 0 && on < ks.length; }}
                      disabled={!ks.length}
                      onChange={(e) => toggle(ks, e.target.checked)}
                    />
                    {g.topic}
                    {!known.has(g.topic.toLowerCase()) && <span className="rounded-full bg-sanddorn-tint px-2 text-xs font-medium text-sanddorn">neues Thema</span>}
                  </label>
                </legend>
                {g.tasks.map((t) => {
                  const k = key(g.topic, t.title);
                  const dup = existing.has(t.title.toLowerCase());
                  const due = t.weeks == null ? null : dueFromWeeks(wedding, t.weeks);
                  return (
                    <label key={k} className={cn("flex items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-secondary", dup && "opacity-50")}>
                      <input type="checkbox" className="size-4 accent-primary" disabled={dup} checked={!dup && picked.has(k)} onChange={(e) => toggle([k], e.target.checked)} />
                      <span className="min-w-0 flex-1">{t.title}{t.checklist?.length ? <span className="text-xs text-muted-foreground"> · {t.checklist.length} Punkte</span> : null}</span>
                      {dup ? (
                        <span className="text-xs text-muted-foreground">schon vorhanden</span>
                      ) : due ? (
                        <span className={cn("tabular shrink-0 text-xs", due < today ? "font-semibold text-bad" : "text-muted-foreground")} title={due < today ? "Liegt schon in der Vergangenheit" : undefined}>
                          {dm(due)}{due.slice(2, 4)} · {relLabel(due, wedding)}
                        </span>
                      ) : null}
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
        </div>
        <div className="sticky -bottom-4 -mx-4 flex flex-wrap items-center gap-3 border-t bg-popover px-4 py-3">
          <Button size="lg" disabled={!picked.size || run.isPending} onClick={() => run.mutate(undefined, { onSuccess: onClose })}>
            {run.isPending ? "Importiert …" : `${picked.size} Aufgaben importieren`}
          </Button>
          <span className="text-xs text-muted-foreground">Rot markierte Termine liegen schon in der Vergangenheit.</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
