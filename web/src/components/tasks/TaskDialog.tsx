import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ConfirmButton } from "@/components/common/ConfirmButton";
import { Field } from "@/components/stays/StayForm";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { okDate } from "@/lib/dates";
import { uuid } from "@/lib/ids";
import { api, useWrite } from "@/lib/queries";
import { ASSIGNEES, STATUSES, addHelper, dueFromWeeks, endOrder, euroInput, knownHelpers, parseEuro, relLabel } from "@/lib/tasks";
import type { Assignee, ChecklistItem, Task, TaskFile, TaskInput, TaskStatus, Topic } from "@/lib/api/types";
import { Attachments, useUploadFiles } from "./Attachments";
import { inv, selectCls, type Editing } from "./common";

const euroField = z.string().refine((s) => !Number.isNaN(parseEuro(s)), "Bitte einen Betrag wie 1.250,00 eingeben.");

const taskSchema = z.object({
  title: z.string().trim().min(1, "Bitte gib einen Titel an.").max(120, "Höchstens 120 Zeichen."),
  description: z.string().trim().max(2000, "Höchstens 2000 Zeichen."),
  status: z.enum(["open", "doing", "done"]),
  topicId: z.string(),
  assignee: z.string(),
  due: z.string().refine((s) => s === "" || okDate(s), "Ungültiges Datum."),
  helpers: z.array(z.string()).max(20),
  waitingFor: z.string().trim().max(80, "Höchstens 80 Zeichen."),
  checklist: z.array(z.object({ id: z.string(), text: z.string(), done: z.boolean() })).max(50, "Höchstens 50 Punkte."),
  costPlanned: euroField,
  costActual: euroField,
});
type TaskValues = z.infer<typeof taskSchema>;

/** Schnellwahl für Fälligkeiten relativ zur Hochzeit (Wochen vorher). */
const QUICK_WEEKS = [52, 26, 12, 8, 4, 2, 1];

