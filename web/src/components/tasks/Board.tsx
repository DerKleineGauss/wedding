import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, closestCorners, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarIcon, GripVerticalIcon, HourglassIcon, ListChecksIcon, PaperclipIcon, PlusIcon, UsersIcon } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { dm } from "@/lib/dates";
import { STATUSES, checklistProgress, groupByStatus, isOverdue, localToday, orderBetween, relLabel } from "@/lib/tasks";
import type { Task, TaskStatus, Topic } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { AssigneeBadge, TopicBadge } from "./common";

export type Move = { id: string; status: TaskStatus; order: number };

type Cols = Record<TaskStatus, string[]>;
const isCol = (id: string): id is TaskStatus => STATUSES.some((s) => s.id === id);
const colOf = (id: string, c: Cols): TaskStatus | null => (isCol(id) ? id : STATUSES.find((s) => c[s.id].includes(id))?.id ?? null);

/** Fügt id vor `over` ein (oder ans Ende, wenn over die Spalte selbst ist). */
function insertAt(list: string[], id: string, over: string): string[] {
  const out = list.filter((x) => x !== id);
  const i = isCol(over) ? -1 : out.indexOf(over);
  out.splice(i < 0 ? out.length : i, 0, id);
  return out;
}

type Props = {
  tasks: Task[];
  topics: Topic[];
  /** Anzahl Anhänge pro Aufgabe */
  fileCounts: Map<string, number>;
  wedding: string;
  onMove: (m: Move[]) => void;
  onStatus: (id: string, s: TaskStatus) => void;
  onOpen: (t: Task) => void;
  onAdd: (s: TaskStatus) => void;
};

/**
 * Kanban mit Sortierung: Karten lassen sich zwischen Spalten und innerhalb einer Spalte verschieben.
 * Während des Ziehens hält `cols` die Vorschau; beim Loslassen wird aus den Nachbarn eine neue Position berechnet.
 * Bei aktivem Filter sind die Nachbarn die sichtbaren Karten; die Gesamtreihenfolge bleibt trotzdem stimmig.
 */
