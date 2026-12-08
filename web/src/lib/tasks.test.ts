import { describe, expect, it } from "vitest";
import type { Task } from "./api/types";
import { addHelper, budgetRows, dueFromWeeks, endOrder, helperOverview, knownHelpers, matchesSearch, parseEuro, planTemplateImport, relLabel, scheduleGroups, filterTasks, groupByStatus, isOverdue, localToday, orderBetween, sortTasks, topicProgress, safeFileName, formatBytes, checkUploads, isPreviewable } from "./tasks";

const T = (p: Partial<Task>): Task => ({
  id: p.id ?? Math.random().toString(36), title: "x", description: "", status: "open", topicId: null, assignee: null, due: null, helpers: [], checklist: [], costPlanned: null, costActual: null, waitingFor: "", order: 0,
  createdAt: "2026-12-01T00:00:00Z", ...p,
});

describe("tasks", () => {
  const list = [
    T({ id: "a", assignee: "matschi", topicId: "deko" }),
    T({ id: "b", assignee: "schlumpfine", topicId: "deko" }),
    T({ id: "c", assignee: "beide" }),
    T({ id: "d", assignee: null, topicId: "essen" }),
  ];
  const ids = (ts: Task[]) => ts.map((t) => t.id);

  it("filtert nach Person, 'Beide' zählt für beide", () => {
    expect(ids(filterTasks(list, { assignee: "matschi", topic: "alle" }))).toEqual(["a", "c"]);
    expect(ids(filterTasks(list, { assignee: "schlumpfine", topic: "alle" }))).toEqual(["b", "c"]);
    expect(ids(filterTasks(list, { assignee: "none", topic: "alle" }))).toEqual(["d"]);
  });

  it("filtert nach Thema", () => {
    expect(ids(filterTasks(list, { assignee: "alle", topic: "deko" }))).toEqual(["a", "b"]);
    expect(ids(filterTasks(list, { assignee: "alle", topic: "none" }))).toEqual(["c"]);
    expect(ids(filterTasks(list, { assignee: "matschi", topic: "deko" }))).toEqual(["a"]);
  });

  it("sortiert nach Reihenfolge, bei Gleichstand nach Anlage", () => {
    const s = sortTasks([
      T({ id: "c", order: 2 }),
      T({ id: "b2", order: 1, createdAt: "2026-12-02" }),
      T({ id: "a", order: -0.5 }),
      T({ id: "b1", order: 1, createdAt: "2026-12-01" }),
    ]);
    expect(ids(s)).toEqual(["a", "b1", "b2", "c"]);
  });

  it("gruppiert nach Spalte und rechnet Positionen", () => {
    const g = groupByStatus([T({ id: "x", status: "done", order: 1 }), T({ id: "y", order: 3 }), T({ id: "z", order: 1 })]);
    expect(g).toEqual({ open: ["z", "y"], doing: [], done: ["x"] });
    expect(orderBetween()).toBe(0);
    expect(orderBetween(undefined, 2)).toBe(1);
    expect(orderBetween(2)).toBe(3);
    expect(orderBetween(1, 2)).toBe(1.5);
    expect(endOrder([T({ id: "y", order: 3 }), T({ id: "q", order: 9, status: "done" })], "open")).toBe(4);
    expect(endOrder([T({ id: "y", order: 3 })], "doing")).toBe(0);
    expect(endOrder([T({ id: "y", order: 3 })], "open", "y")).toBe(0);
  });

  it("überfällig nur, wenn nicht erledigt", () => {
    expect(isOverdue(T({ due: "2026-12-01" }), "2026-12-08")).toBe(true);
    expect(isOverdue(T({ due: "2026-12-08" }), "2026-12-08")).toBe(false);
    expect(isOverdue(T({ due: "2026-12-01", status: "done" }), "2026-12-08")).toBe(false);
    expect(localToday(new Date(2027, 0, 5))).toBe("2027-01-05");
  });

  it("Fortschritt pro Thema", () => {
    expect(topicProgress([...list, T({ topicId: "deko", status: "done" })], "deko")).toEqual({ done: 1, total: 3 });
  });

  it("Mithelfer ohne Dubletten", () => {
    expect(addHelper(["Lea"], "  lea ")).toEqual(["Lea"]);
    expect(addHelper(["Lea"], " Tom  Weber ")).toEqual(["Lea", "Tom Weber"]);
    expect(addHelper([], "   ")).toEqual([]);
    expect(knownHelpers([T({ helpers: ["Tom", "lea"] }), T({ helpers: ["Lea", "Anna"] })])).toEqual(["Anna", "lea", "Tom"]);
  });

  it("Suche über alle Textfelder, alle Wörter müssen passen", () => {
    const t = T({ title: "Caterer anfragen", helpers: ["Lea"], checklist: [{ id: "1", text: "Angebot B", done: false }], waitingFor: "Rückruf" });
    expect(matchesSearch(t, "cater lea")).toBe(true);
    expect(matchesSearch(t, "angebot rückruf")).toBe(true);
    expect(matchesSearch(t, "cater tom")).toBe(false);
    expect(filterTasks([t, T({ waitingFor: "" })], { assignee: "alle", topic: "alle", waiting: true })).toEqual([t]);
  });

  it("Euro parsen", () => {
    expect(parseEuro("")).toBeNull();
    expect(parseEuro("1.234,50 €")).toBe(1234.5);
    expect(parseEuro("1.500")).toBe(1500);
    expect(parseEuro("80.5")).toBe(80.5);
    expect(parseEuro("abc")).toBeNaN();
  });

  it("Budget pro Thema", () => {
    const b = budgetRows(
      [T({ topicId: "e", costPlanned: 100, costActual: 80 }), T({ topicId: "e", costPlanned: 50.5 }), T({ costActual: 20 }), T({ topicId: "d" })],
      [{ id: "d", name: "Deko", description: "", color: 0, order: 0 }, { id: "e", name: "Essen", description: "", color: 1, order: 1 }],
    );
    expect(b.rows.map((r) => [r.name, r.planned, r.actual, r.count])).toEqual([["Essen", 150.5, 80, 2], ["Ohne Thema", 0, 20, 1]]);
    expect([b.planned, b.actual]).toEqual([150.5, 100]);
  });

  it("Mithelfer-Übersicht gruppiert ohne Groß-/Kleinschreibung", () => {
    const o = helperOverview([T({ id: "1", helpers: ["Lea", "Tom"] }), T({ id: "2", helpers: ["lea"] })]);
    expect(o.map((x) => [x.name, x.tasks.map((t) => t.id)])).toEqual([["Lea", ["1", "2"]], ["Tom", ["1"]]]);
  });

  it("relative Termine", () => {
    expect(dueFromWeeks("2027-08-16", 8)).toBe("2027-06-21");
    expect(relLabel("2027-06-21", "2027-08-16")).toBe("8 Wo. vorher");
    expect(relLabel("2027-08-14", "2027-08-16")).toBe("Hochzeitswoche");
    expect(relLabel("2027-09-27", "2027-08-16")).toBe("6 Wo. danach");
  });

  it("Zeitplan nach Monaten", () => {
    const g = scheduleGroups([
      T({ id: "old", due: "2026-11-01" }), T({ id: "olddone", due: "2026-11-02", status: "done" }),
      T({ id: "m1", due: "2027-03-05" }), T({ id: "m0", due: "2027-03-01" }), T({ id: "n", due: null }),
    ], "2026-12-08");
    expect(ids(g.overdue)).toEqual(["old"]);
    expect(g.months.map((m) => [m.key, ids(m.tasks)])).toEqual([["2026-11", ["olddone"]], ["2027-03", ["m0", "m1"]]]);
    expect(ids(g.undated)).toEqual(["n"]);
  });

  it("Vorlage: Themen wiederverwenden, Titel nicht doppelt", () => {
    let n = 0;
    const r = planTemplateImport(
      [{ topic: "Deko", tasks: [{ title: "Blumen", weeks: 8, checklist: ["a"] }, { title: "Vorhanden", weeks: null }] }, { topic: "Neu", tasks: [{ title: "X", weeks: null }] }],
      () => true,
      { topics: [{ id: "d", name: "deko", description: "", color: 0, order: 0 }], tasks: [T({ title: "vorhanden", order: 5 })] },
      "2027-08-16", () => `id${n++}`,
    );
    expect(r.topics.map((t) => t.name)).toEqual(["Neu"]);
    expect(r.tasks.map((t) => [t.title, t.topicId, t.due, t.order, t.checklist.length])).toEqual([
      ["Blumen", "d", "2027-06-21", 6, 1],
      ["X", r.topics[0].id, null, 7, 0],
    ]);
  });
});

describe("Anhänge", () => {
  it("macht Dateinamen storage-tauglich", () => {
    expect(safeFileName("Angebot Größe (final) ä.pdf")).toBe("Angebot_Groesse_final_ae.pdf");
    expect(safeFileName("Café Menü.jpg")).toBe("Cafe_Menue.jpg");
    expect(safeFileName("..//")).toBe("datei");
    expect(safeFileName("../x.png")).toBe("x.png");
  });
  it("formatiert Größen und prüft Limits", () => {
    expect([formatBytes(500), formatBytes(2048), formatBytes(1.5 * 1024 * 1024)]).toEqual(["500 B", "2 KB", "1,5 MB"]);
    const r = checkUploads([{ name: "a", size: 10 }, { name: "b", size: 30 * 1024 * 1024 }, { name: "c", size: 1 }, { name: "d", size: 1 }], 18);
    expect(r.ok).toEqual([0, 2]);
    expect(r.rejected).toHaveLength(2);
    expect(isPreviewable("image/png") && !isPreviewable("image/heic") && !isPreviewable("application/pdf")).toBe(true);
  });
});