export function TaskDialog({ editing, tasks, topics, files, wedding, defaultTopic, onClose }: {
  editing: Editing; tasks: Task[]; topics: Topic[]; files: TaskFile[]; wedding: string; defaultTopic: string | null; onClose: () => void;
}) {
  const existing = editing && "id" in editing ? editing : null;
  const save = useWrite((t: TaskInput) => api().saveTask(t), { ok: existing ? "Aufgabe gespeichert." : "Aufgabe angelegt.", invalidate: inv });
  const del = useWrite((id: string) => api().deleteTask(id), { ok: "Aufgabe gelöscht.", invalidate: inv });
  const upload = useUploadFiles();
  // Neue Aufgabe: Dateien vormerken und nach dem Anlegen hochladen
  const [pending, setPending] = useState<File[]>([]);

  const form = useForm<TaskValues>({ resolver: zodResolver(taskSchema) });
  const { register, handleSubmit, formState, watch, setValue, reset } = form;
  useEffect(() => {
    if (!editing) return;
    setPending([]);
    reset({
      title: existing?.title ?? "",
      description: existing?.description ?? "",
      status: editing.status,
      topicId: existing ? existing.topicId ?? "" : defaultTopic ?? "",
      assignee: existing?.assignee ?? "",
      due: existing?.due ?? "",
      helpers: existing?.helpers ?? [],
      waitingFor: existing?.waitingFor ?? "",
      checklist: existing?.checklist ?? [],
      costPlanned: euroInput(existing?.costPlanned ?? null),
      costActual: euroInput(existing?.costActual ?? null),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const submit = (v: TaskValues) => {
    const id = existing?.id ?? uuid();
    // Neue Aufgabe oder Spaltenwechsel: ans Ende der Zielspalte
    const order = existing && existing.status === v.status ? existing.order : endOrder(tasks, v.status, id);
    save.mutate(
      {
        id,
        title: v.title,
        description: v.description,
        status: v.status,
        topicId: v.topicId || null,
        assignee: (v.assignee || null) as Assignee | null,
        due: v.due || null,
        helpers: v.helpers,
        waitingFor: v.waitingFor,
        checklist: v.checklist.map((c) => ({ ...c, text: c.text.trim() })).filter((c) => c.text),
        costPlanned: parseEuro(v.costPlanned),
        costActual: parseEuro(v.costActual),
        order,
      },
      {
        onSuccess: () => {
          if (pending.length) upload.mutate({ taskId: id, files: pending });
          onClose();
        },
      },
    );
  };

  const err = formState.errors;
  const set = <K extends keyof TaskValues>(k: K, v: TaskValues[K]) => setValue(k, v as never, { shouldDirty: true });
  const due = watch("due");

  return (
    <Dialog open={!!editing} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">{existing ? "Aufgabe bearbeiten" : "Neue Aufgabe"}</DialogTitle>
          <DialogDescription className="sr-only">Titel, Thema, Zuständigkeit, Fälligkeit, Checkliste und Kosten</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
          <Field label="Titel" id="t-title" error={err.title?.message}>
            <Input id="t-title" maxLength={120} autoFocus aria-invalid={!!err.title} {...register("title")} />
          </Field>
          <Field label="Beschreibung (optional)" id="t-desc" error={err.description?.message}>
            <Textarea id="t-desc" rows={3} maxLength={2000} placeholder="Notizen, Links, Kontakte" {...register("description")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Thema" id="t-topic">
              <select id="t-topic" className={selectCls} {...register("topicId")}>
                <option value="">– kein Thema –</option>
                {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
            <Field label="Fällig am (optional)" id="t-due" error={err.due?.message} hint={okDate(due) ? relLabel(due, wedding) : undefined}>
              <Input id="t-due" type="date" {...register("due")} />
            </Field>
          </div>
          <div className="-mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Vor der Hochzeit:</span>
            {QUICK_WEEKS.map((w) => {
              const d = dueFromWeeks(wedding, w);
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={due === d}
                  onClick={() => set("due", d)}
                  className="h-7 rounded-full border bg-background px-2.5 text-xs font-medium hover:border-sanddorn aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  {w >= 26 && w % 4 === 0 ? `${w / 4} Mon.` : w === 26 ? "6 Mon." : `${w} Wo.`}
                </button>
              );
            })}
            {due && <button type="button" className="h-7 px-1.5 text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={() => set("due", "")}>kein Datum</button>}
          </div>

          <Pills label="Zuständig" value={watch("assignee")} onChange={(v) => set("assignee", v)} options={[...ASSIGNEES.map((a) => ({ id: a.id as string, label: a.label })), { id: "", label: "Niemand" }]} />
          <HelpersInput value={watch("helpers") ?? []} suggestions={knownHelpers(tasks)} onChange={(v) => set("helpers", v)} />
          <Field label="Wartet auf (optional)" id="t-wait" error={err.waitingFor?.message} hint="z. B. Rückmeldung Standesamt. Wird auf der Karte hervorgehoben.">
            <Input id="t-wait" maxLength={80} {...register("waitingFor")} />
          </Field>
          <ChecklistEditor value={watch("checklist") ?? []} onChange={(v) => set("checklist", v)} />
          <Attachments taskId={existing?.id ?? null} files={existing ? files.filter((f) => f.taskId === existing.id) : []} pending={pending} onPending={setPending} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Kosten geplant (€)" id="t-cp" error={err.costPlanned?.message}>
              <Input id="t-cp" inputMode="decimal" placeholder="0" {...register("costPlanned")} />
            </Field>
            <Field label="Kosten tatsächlich (€)" id="t-ca" error={err.costActual?.message}>
              <Input id="t-ca" inputMode="decimal" placeholder="0" {...register("costActual")} />
            </Field>
          </div>
          <Pills label="Status" value={watch("status")} onChange={(v) => set("status", v as TaskStatus)} options={STATUSES} />
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button type="submit" size="lg" disabled={save.isPending}>{save.isPending ? "Speichert …" : existing ? "Speichern" : "Anlegen"}</Button>
            {existing && (
              <ConfirmButton variant="ghost" onConfirm={() => del.mutate(existing.id, { onSuccess: onClose })} armedLabel={files.some((f) => f.taskId === existing.id) ? "Mit allen Anhängen löschen?" : undefined}>Löschen</ConfirmButton>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ChecklistEditor({ value, onChange }: { value: ChecklistItem[]; onChange: (v: ChecklistItem[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const text = draft.trim().slice(0, 120);
    if (text && value.length < 50) onChange([...value, { id: uuid(), text, done: false }]);
    setDraft("");
  };
  const patch = (id: string, p: Partial<ChecklistItem>) => onChange(value.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const done = value.filter((c) => c.done).length;
  return (
    <div className="grid gap-1.5">
      <label htmlFor="t-check" className="text-[13px] font-semibold">
        Checkliste {value.length > 0 && <span className="tabular font-normal text-muted-foreground">({done}/{value.length})</span>}
      </label>
      {value.length > 0 && (
        <ul className="grid gap-1">
          {value.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={c.done} onChange={(e) => patch(c.id, { done: e.target.checked })} aria-label={`${c.text} erledigt`} />
              <input
                className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 text-sm hover:border-border focus:border-ring focus:outline-none data-[done=true]:text-muted-foreground data-[done=true]:line-through"
                data-done={c.done}
                value={c.text}
                maxLength={120}
                aria-label="Punkt bearbeiten"
                onChange={(e) => patch(c.id, { text: e.target.value })}
              />
              <button type="button" className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary" aria-label={`${c.text} entfernen`} onClick={() => onChange(value.filter((x) => x.id !== c.id))}>
                <XIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id="t-check"
          maxLength={120}
          placeholder="Neuer Punkt, mit Enter hinzufügen"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
        />
        <Button type="button" variant="outline" onClick={add} disabled={!draft.trim()}><PlusIcon /> Punkt</Button>
      </div>
    </div>
  );
}

/** Namen als Chips; Enter oder Komma fügt hinzu, Vorschläge aus bisherigen Aufgaben. */
function HelpersInput({ value, suggestions, onChange }: { value: string[]; suggestions: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const commit = () => {
    if (draft.trim()) onChange(addHelper(value, draft));
    setDraft("");
  };
  return (
    <div className="grid gap-1.5">
      <label htmlFor="t-helper" className="text-[13px] font-semibold">Mithelfer (optional)</label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((h) => (
            <li key={h} className="inline-flex h-8 items-center gap-1 rounded-full bg-secondary pr-1 pl-3 text-[13px] font-medium">
              {h}
              <button type="button" className="inline-flex size-6 items-center justify-center rounded-full hover:bg-background" aria-label={`${h} entfernen`} onClick={() => onChange(value.filter((x) => x !== h))}>
                <XIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id="t-helper"
          list="t-helper-list"
          maxLength={40}
          placeholder="Name, mit Enter hinzufügen"
          value={draft}
          disabled={value.length >= 20}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit();
            } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={commit}
        />
        <Button type="button" variant="outline" onClick={commit} disabled={!draft.trim()}><PlusIcon /> Hinzufügen</Button>
      </div>
      <datalist id="t-helper-list">
        {suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase())).map((s) => <option key={s} value={s} />)}
      </datalist>
    </div>
  );
}

function Pills({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  return (
    <div className="grid gap-1.5" role="radiogroup" aria-label={label}>
      <span className="text-[13px] font-semibold">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.id || "none"}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            onClick={() => onChange(o.id)}
            className="h-9 rounded-full border bg-background px-3.5 text-[13px] font-medium hover:border-sanddorn aria-checked:border-primary aria-checked:bg-primary aria-checked:text-primary-foreground"
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
