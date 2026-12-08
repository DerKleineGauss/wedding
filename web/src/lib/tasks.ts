import { DAY, fd, okDate, pd } from "./dates";
import type { Assignee, ChecklistItem, Task, TaskInput, TaskStatus, Topic } from "./api/types";

export const STATUSES: { id: TaskStatus; label: string }[] = [
  { id: "open", label: "Offen" },
  { id: "doing", label: "In Arbeit" },
  { id: "done", label: "Erledigt" },
];

export const ASSIGNEES: { id: Assignee; label: string }[] = [
  { id: "matschi", label: "Matschi" },
  { id: "schlumpfine", label: "Schlumpfine" },
  { id: "beide", label: "Beide" },
];

export const assigneeLabel = (a: Assignee | null) => ASSIGNEES.find((x) => x.id === a)?.label ?? "Niemand";

/** "alle" | Person | "none" (ohne Zuständigkeit) */
export type AssigneeFilter = "alle" | "matschi" | "schlumpfine" | "none";
/** "alle" | Themen-ID | "none" (ohne Thema) */
export type TopicFilter = string;

export type TaskFilter = { assignee: AssigneeFilter; topic: TopicFilter; q?: string; waiting?: boolean };

export function filterTasks(tasks: Task[], f: TaskFilter): Task[] {
  return tasks.filter((t) => {
    if (f.waiting && !t.waitingFor) return false;
    if (f.q && !matchesSearch(t, f.q)) return false;
    if (f.assignee === "none" && t.assignee) return false;
    // "Beide" zählt für jede der beiden Personen mit.
    if ((f.assignee === "matschi" || f.assignee === "schlumpfine") && t.assignee !== f.assignee && t.assignee !== "beide") return false;
    if (f.topic === "none" && t.topicId) return false;
    if (f.topic !== "alle" && f.topic !== "none" && t.topicId !== f.topic) return false;
    return true;
  });
}

/** Manuelle Reihenfolge, bei Gleichstand nach Anlage. */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => a.order - b.order || (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
}

/** IDs pro Spalte in Anzeigereihenfolge. */
export function groupByStatus(tasks: Task[]): Record<TaskStatus, string[]> {
  const out: Record<TaskStatus, string[]> = { open: [], doing: [], done: [] };
  for (const t of sortTasks(tasks)) out[t.status].push(t.id);
  return out;
}

/** Position zwischen zwei Nachbarn (Fractional Index); fehlt einer, wird um 1 erweitert. */
export function orderBetween(prev?: number, next?: number): number {
  if (prev == null && next == null) return 0;
  if (prev == null) return next! - 1;
  if (next == null) return prev + 1;
  return (prev + next) / 2;
}

/** Ende einer Spalte, z. B. für neue Aufgaben oder Statuswechsel per Auswahlfeld. */
export function endOrder(tasks: Task[], status: TaskStatus, exceptId?: string): number {
  const os = tasks.filter((t) => t.status === status && t.id !== exceptId).map((t) => t.order);
  return os.length ? Math.max(...os) + 1 : 0;
}

/** today als YYYY-MM-DD (lokaler Kalendertag). */
export const isOverdue = (t: Task, today: string) => !!t.due && t.status !== "done" && t.due < today;

export function localToday(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function topicProgress(tasks: Task[], topicId: string): { done: number; total: number } {
  const mine = tasks.filter((t) => t.topicId === topicId);
  return { done: mine.filter((t) => t.status === "done").length, total: mine.length };
}

/** Name zur Mithelfer-Liste hinzufügen (getrimmt, ohne Dubletten unabhängig von Groß-/Kleinschreibung, max. 20). */
export function addHelper(list: string[], name: string): string[] {
  const n = name.trim().replace(/\s+/g, " ").slice(0, 40);
  if (!n || list.length >= 20 || list.some((x) => x.toLowerCase() === n.toLowerCase())) return list;
  return [...list, n];
}

/** Alle bisher genannten Mithelfer, alphabetisch, für Vorschläge. */
export function knownHelpers(tasks: Task[]): string[] {
  const seen = new Map<string, string>();
  for (const t of tasks) for (const h of t.helpers) if (!seen.has(h.toLowerCase())) seen.set(h.toLowerCase(), h);
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "de"));
}