export function Board({ tasks, topics, fileCounts, wedding, onMove, onStatus, onOpen, onAdd }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const base = useMemo(() => groupByStatus(tasks), [tasks]);
  const [cols, setCols] = useState<Cols | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const view = cols ?? base;
  const dragged = active ? byId.get(active) : undefined;
  const today = localToday();

  const onDragOver = ({ active: a, over }: DragOverEvent) => {
    if (!over) return;
    const id = String(a.id), o = String(over.id);
    setCols((c) => {
      if (!c) return c;
      const from = colOf(id, c), to = colOf(o, c);
      if (!from || !to || from === to) return c;
      return { ...c, [from]: c[from].filter((x) => x !== id), [to]: insertAt(c[to], id, o) };
    });
  };

  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    const c = cols ?? base;
    setActive(null);
    setCols(null);
    const id = String(a.id);
    const t = byId.get(id);
    if (!over || !t) return;
    const o = String(over.id);
    const to = colOf(o, c);
    if (!to) return;
    let list = c[to];
    if (!list.includes(id)) list = insertAt(list, id, o);
    else if (!isCol(o) && o !== id) list = arrayMove(list, list.indexOf(id), list.indexOf(o));
    const i = list.indexOf(id);
    const prev = byId.get(list[i - 1])?.order;
    const next = byId.get(list[i + 1])?.order;
    if (t.status === to && (prev == null || prev < t.order) && (next == null || t.order < next)) return; // Platz unverändert
    if (prev != null && next != null && !(prev < next)) {
      // Gleichstand der Nachbarn: Spalte einmal neu durchnummerieren
      onMove(list.map((x, k) => ({ id: x, status: to, order: k })));
      return;
    }
    onMove([{ id, status: to, order: orderBetween(prev, next) }]);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(e) => { setActive(String(e.active.id)); setCols(base); }}
      onDragCancel={() => { setActive(null); setCols(null); }}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
    >
      {/* Mobil: Spalten nebeneinander zum Wischen; ab md: drei Spalten */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
        {STATUSES.map((s) => (
          <Column key={s.id} id={s.id} title={s.label} items={view[s.id]} onAdd={() => onAdd(s.id)}>
            {view[s.id].map((tid) => {
              const t = byId.get(tid);
              return t ? <TaskCard key={tid} task={t} topics={topics} files={fileCounts.get(tid) ?? 0} today={today} wedding={wedding} onOpen={onOpen} onStatus={onStatus} /> : null;
            })}
          </Column>
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged ? <CardFace task={dragged} topics={topics} files={fileCounts.get(dragged.id) ?? 0} today={today} wedding={wedding} lifted /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({ id, title, items, onAdd, children }: { id: TaskStatus; title: string; items: string[]; onAdd: () => void; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section
      ref={setNodeRef}
      aria-label={title}
      className={cn(
        "grid w-[85vw] max-w-sm shrink-0 snap-start content-start gap-2 rounded-2xl border-2 border-transparent bg-secondary/70 p-3 transition-colors md:w-auto md:max-w-none",
        isOver && "border-sanddorn bg-sanddorn-tint",
      )}
    >
      <header className="flex items-center justify-between gap-2 px-1">
        <h3 className="font-semibold">{title} <span className="tabular ml-1 text-sm font-normal text-muted-foreground">{items.length}</span></h3>
        <Button size="icon" variant="ghost" className="size-8" onClick={onAdd} aria-label={`Aufgabe in „${title}“ anlegen`}><PlusIcon /></Button>
      </header>
      <SortableContext id={id} items={items} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
      {!items.length && <p className="px-1 py-6 text-center text-[13px] text-muted-foreground">Hierher ziehen</p>}
    </section>
  );
}

type CardProps = { task: Task; topics: Topic[]; files: number; today: string; wedding: string; onOpen?: (t: Task) => void; onStatus?: (id: string, s: TaskStatus) => void };

function TaskCard(p: CardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.task.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn(isDragging && "opacity-40")}>
      <CardFace {...p} handle={{ ...listeners, ...attributes }} />
    </div>
  );
}

function CardFace({ task: t, topics, files, today, wedding, onOpen, onStatus, handle, lifted }: CardProps & { handle?: Record<string, unknown>; lifted?: boolean }) {
  const overdue = isOverdue(t, today);
  const cl = checklistProgress(t.checklist);
  return (
    <div className={cn("flex items-stretch gap-1 rounded-xl border bg-card shadow-soft", lifted && "rotate-1 shadow-lg ring-2 ring-sanddorn", t.status === "done" && "opacity-75")}>
      <button
        type="button"
        className="flex w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-l-xl text-muted-foreground hover:bg-secondary active:cursor-grabbing"
        aria-label={`${t.title} verschieben`}
        {...handle}
      >
        <GripVerticalIcon className="size-4" />
      </button>
      <div className="grid min-w-0 flex-1 gap-1.5 py-2 pr-2">
        <button type="button" className="text-left text-sm font-semibold hover:underline" onClick={() => onOpen?.(t)}>
          <span className={cn(t.status === "done" && "line-through decoration-muted-foreground")}>{t.title}</span>
        </button>
        {t.description && <p className="line-clamp-2 text-xs text-muted-foreground">{t.description}</p>}
        {t.waitingFor && t.status !== "done" && (
          <p className="flex items-center gap-1 rounded-md bg-warn-tint px-1.5 py-0.5 text-xs font-medium text-warn">
            <HourglassIcon className="size-3 shrink-0" /> <span className="truncate">Wartet auf {t.waitingFor}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <TopicBadge topic={topics.find((x) => x.id === t.topicId)} />
          {t.due && (
            <span
              className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 tabular", overdue ? "bg-bad-tint font-semibold text-bad" : "bg-secondary text-muted-foreground")}
              title={relLabel(t.due, wedding)}
            >
              <CalendarIcon className="size-3" /> {dm(t.due)}{t.due.slice(0, 4) !== today.slice(0, 4) ? t.due.slice(2, 4) : ""}
            </span>
          )}
          {cl.total > 0 && (
            <span className={cn("inline-flex items-center gap-1 tabular", cl.done === cl.total ? "text-ok" : "text-muted-foreground")} title="Checkliste">
              <ListChecksIcon className="size-3" /> {cl.done}/{cl.total}
            </span>
          )}
          {files > 0 && (
            <span className="inline-flex items-center gap-1 tabular text-muted-foreground" title={files === 1 ? "1 Anhang" : `${files} Anhänge`}>
              <PaperclipIcon className="size-3" /> {files}
            </span>
          )}
          {t.helpers.length > 0 && (
            <span className="inline-flex min-w-0 items-center gap-1 text-muted-foreground" title={`Mithelfer: ${t.helpers.join(", ")}`}>
              <UsersIcon className="size-3 shrink-0" />
              <span className="truncate">{t.helpers.length <= 2 ? t.helpers.join(", ") : `${t.helpers[0]} +${t.helpers.length - 1}`}</span>
            </span>
          )}
          <AssigneeBadge assignee={t.assignee} className="ml-auto" />
        </div>
        {/* Spalte ohne Ziehen wechseln, z. B. auf dem Handy */}
        {onStatus && (
          <select className="w-full rounded-md border bg-background px-1.5 py-1 text-xs md:hidden" value={t.status} aria-label={`Status von ${t.title}`} onChange={(e) => onStatus(t.id, e.target.value as TaskStatus)}>
            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        )}
      </div>
    </div>
  );
}
