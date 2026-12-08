import { newSecret, uuid } from "../ids";
import type { Api, Guest, Passenger, PlanMap, Release, Ride, Stay, Task, TaskData, TaskFile, Topic, Unit, WeddingConfig } from "./types";

/** Vorschau ohne Supabase: alles in localStorage dieses Browsers. Gleiche Regeln wie die RPCs. */
const KEY = "rugenhof.demo.v2";
/** Demo speichert Dateien im localStorage (ca. 5 MB gesamt) */
const DEMO_FILE_MAX = 1_000_000;

type DemoDb = {
  units: Unit[];
  stays: (Stay & { secret: string })[];
  plan: PlanMap;
  config: WeddingConfig;
  release: Release;
  rides: (Ride & { secret: string })[];
  passengers: (Passenger & { secret: string })[];
  topics: Topic[];
  tasks: Task[];
  files: TaskFile[];
  /** Demo: Dateiinhalt als Data-URL pro Anhang (localStorage, daher klein halten) */
  fileData: Record<string, string>;
  guests: Guest[];
};

function seedGuests(): Guest[] {
  const now = new Date().toISOString();
  const G = (name: string, age: Guest["age"], side: Guest["side"], note = "", invited = false): Guest => ({ id: uuid(), name, age, side, note, invited, createdAt: now });
  return [G("Beispiel: Oma Inge", "adult", "schlumpfine", "kommt mit Rollator", true), G("Beispiel: Jonas", "adult", "matschi"), G("Beispiel: Mia", "child", "beide"), G("Beispiel: Paul", "baby", "beide")];
}

function seedTasks(): TaskData {
  const now = new Date().toISOString();
  const deko: Topic = { id: uuid(), name: "Deko", description: "Farben: Sanddorn und Salbei. Alles, was auf die Tische kommt.", color: 4, order: 0 };
  const essen: Topic = { id: uuid(), name: "Essen & Trinken", description: "", color: 5, order: 1 };
  let n = 0;
  const T = (title: string, status: Task["status"], topic: Topic | null, assignee: Task["assignee"], due: string | null, description = "", helpers: string[] = [], extra: Partial<Task> = {}): Task =>
    ({ id: uuid(), title, description, status, topicId: topic?.id ?? null, assignee, due, helpers, checklist: [], costPlanned: null, costActual: null, waitingFor: "", order: n++, createdAt: now, ...extra });
  return {
    files: [],
    topics: [deko, essen],
    tasks: [
      T("Beispiel: Tischdeko ausprobieren", "open", deko, "schlumpfine", "2027-05-01", "Probetisch mit Feldblumen", ["Oma Inge", "Lea"]),
      T("Beispiel: Caterer anfragen", "doing", essen, "matschi", "2026-12-01", "", [], {
        waitingFor: "Angebot Caterer B", costPlanned: 4500,
        checklist: [{ id: "c1", text: "Angebot A", done: true }, { id: "c2", text: "Angebot B", done: false }, { id: "c3", text: "Angebot C", done: false }],
      }),
      T("Beispiel: Getränkeliste", "open", essen, "beide", null),
      T("Beispiel: Save-the-Date verschicken", "done", null, null, null),
    ],
  };
}

const U = (id: string, name: string, group: string, beds: number, max: number, order: number, blocked: string[]): Unit =>
  ({ id, name, group, beds, max, note: "", order, blocked, asOf: "11.11.2026" });
const S = (name: string, persons: number, from: string, to: string, note = "") =>
  ({ id: uuid(), secret: newSecret(), name, persons, from, to, note, manual: true });