/** Alle Wörter müssen irgendwo vorkommen: Titel, Beschreibung, Mithelfer, Checkliste, Wartet-auf. */
export function matchesSearch(t: Task, q: string): boolean {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [t.title, t.description, t.waitingFor, ...t.helpers, ...t.checklist.map((c) => c.text)].join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

export const checklistProgress = (items: ChecklistItem[]) => ({ done: items.filter((c) => c.done).length, total: items.length });

/* ------------------------------------------------------------------ Geld */

/** "1.234,50", "1234.5", "80 €" → Zahl; "" → null; Unsinn → NaN. */
export function parseEuro(s: string): number | null {
  let x = s.replace(/[€\s]/g, "");
  if (!x) return null;
  if (x.includes(",")) x = x.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, ""); // 1.500 = Tausenderpunkt
  if (!/^\d+(\.\d{1,2})?$/.test(x)) return NaN;
  return Math.round(Number(x) * 100) / 100;
}

const fmtEur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
export const euro = (n: number) => fmtEur.format(n);
/** Für Eingabefelder: 1234.5 → "1234,50" */
export const euroInput = (n: number | null) => (n == null ? "" : n % 1 ? n.toFixed(2).replace(".", ",") : String(n));

export type BudgetRow = { topicId: string | null; name: string; color: number | null; planned: number; actual: number; count: number };

/** Summen pro Thema (Reihenfolge der Themen, "Ohne Thema" zuletzt), nur Zeilen mit Kosten. */
export function budgetRows(tasks: Task[], topics: Topic[]): { rows: BudgetRow[]; planned: number; actual: number } {
  const rows: BudgetRow[] = [...topics.map((t) => ({ topicId: t.id as string | null, name: t.name, color: t.color as number | null })), { topicId: null, name: "Ohne Thema", color: null }]
    .map((r) => {
      const mine = tasks.filter((t) => (t.topicId ?? null) === r.topicId && (t.costPlanned != null || t.costActual != null));
      return { ...r, planned: sum(mine.map((t) => t.costPlanned ?? 0)), actual: sum(mine.map((t) => t.costActual ?? 0)), count: mine.length };
    })
    .filter((r) => r.count > 0);
  return { rows, planned: sum(rows.map((r) => r.planned)), actual: sum(rows.map((r) => r.actual)) };
}
const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

/* ------------------------------------------------------------- Mithelfer */

export function helperOverview(tasks: Task[]): { name: string; tasks: Task[] }[] {
  const by = new Map<string, { name: string; tasks: Task[] }>();
  for (const t of sortTasks(tasks))
    for (const h of t.helpers) {
      const k = h.toLowerCase();
      if (!by.has(k)) by.set(k, { name: h, tasks: [] });
      by.get(k)!.tasks.push(t);
    }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/* ------------------------------------------------------ Relative Termine */

/** Ganze Wochen vor der Hochzeit (negativ = danach). */
export const weeksBefore = (due: string, wedding: string) => Math.round((pd(wedding) - pd(due)) / (7 * DAY));
export const dueFromWeeks = (wedding: string, weeks: number) => fd(pd(wedding) - weeks * 7 * DAY);

export function relLabel(due: string, wedding: string): string {
  const days = Math.round((pd(wedding) - pd(due)) / DAY);
  if (days >= 0 && days < 7) return "Hochzeitswoche";
  if (days < 0 && days > -7) return "direkt danach";
  const w = weeksBefore(due, wedding);
  return w > 0 ? `${w} Wo. vorher` : `${-w} Wo. danach`;
}

export type MonthGroup = { key: string; tasks: Task[] };

/** Zeitplan: Überfälliges zuerst, dann pro Monat (auch Erledigtes), dann ohne Datum. */
export function scheduleGroups(tasks: Task[], today: string): { overdue: Task[]; months: MonthGroup[]; undated: Task[] } {
  const dated = tasks.filter((t) => t.due && okDate(t.due)).sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : a.order - b.order));
  const overdue = dated.filter((t) => isOverdue(t, today));
  const months: MonthGroup[] = [];
  for (const t of dated) {
    if (isOverdue(t, today)) continue;
    const key = t.due!.slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, tasks: [] });
    months.at(-1)!.tasks.push(t);
  }
  return { overdue, months, undated: sortTasks(tasks.filter((t) => !t.due)) };
}

