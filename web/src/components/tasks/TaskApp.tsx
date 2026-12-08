import { HourglassIcon, LibraryBigIcon, LogOutIcon, PlusIcon, SearchIcon, Settings2Icon, XIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AdminGate, logout } from "@/components/admin/Login";
import { Providers } from "@/components/common/Providers";
import { UNIT_BG } from "@/components/stays/unitColors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { okDate } from "@/lib/dates";
import { api, qk, queryClient, usePublic, useTasks, useWrite } from "@/lib/queries";
import { ASSIGNEES, endOrder, filterTasks, topicProgress, type AssigneeFilter } from "@/lib/tasks";
import type { TaskData } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { Board, type Move } from "./Board";
import { Chip, Chips, inv, type Editing } from "./common";
import { TaskDialog } from "./TaskDialog";
import { TemplateDialog } from "./TemplateDialog";
import { TopicsDialog } from "./TopicsDialog";
import { BudgetView, HelpersView, ScheduleView } from "./Views";

/** Fallback, falls in den Einstellungen kein Hochzeitsdatum gepflegt ist. */
const WEDDING_FALLBACK = "2027-08-16";

export default function TaskIsland() {
  return (
    <Providers>
      <AdminGate><Tasks /></AdminGate>
    </Providers>
  );
}

