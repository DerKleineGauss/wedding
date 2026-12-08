import { createClient } from "@supabase/supabase-js";
import { uuid } from "../ids";
import { safeFileName } from "../tasks";
import type { Api, Guest, Passenger, Ride, Stay, Task, TaskFile, TaskInput, Topic, Unit } from "./types";

type Row = Record<string, any>;

const mapStay = (r: Row): Stay => ({
  id: r.id, name: r.name, persons: r.persons, from: r.from_date, to: r.to_date, note: r.note ?? "", manual: !!r.manual,
});
const mapUnit = (r: Row): Unit => ({
  id: r.id, name: r.name, group: r.grp ?? "", beds: r.beds, max: r.max_beds, note: r.note ?? "",
  order: r.ord ?? 0, blocked: r.blocked ?? [], asOf: r.as_of ?? "",
});
const unitRow = (u: Unit) => ({
  id: u.id, name: u.name, grp: u.group, beds: u.beds, max_beds: u.max, note: u.note, ord: u.order, blocked: u.blocked, as_of: u.asOf,
});
const mapRide = (r: Row): Ride => ({
  id: r.id, kind: r.kind, name: r.name, origin: r.origin, direction: r.direction, dayOut: r.day_out, dayBack: r.day_back,
  timeNote: r.time_note ?? "", seats: r.seats, contact: r.contact ?? "", note: r.note ?? "", updatedAt: r.updated_at,
});
const mapPassenger = (r: Row): Passenger => ({
  id: r.id, rideId: r.ride_id, name: r.name, persons: r.persons, contact: r.contact ?? "", note: r.note ?? "",
});
const mapTopic = (r: Row): Topic => ({ id: r.id, name: r.name, description: r.description ?? "", color: r.color ?? 0, order: r.ord ?? 0 });
const mapTask = (r: Row): Task => ({
  id: r.id, title: r.title, description: r.description ?? "", status: r.status, topicId: r.topic_id,
  assignee: r.assignee, due: r.due, helpers: r.helpers ?? [], checklist: r.checklist ?? [],
  costPlanned: r.cost_planned == null ? null : Number(r.cost_planned), costActual: r.cost_actual == null ? null : Number(r.cost_actual),
  waitingFor: r.waiting_for ?? "", order: r.ord ?? 0, createdAt: r.created_at,
});

const topicRow = (t: Topic) => ({ id: t.id, name: t.name, description: t.description, color: t.color, ord: t.order });
const taskRow = (t: TaskInput) => ({
  id: t.id, title: t.title, description: t.description, status: t.status, topic_id: t.topicId,
  assignee: t.assignee, due: t.due, helpers: t.helpers, checklist: t.checklist,
  cost_planned: t.costPlanned, cost_actual: t.costActual, waiting_for: t.waitingFor, ord: t.order, updated_at: new Date().toISOString(),
});

const mapFile = (r: Row): TaskFile => ({ id: r.id, taskId: r.task_id, name: r.name, path: r.path, size: Number(r.size), mime: r.mime ?? "", createdAt: r.created_at });
const BUCKET = "task-files";

const mapGuest = (r: Row): Guest => ({ id: r.id, name: r.name, age: r.age, side: r.side, note: r.note ?? "", invited: !!r.invited, createdAt: r.created_at });

/** PostgrestError ist kein Error; für Toasts und Logs vereinheitlichen. */
class DbError extends Error {
  code?: string;
  constructor(e: { message?: string; code?: string; details?: string }) {
    super(e.message || e.details || "DB-Fehler");
    this.code = e.code;
  }
}
function chk<T>(r: { data: T | null; error: any }): T {
  if (r.error) throw new DbError(r.error);
  return r.data as T;
}