function seed(): DemoDb {
  const hecht = ["2027-07-29/2027-08-01", "2027-08-02/2027-08-06", "2027-08-20/2027-08-26"];
  const barsch = ["2027-07-29/2027-08-07", "2027-08-26/2027-08-29"];
  const offer: Ride & { secret: string } = {
    id: uuid(), secret: newSecret(), kind: "offer", name: "Beispiel: Jonas", origin: "Berlin-Friedrichshain", direction: "beide",
    dayOut: "2027-08-15", dayBack: "2027-08-18", timeNote: "ab 10 Uhr", seats: 3, contact: "0170 1234567", note: "Kombi, viel Platz für Gepäck",
    updatedAt: new Date().toISOString(),
  };
  return {
    units: [
      U("lutt-hecht", "Lütt Hecht", "Haus Hecht", 3, 5, 0, hecht),
      U("groot-hecht", "Groot Hecht", "Haus Hecht", 10, 14, 1, hecht),
      U("flussbarsch", "Flussbarsch", "Haus Barsch", 6, 8, 2, barsch),
      U("boddenbarsch", "Boddenbarsch", "Haus Barsch", 7, 9, 3, barsch),
      U("ploetz", "Haus Plötz", "Ganzes Haus", 10, 16, 4, ["2027-07-29/2027-08-07", "2027-08-19/2027-08-22", "2027-08-27/2027-08-29"]),
      U("boddenkieker", "FeWo Boddenkieker", "Ferienwohnung", 4, 6, 5, ["2027-07-29/2027-08-07"]),
    ],
    stays: [
      S("Beispiel: Familie Weber", 4, "2027-08-14", "2027-08-19", "Beispieleintrag"),
      S("Beispiel: Anna und Tom", 2, "2027-08-15", "2027-08-18"),
      S("Beispiel: Freundesgruppe", 6, "2027-08-16", "2027-08-18"),
      S("Beispiel: Oma Inge", 1, "2027-08-12", "2027-08-20", "Beispieleintrag"),
    ],
    plan: {},
    config: { weddingFrom: "2027-08-16", weddingTo: "2027-08-18" },
    release: { released: false, map: {} },
    rides: [
      offer,
      { id: uuid(), secret: newSecret(), kind: "request", name: "Beispiel: Lea", origin: "Hamburg Hbf", direction: "hin", dayOut: "2027-08-16", dayBack: null,
        timeNote: "vormittags", seats: 1, contact: "lea@example.org", note: "", updatedAt: new Date().toISOString() },
    ],
    passengers: [{ id: uuid(), secret: newSecret(), rideId: offer.id, name: "Beispiel: Mia", persons: 1, contact: "", note: "" }],
    ...seedTasks(),
    fileData: {},
    guests: seedGuests(),
  };
}

const clone = <T,>(x: T): T => structuredClone(x);
const strip = <T extends { secret: string }>({ secret: _s, ...rest }: T) => rest;
const forbidden = () => Promise.reject(new Error("forbidden"));