function Tasks() {
  const q = useTasks(true);
  const pub = usePublic();
  const wf = pub.data?.config.weddingFrom;
  const wedding = okDate(wf) ? wf : WEDDING_FALLBACK;
  const topics = q.data?.topics ?? [];
  const tasks = q.data?.tasks ?? [];
  const files = q.data?.files ?? [];
  const fileCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of files) m.set(f.taskId, (m.get(f.taskId) ?? 0) + 1);
    return m;
  }, [files]);

  const [who, setWho] = useState<AssigneeFilter>("alle");
  const [topic, setTopic] = useState("alle");
  const [search, setSearch] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [dialog, setDialog] = useState<"topics" | "template" | null>(null);

  // Gelöschtes Thema nicht als Filter hängen lassen
  useEffect(() => {
    if (topic !== "alle" && topic !== "none" && q.data && !topics.some((t) => t.id === topic)) setTopic("alle");
  }, [q.data, topic, topics]);

  const move = useWrite((m: Move) => api().moveTask(m.id, m.status, m.order), { invalidate: inv });
  const onMove = (moves: Move[]) => {
    // Optimistisch: Board reagiert sofort, Server-Stand kommt per Invalidate nach.
    const by = new Map(moves.map((m) => [m.id, m]));
    queryClient.setQueryData<TaskData>(qk.tasks, (d) => d && {
      ...d,
      tasks: d.tasks.map((t) => (by.has(t.id) ? { ...t, status: by.get(t.id)!.status, order: by.get(t.id)!.order } : t)),
    });
    moves.forEach((m) => move.mutate(m));
  };

  const visible = useMemo(() => filterTasks(tasks, { assignee: who, topic, q: search, waiting }), [tasks, who, topic, search, waiting]);
  const activeTopic = topics.find((t) => t.id === topic);
  const waitingCount = tasks.filter((t) => t.waitingFor && t.status !== "done").length;

  if (q.isPending) return <p className="text-muted-foreground">Wird geladen …</p>;
  if (q.isError) return <p className="text-bad">Aufgaben konnten nicht geladen werden. Ist die Migration „tasks“ in Supabase ausgeführt?</p>;

  const open = tasks.filter((t) => t.status !== "done").length;
  const filtered = visible.length !== tasks.length;
  const rowProps = { topics, wedding, onOpen: setEditing };

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {open} offen · {tasks.length - open} erledigt{filtered && ` · ${visible.length} angezeigt`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setEditing({ status: "open" })}><PlusIcon /> Aufgabe</Button>
          <Button variant="outline" onClick={() => setDialog("template")}><LibraryBigIcon /> Vorlage</Button>
          <Button variant="ghost" onClick={logout}><LogOutIcon /> Abmelden</Button>
        </div>
      </div>

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-sm">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label="Aufgaben durchsuchen" placeholder="Suchen: Titel, Notizen, Mithelfer …" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Chip active={waiting} onClick={() => setWaiting(!waiting)}>
            <HourglassIcon className="size-3.5" /> Wartet <span className="tabular text-xs opacity-70">{waitingCount}</span>
          </Chip>
          {filtered && (
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-[13px] font-medium text-muted-foreground hover:text-foreground"
              onClick={() => { setWho("alle"); setTopic("alle"); setSearch(""); setWaiting(false); }}
            >
              <XIcon className="size-3.5" /> Filter zurücksetzen
            </button>
          )}
        </div>
        <Chips label="Wer">
          {([["alle", "Alle"], ...ASSIGNEES.filter((a) => a.id !== "beide").map((a) => [a.id, a.label]), ["none", "Niemand"]] as [AssigneeFilter, string][]).map(([id, label]) => (
            <Chip key={id} active={who === id} onClick={() => setWho(id)}>{label}</Chip>
          ))}
        </Chips>
        <Chips label="Thema">
          <Chip active={topic === "alle"} onClick={() => setTopic("alle")}>Alle</Chip>
          {topics.map((t) => {
            const p = topicProgress(tasks, t.id);
            return (
              <Chip key={t.id} active={topic === t.id} onClick={() => setTopic(topic === t.id ? "alle" : t.id)} title={t.description || undefined}>
                <span className={cn("size-2.5 rounded-full", UNIT_BG[t.color])} />
                {t.name}
                <span className="tabular text-xs opacity-70">{p.done}/{p.total}</span>
              </Chip>
            );
          })}
          <Chip active={topic === "none"} onClick={() => setTopic("none")}>Ohne Thema</Chip>
          <button type="button" className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-[13px] font-medium text-muted-foreground hover:text-foreground" onClick={() => setDialog("topics")}>
            <Settings2Icon className="size-3.5" /> Themen bearbeiten
          </button>
        </Chips>
      </div>

      {activeTopic?.description && (
        <div className="flex gap-3 rounded-2xl border bg-card p-4 text-sm">
          <span className={cn("mt-1 size-3 shrink-0 rounded-full", UNIT_BG[activeTopic.color])} />
          <div className="grid gap-1">
            <b>{activeTopic.name}</b>
            <p className="whitespace-pre-line text-muted-foreground">{activeTopic.description}</p>
          </div>
        </div>
      )}

      <Tabs defaultValue="board">
        <TabsList className="flex-wrap">
          <TabsTrigger value="board">Board</TabsTrigger>
          <TabsTrigger value="schedule">Zeitplan</TabsTrigger>
          <TabsTrigger value="helpers">Mithelfer</TabsTrigger>
          <TabsTrigger value="budget">Budget</TabsTrigger>
        </TabsList>
        <TabsContent value="board" className="pt-3">
          <Board
            tasks={visible}
            topics={topics}
            fileCounts={fileCounts}
            wedding={wedding}
            onMove={onMove}
            onStatus={(id, status) => onMove([{ id, status, order: endOrder(tasks, status, id) }])}
            onOpen={setEditing}
            onAdd={(status) => setEditing({ status })}
          />
        </TabsContent>
        <TabsContent value="schedule" className="pt-3"><ScheduleView tasks={visible} {...rowProps} /></TabsContent>
        <TabsContent value="helpers" className="pt-3"><HelpersView tasks={visible} {...rowProps} /></TabsContent>
        <TabsContent value="budget" className="pt-3"><BudgetView tasks={visible} {...rowProps} /></TabsContent>
      </Tabs>

      <TaskDialog editing={editing} tasks={tasks} topics={topics} files={files} wedding={wedding} defaultTopic={activeTopic?.id ?? null} onClose={() => setEditing(null)} />
      <TopicsDialog open={dialog === "topics"} topics={topics} tasks={tasks} onClose={() => setDialog(null)} />
      <TemplateDialog open={dialog === "template"} topics={topics} tasks={tasks} wedding={wedding} onClose={() => setDialog(null)} />
    </div>
  );
}