export function makeSupabaseApi(rawUrl: string, key: string): Api {
  const url = rawUrl.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });

  return {
    demo: false,
    async hasSession() {
      const { data } = await sb.auth.getSession();
      return !!data.session;
    },
    async isAdmin() {
      const r = await sb.rpc("is_admin");
      return !r.error && !!r.data;
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new DbError(error);
    },
    async signOut() {
      await sb.auth.signOut();
    },

    async loadPublic() {
      const [u, s, c, rel] = await Promise.all([
        sb.from("units").select("*").order("ord"),
        sb.from("stays_public").select("*"),
        sb.from("config").select("*").eq("id", 1).maybeSingle(),
        sb.from("release").select("*").eq("id", 1).maybeSingle(),
      ]);
      const cfg = chk(c) ?? ({} as Row);
      const re = chk(rel) ?? ({} as Row);
      return {
        units: chk(u).map(mapUnit),
        stays: chk(s).map(mapStay),
        config: { weddingFrom: cfg.wedding_from ?? "", weddingTo: cfg.wedding_to ?? "" },
        release: { released: !!re.released, map: re.map ?? {} },
      };
    },
    async loadPlan() {
      const rows = chk(await sb.from("assignments").select("*"));
      return Object.fromEntries(rows.map((x: Row) => [x.stay_id, x.unit_id]));
    },
    async saveStay(e) {
      chk(await sb.rpc("save_stay", { p_id: e.id, p_secret: e.secret, p_name: e.name, p_persons: e.persons, p_from: e.from, p_to: e.to, p_note: e.note }));
    },
    async deleteStay(id, secret) {
      chk(await sb.rpc("delete_stay", { p_id: id, p_secret: secret }));
    },
    async adminSaveStay(e) {
      chk(await sb.from("stays").upsert({
        id: e.id, name: e.name, persons: e.persons, from_date: e.from, to_date: e.to, note: e.note, manual: e.manual, updated_at: new Date().toISOString(),
      }));
    },
    async adminDeleteStay(id) {
      chk(await sb.from("stays").delete().eq("id", id));
    },
    async setAssignment(stayId, unitId) {
      chk(unitId
        ? await sb.from("assignments").upsert({ stay_id: stayId, unit_id: unitId })
        : await sb.from("assignments").delete().eq("stay_id", stayId));
    },
    async setRelease(released, map) {
      chk(await sb.from("release").upsert({ id: 1, released, map, at: new Date().toISOString() }));
    },
    async saveConfig(c) {
      chk(await sb.from("config").upsert({ id: 1, wedding_from: c.weddingFrom || null, wedding_to: c.weddingTo || null }));
    },
    async saveUnit(u) {
      chk(await sb.from("units").upsert(unitRow(u)));
    },
    async deleteUnit(id) {
      chk(await sb.from("units").delete().eq("id", id));
    },

    async loadRides() {
      const [r, p] = await Promise.all([
        sb.from("rides_public").select("*"),
        sb.from("ride_passengers_public").select("*").order("created_at"),
      ]);
      return { rides: chk(r).map(mapRide), passengers: chk(p).map(mapPassenger) };
    },
    async saveRide(r) {
      chk(await sb.rpc("save_ride", {
        p_id: r.id, p_secret: r.secret, p_kind: r.kind, p_name: r.name, p_origin: r.origin, p_direction: r.direction,
        p_day_out: r.dayOut, p_day_back: r.dayBack, p_time_note: r.timeNote, p_seats: r.seats, p_contact: r.contact, p_note: r.note,
      }));
    },
    async deleteRide(id, secret) {
      chk(await sb.rpc("delete_ride", { p_id: id, p_secret: secret }));
    },
    async joinRide(p) {
      chk(await sb.rpc("join_ride", {
        p_id: p.id, p_secret: p.secret, p_ride: p.rideId, p_name: p.name, p_persons: p.persons, p_contact: p.contact, p_note: p.note,
      }));
    },
    async leaveRide(id, secret) {
      chk(await sb.rpc("leave_ride", { p_id: id, p_secret: secret }));
    },
    async adminDeleteRide(id) {
      chk(await sb.from("rides").delete().eq("id", id));
    },
    async adminDeletePassenger(id) {
      chk(await sb.from("ride_passengers").delete().eq("id", id));
    },

    async loadTasks() {
      const [tp, t, f] = await Promise.all([
        sb.from("task_topics").select("*").order("ord").order("created_at"),
        sb.from("tasks").select("*").order("created_at"),
        sb.from("task_files").select("*").order("created_at"),
      ]);
      // Ohne Migration "task_files" weiter nutzbar, nur ohne Anhänge
      return { topics: chk(tp).map(mapTopic), tasks: chk(t).map(mapTask), files: f.error ? [] : (f.data ?? []).map(mapFile) };
    },
    async saveTask(t) {
      chk(await sb.from("tasks").upsert(taskRow(t)));
    },
    async importTasks(topics, tasks) {
      if (topics.length) chk(await sb.from("task_topics").upsert(topics.map(topicRow)));
      if (tasks.length) chk(await sb.from("tasks").upsert(tasks.map(taskRow)));
    },
    async moveTask(id, status, order) {
      chk(await sb.from("tasks").update({ status, ord: order, updated_at: new Date().toISOString() }).eq("id", id));
    },
    async deleteTask(id) {
      // Dateien zuerst aus dem Storage entfernen; die Zeilen in task_files löscht die DB per Cascade
      const f = await sb.from("task_files").select("path").eq("task_id", id);
      const paths = (f.data ?? []).map((r: Row) => r.path as string);
      if (paths.length) chk(await sb.storage.from(BUCKET).remove(paths));
      chk(await sb.from("tasks").delete().eq("id", id));
    },
    async uploadTaskFile(taskId, file) {
      const id = uuid();
      const path = `${taskId}/${id}-${safeFileName(file.name)}`;
      chk(await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false }));
      const r = await sb.from("task_files").insert({ id, task_id: taskId, name: file.name.slice(0, 200) || "Datei", path, size: file.size, mime: file.type });
      if (r.error) {
        await sb.storage.from(BUCKET).remove([path]);
        throw new DbError(r.error);
      }
    },
    async taskFileUrls(files) {
      if (!files.length) return {};
      const data = chk(await sb.storage.from(BUCKET).createSignedUrls(files.map((f) => f.path), 3600));
      const byPath = new Map(data.map((d) => [d.path, d.signedUrl]));
      return Object.fromEntries(files.flatMap((f) => (byPath.get(f.path) ? [[f.id, byPath.get(f.path)!]] : [])));
    },
    async deleteTaskFile(f) {
      chk(await sb.storage.from(BUCKET).remove([f.path]));
      chk(await sb.from("task_files").delete().eq("id", f.id));
    },
    async loadGuests() {
      return chk(await sb.from("guests").select("*").order("name")).map(mapGuest);
    },
    async saveGuests(gs) {
      if (!gs.length) return;
      const now = new Date().toISOString();
      chk(await sb.from("guests").upsert(gs.map((g) => ({ id: g.id, name: g.name, age: g.age, side: g.side, note: g.note, invited: g.invited, updated_at: now }))));
    },
    async deleteGuest(id) {
      chk(await sb.from("guests").delete().eq("id", id));
    },
    async saveTopic(t) {
      chk(await sb.from("task_topics").upsert(topicRow(t)));
    },
    async deleteTopic(id) {
      chk(await sb.from("task_topics").delete().eq("id", id));
    },
  };
}