export function makeDemoApi(): Api {
  let db: DemoDb;
  try {
    db = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    db = null as unknown as DemoDb;
  }
  if (!db?.units || !db.rides) db = seed();
  if (!db.tasks || !db.topics) Object.assign(db, seedTasks());
  if (!db.guests) db.guests = seedGuests();
  // Ältere Demo-Stände ohne Reihenfolge/Beschreibung
  db.tasks.forEach((t, i) => { t.order ??= i; t.helpers ??= []; t.checklist ??= []; t.costPlanned ??= null; t.costActual ??= null; t.waitingFor ??= ""; });
  db.topics.forEach((t) => { t.description ??= ""; });
  db.files ??= [];
  db.fileData ??= {};
  db.guests.forEach((g) => { g.invited ??= false; });
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* privat/voll */ }
  };
  const done = async () => { persist(); };
  // Anmeldung gilt pro Tab (sessionStorage), damit sie Seitenwechsel übersteht.
  const ADMIN = "rugenhof.demo.admin";
  const admin = () => { try { return sessionStorage.getItem(ADMIN) === "1"; } catch { return false; } };
  const setAdmin = (v: boolean) => {
    try { if (v) sessionStorage.setItem(ADMIN, "1"); else sessionStorage.removeItem(ADMIN); } catch { /* privat */ }
  };

  return {
    demo: true,
    hasSession: async () => admin(),
    isAdmin: async () => admin(),
    signIn: async () => setAdmin(true),
    signOut: async () => setAdmin(false),

    loadPublic: async () => clone({ units: db.units, stays: db.stays.map(strip), config: db.config, release: db.release }),
    loadPlan: async () => clone(db.plan),
    saveStay(e) {
      const ex = db.stays.find((s) => s.id === e.id);
      if (ex) {
        if (ex.secret !== e.secret) return forbidden();
        Object.assign(ex, { name: e.name, persons: e.persons, from: e.from, to: e.to, note: e.note });
      } else db.stays.push({ ...e, manual: false });
      return done();
    },
    deleteStay(id, secret) {
      const ex = db.stays.find((s) => s.id === id);
      if (!ex || ex.secret !== secret) return forbidden();
      db.stays = db.stays.filter((s) => s.id !== id);
      delete db.plan[id];
      return done();
    },
    adminSaveStay(e) {
      const ex = db.stays.find((s) => s.id === e.id);
      if (ex) Object.assign(ex, e);
      else db.stays.push({ ...e, secret: newSecret() });
      return done();
    },
    adminDeleteStay(id) {
      db.stays = db.stays.filter((s) => s.id !== id);
      delete db.plan[id];
      return done();
    },
    setAssignment(stayId, unitId) {
      if (unitId) db.plan[stayId] = unitId;
      else delete db.plan[stayId];
      return done();
    },
    setRelease(released, map) {
      db.release = { released, map: clone(map) };
      return done();
    },
    saveConfig(c) {
      db.config = clone(c);
      return done();
    },
    saveUnit(u) {
      const i = db.units.findIndex((x) => x.id === u.id);
      if (i >= 0) db.units[i] = clone(u);
      else db.units.push(clone(u));
      db.units.sort((a, b) => a.order - b.order);
      return done();
    },
    deleteUnit(id) {
      db.units = db.units.filter((u) => u.id !== id);
      for (const k of Object.keys(db.plan)) if (db.plan[k] === id) delete db.plan[k];
      return done();
    },

    loadRides: async () => clone({ rides: db.rides.map(strip), passengers: db.passengers.map(strip) }),
    saveRide(r) {
      const ex = db.rides.find((x) => x.id === r.id);
      const taken = db.passengers.filter((p) => p.rideId === r.id).reduce((a, p) => a + p.persons, 0);
      if (ex) {
        if (ex.secret !== r.secret) return forbidden();
        if (r.kind === "offer" && r.seats < taken) return Promise.reject(new Error("seats below passengers"));
        Object.assign(ex, r, { updatedAt: new Date().toISOString() });
        if (r.kind === "request") db.passengers = db.passengers.filter((p) => p.rideId !== r.id);
      } else db.rides.push({ ...r, updatedAt: new Date().toISOString() });
      return done();
    },
    deleteRide(id, secret) {
      const ex = db.rides.find((x) => x.id === id);
      if (!ex || ex.secret !== secret) return forbidden();
      db.rides = db.rides.filter((x) => x.id !== id);
      db.passengers = db.passengers.filter((p) => p.rideId !== id);
      return done();
    },
    joinRide(p) {
      const ride = db.rides.find((x) => x.id === p.rideId);
      if (!ride || ride.kind !== "offer") return Promise.reject(new Error("ride not found"));
      const taken = db.passengers.filter((x) => x.rideId === p.rideId && x.id !== p.id).reduce((a, x) => a + x.persons, 0);
      if (taken + p.persons > ride.seats) return Promise.reject(new Error("ride full"));
      const ex = db.passengers.find((x) => x.id === p.id);
      if (ex) {
        if (ex.secret !== p.secret) return forbidden();
        Object.assign(ex, p);
      } else db.passengers.push(clone(p));
      return done();
    },
    leaveRide(id, secret) {
      const ex = db.passengers.find((x) => x.id === id);
      if (!ex || ex.secret !== secret) return forbidden();
      db.passengers = db.passengers.filter((x) => x.id !== id);
      return done();
    },
    adminDeleteRide(id) {
      db.rides = db.rides.filter((x) => x.id !== id);
      db.passengers = db.passengers.filter((p) => p.rideId !== id);
      return done();
    },
    adminDeletePassenger(id) {
      db.passengers = db.passengers.filter((x) => x.id !== id);
      return done();
    },

    loadTasks: async () => {
      if (!admin()) throw new Error("permission denied");
      return clone({ topics: [...db.topics].sort((a, b) => a.order - b.order), tasks: db.tasks, files: db.files });
    },
    saveTask(t) {
      const ex = db.tasks.find((x) => x.id === t.id);
      if (ex) Object.assign(ex, clone(t));
      else db.tasks.push({ ...clone(t), createdAt: new Date().toISOString() });
      return done();
    },
    moveTask(id, status, order) {
      const ex = db.tasks.find((x) => x.id === id);
      if (ex) Object.assign(ex, { status, order });
      return done();
    },
    deleteTask(id) {
      db.tasks = db.tasks.filter((x) => x.id !== id);
      for (const f of db.files.filter((x) => x.taskId === id)) delete db.fileData[f.id];
      db.files = db.files.filter((x) => x.taskId !== id);
      return done();
    },
    async uploadTaskFile(taskId, file) {
      if (file.size > DEMO_FILE_MAX) throw new Error("demo file too large");
      const data = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej(r.error);
        r.readAsDataURL(file);
      });
      const id = uuid();
      db.files.push({ id, taskId, name: file.name || "Datei", path: `${taskId}/${id}`, size: file.size, mime: file.type, createdAt: new Date().toISOString() });
      db.fileData[id] = data;
      try {
        localStorage.setItem(KEY, JSON.stringify(db));
      } catch {
        db.files = db.files.filter((x) => x.id !== id);
        delete db.fileData[id];
        throw new Error("demo file too large");
      }
    },
    async taskFileUrls(files) {
      // Blob-URLs statt Data-URLs: lassen sich in neuem Tab öffnen
      const out: Record<string, string> = {};
      for (const f of files) {
        const d = db.fileData[f.id];
        if (d) out[f.id] = URL.createObjectURL(await (await fetch(d)).blob());
      }
      return out;
    },
    deleteTaskFile(f) {
      db.files = db.files.filter((x) => x.id !== f.id);
      delete db.fileData[f.id];
      return done();
    },
    importTasks(topics, tasks) {
      db.topics.push(...clone(topics));
      const now = new Date().toISOString();
      db.tasks.push(...clone(tasks).map((t) => ({ ...t, createdAt: now })));
      return done();
    },
    loadGuests: async () => {
      if (!admin()) throw new Error("permission denied");
      return clone(db.guests);
    },
    saveGuests(gs) {
      const now = new Date().toISOString();
      for (const g of gs) {
        const ex = db.guests.find((x) => x.id === g.id);
        if (ex) Object.assign(ex, clone(g));
        else db.guests.push({ ...clone(g), createdAt: now });
      }
      return done();
    },
    deleteGuest(id) {
      db.guests = db.guests.filter((x) => x.id !== id);
      return done();
    },
    saveTopic(t) {
      const i = db.topics.findIndex((x) => x.id === t.id);
      if (i >= 0) db.topics[i] = clone(t);
      else db.topics.push(clone(t));
      return done();
    },
    deleteTopic(id) {
      db.topics = db.topics.filter((x) => x.id !== id);
      for (const t of db.tasks) if (t.topicId === id) t.topicId = null;
      return done();
    },
  };
}
