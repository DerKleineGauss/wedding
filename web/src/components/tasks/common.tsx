import type { ReactNode } from "react";
import { UNIT_BG } from "@/components/stays/unitColors";
import { qk } from "@/lib/queries";
import { STATUSES, assigneeLabel } from "@/lib/tasks";
import type { Assignee, Task, TaskStatus, Topic } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export const inv = [qk.tasks] as const;
export const selectCls = "h-11 w-full rounded-lg border bg-background px-3 text-sm";

/** Was der Dialog bearbeitet: bestehende Aufgabe oder neue in einer Spalte. */
export type Editing = Task | { status: TaskStatus } | null;

export function Chips({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="w-14 text-xs font-semibold text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function Chip({ active, onClick, title, children }: { active: boolean; onClick: () => void; title?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      title={title}
      className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-[13px] font-medium hover:border-sanddorn aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
    >
      {children}
    </button>
  );
}

export function TopicBadge({ topic }: { topic: Topic | undefined }) {
  if (!topic) return null;
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold text-white", UNIT_BG[topic.color])}>{topic.name}</span>;
}

const INITIALS: Record<Assignee, string> = { matschi: "M", schlumpfine: "S", beide: "M+S" };

export function AssigneeBadge({ assignee, className }: { assignee: Assignee | null; className?: string }) {
  return (
    <span
      className={cn("rounded-full px-2 py-0.5 text-xs font-bold", assignee ? "bg-primary text-primary-foreground" : "border border-dashed text-muted-foreground", className)}
      title={assigneeLabel(assignee)}
    >
      {assignee ? INITIALS[assignee] : "?"}
    </span>
  );
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", status === "done" ? "bg-ok-tint text-ok" : status === "doing" ? "bg-sanddorn-tint text-sanddorn" : "bg-secondary text-muted-foreground")}>
      {STATUSES.find((s) => s.id === status)?.label}
    </span>
  );
}