/* --------------------------------------------------------------- Vorlage */

export type TemplateTask = { title: string; weeks: number | null; description?: string; checklist?: string[] };
export type TemplateTopic = { topic: string; description?: string; tasks: TemplateTask[] };

/**
 * Plant den Import ausgewählter Vorlagen-Aufgaben: Themen werden per Name (ohne Groß-/Kleinschreibung) wiederverwendet
 * oder neu angelegt; Aufgaben mit schon vorhandenem Titel werden übersprungen. Neue Aufgaben landen am Ende von "Offen".
 */
export function planTemplateImport(
  template: TemplateTopic[], pick: (topic: string, title: string) => boolean, existing: { topics: Topic[]; tasks: Task[] },
  wedding: string, newId: () => string,
): { topics: Topic[]; tasks: TaskInput[] } {
  const topicByName = new Map(existing.topics.map((t) => [t.name.toLowerCase(), t]));
  const titles = new Set(existing.tasks.map((t) => t.title.toLowerCase()));
  const newTopics: Topic[] = [];
  const out: TaskInput[] = [];
  let order = endOrder(existing.tasks, "open");
  let topicOrder = Math.max(-1, ...existing.topics.map((t) => t.order)) + 1;
  for (const g of template) {
    const chosen = g.tasks.filter((t) => pick(g.topic, t.title) && !titles.has(t.title.toLowerCase()));
    if (!chosen.length) continue;
    let topic = topicByName.get(g.topic.toLowerCase());
    if (!topic) {
      topic = { id: newId(), name: g.topic, description: g.description ?? "", color: (existing.topics.length + newTopics.length) % 7, order: topicOrder++ };
      newTopics.push(topic);
      topicByName.set(g.topic.toLowerCase(), topic);
    }
    for (const t of chosen) {
      titles.add(t.title.toLowerCase());
      out.push({
        id: newId(), title: t.title, description: t.description ?? "", status: "open", topicId: topic.id, assignee: null,
        due: t.weeks == null ? null : dueFromWeeks(wedding, t.weeks), helpers: [],
        checklist: (t.checklist ?? []).map((text) => ({ id: newId(), text, done: false })),
        costPlanned: null, costActual: null, waitingFor: "", order: order++,
      });
    }
  }
  return { topics: newTopics, tasks: out };
}

/* ---------------------------------------------------------- Anhänge */

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_FILES_PER_TASK = 20;

/** Storage-Schlüssel vertragen nur einfache Zeichen: Umlaute umschreiben, Rest durch "_" ersetzen. */
export function safeFileName(name: string): string {
  const s = name
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w.-]+/g, "_").replace(/_+/g, "_").replace(/^[._]+/, "");
  return (s || "datei").slice(-100);
}

const fmtSize = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${fmtSize.format(n / 1024)} KB`;
  return `${fmtSize.format(n / 1024 / 1024)} MB`;
}

/** Bilder, die Browser direkt anzeigen (HEIC z. B. nicht). */
export const isPreviewable = (mime: string) => /^image\/(jpeg|png|webp|gif|avif|svg\+xml)$/.test(mime);

/** Welche Dateien hochgeladen werden dürfen; der Rest mit Grund. */
export function checkUploads(files: { name: string; size: number }[], existing: number): { ok: number[]; rejected: string[] } {
  const ok: number[] = [], rejected: string[] = [];
  files.forEach((f, i) => {
    if (f.size > MAX_FILE_BYTES) rejected.push(`${f.name}: größer als 25 MB`);
    else if (existing + ok.length >= MAX_FILES_PER_TASK) rejected.push(`${f.name}: höchstens ${MAX_FILES_PER_TASK} Anhänge pro Aufgabe`);
    else ok.push(i);
  });
  return { ok, rejected };
}
