import { HourglassIcon, ListChecksIcon } from "lucide-react";
import { UNIT_BG } from "@/components/stays/unitColors";
import { dm, pd } from "@/lib/dates";
import { budgetRows, checklistProgress, euro, helperOverview, localToday, relLabel, scheduleGroups } from "@/lib/tasks";
import type { Task, Topic } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { AssigneeBadge, StatusBadge, TopicBadge } from "./common";

type RowProps = { topics: Topic[]; wedding: string; onOpen: (t: Task) => void };

/** Kompakte Zeile für Listen-Ansichten. */
function TaskRow({ task: t, topics, wedding, onOpen, showDue = true, overdue }: RowProps & { task: Task; showDue?: boolean; overdue?: boolean }) {
  const cl = checklistProgress(t.checklist);
  return (
    <li>
      <button type="button" onClick={() => onOpen(t)} className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-2 text-left hover:bg-secondary">
        {showDue && t.due && (
          <span className={cn("tabular w-12 shrink-0 text-xs", overdue ? "font-semibold text-bad" : "text-muted-foreground")} title={relLabel(t.due, wedding)}>{dm(t.due)}</span>
        )}
        <span className={cn("min-w-0 flex-1 text-sm font-medium", t.status === "done" && "text-muted-foreground line-through")}>{t.title}</span>
        {t.waitingFor && t.status !== "done" && <HourglassIcon className="size-3.5 text-warn" aria-label={`Wartet auf ${t.waitingFor}`} />}
        {cl.total > 0 && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular"><ListChecksIcon className="size-3" />{cl.done}/{cl.total}</span>}
        <TopicBadge topic={topics.find((x) => x.id === t.topicId)} />
        <StatusBadge status={t.status} />
        <AssigneeBadge assignee={t.assignee} />
      </button>
    </li>
  );
}

const fmtMonth = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" });

export function ScheduleView({ tasks, ...p }: RowProps & { tasks: Task[] }) {
  const today = localToday();
  const g = scheduleGroups(tasks, today);
  const weddingMonth = p.wedding.slice(0, 7);
  return (
    <div className="grid gap-4">
      {g.overdue.length > 0 && (
        <Section title="Überfällig" count={g.overdue.length} tone="bad">
          {g.overdue.map((t) => <TaskRow key={t.id} task={t} overdue {...p} />)}
        </Section>
      )}
      {g.months.map((m) => (
        <Section key={m.key} title={fmtMonth.format(pd(`${m.key}-01`))} count={m.tasks.length} tone={m.key === weddingMonth ? "wedding" : undefined}>
          {m.tasks.map((t) => <TaskRow key={t.id} task={t} {...p} />)}
        </Section>
      ))}
      {g.undated.length > 0 && (
        <Section title="Ohne Datum" count={g.undated.length}>
          {g.undated.map((t) => <TaskRow key={t.id} task={t} showDue={false} {...p} />)}
        </Section>
      )}
      {!tasks.length && <Empty />}
    </div>
  );
}

export function HelpersView({ tasks, ...p }: RowProps & { tasks: Task[] }) {
  const people = helperOverview(tasks);
  if (!people.length) return <p className="py-6 text-center text-sm text-muted-foreground">Noch keine Mithelfer eingetragen. Das geht im Dialog einer Aufgabe.</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {people.map((h) => {
        const open = h.tasks.filter((t) => t.status !== "done").length;
        return (
          <Section key={h.name} title={h.name} count={h.tasks.length} sub={open ? `${open} offen` : "alles erledigt"}>
            {h.tasks.map((t) => <TaskRow key={t.id} task={t} {...p} />)}
          </Section>
        );
      })}
    </div>
  );
}

export function BudgetView({ tasks, topics, onOpen, wedding }: RowProps & { tasks: Task[] }) {
  const b = budgetRows(tasks, topics);
  const withCost = tasks.filter((t) => t.costPlanned != null || t.costActual != null);
  if (!b.rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">Noch keine Kosten eingetragen. Das geht im Dialog einer Aufgabe.</p>;
  const diff = (r: { planned: number; actual: number }) => r.actual - r.planned;
  return (
    <div className="grid gap-4">
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="text-left text-xs tracking-wide text-muted-foreground uppercase">
            <tr className="border-b"><th className="p-3">Thema</th><th className="p-3 text-right">Geplant</th><th className="p-3 text-right">Tatsächlich</th><th className="p-3 text-right">Differenz</th></tr>
          </thead>
          <tbody>
            {b.rows.map((r) => (
              <tr key={r.topicId ?? "none"} className="border-b">
                <td className="p-3">
                  <span className="inline-flex items-center gap-2">
                    {r.color != null && <span className={cn("size-2.5 rounded-full", UNIT_BG[r.color])} />}
                    {r.name} <span className="text-xs text-muted-foreground">({r.count})</span>
                  </span>
                </td>
                <td className="tabular p-3 text-right">{euro(r.planned)}</td>
                <td className="tabular p-3 text-right">{euro(r.actual)}</td>
                <td className={cn("tabular p-3 text-right", diff(r) > 0 ? "text-bad" : "text-muted-foreground")}>{diff(r) > 0 ? "+" : ""}{euro(diff(r))}</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="p-3">Summe</td>
              <td className="tabular p-3 text-right">{euro(b.planned)}</td>
              <td className="tabular p-3 text-right">{euro(b.actual)}</td>
              <td className={cn("tabular p-3 text-right", diff(b) > 0 ? "text-bad" : "")}>{diff(b) > 0 ? "+" : ""}{euro(diff(b))}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">„Tatsächlich“ zählt nur eingetragene Beträge. Aufgaben ohne tatsächliche Kosten gehen dort mit 0 € ein.</p>
      <Section title="Aufgaben mit Kosten" count={withCost.length}>
        {withCost.map((t) => (
          <li key={t.id} className="flex items-center gap-2">
            <ul className="min-w-0 flex-1"><TaskRow task={t} topics={topics} wedding={wedding} onOpen={onOpen} showDue={false} /></ul>
            <span className="tabular w-40 shrink-0 text-right text-xs text-muted-foreground">
              {t.costPlanned != null ? euro(t.costPlanned) : "–"} / <b className="text-foreground">{t.costActual != null ? euro(t.costActual) : "–"}</b>
            </span>
          </li>
        ))}
      </Section>
    </div>
  );
}

function Section({ title, count, sub, tone, children }: { title: string; count: number; sub?: string; tone?: "bad" | "wedding"; children: React.ReactNode }) {
  return (
    <section className={cn("grid gap-1 rounded-2xl border bg-card p-3", tone === "bad" && "border-bad/40", tone === "wedding" && "border-sanddorn bg-sanddorn-tint")}>
      <h3 className={cn("flex items-baseline gap-2 px-2 font-semibold", tone === "bad" && "text-bad")}>
        {title} <span className="tabular text-sm font-normal text-muted-foreground">{count}</span>
        {tone === "wedding" && <span className="text-xs font-semibold text-sanddorn">Hochzeit</span>}
        {sub && <span className="ml-auto text-xs font-normal text-muted-foreground">{sub}</span>}
      </h3>
      <ul className="grid">{children}</ul>
    </section>
  );
}

function Empty() {
  return <p className="py-6 text-center text-sm text-muted-foreground">Keine Aufgaben für diese Filter.</p>;
}
