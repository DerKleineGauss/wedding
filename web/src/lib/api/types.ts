export type Unit = {
  id: string;
  name: string;
  group: string;
  beds: number;
  max: number;
  note: string;
  order: number;
  /** "YYYY-MM-DD/YYYY-MM-DD" (Abreisetag exklusiv), Fremdbuchungen laut rugenhof.de */
  blocked: string[];
  asOf: string;
};

export type Stay = {
  id: string;
  name: string;
  persons: number;
  from: string;
  to: string;
  note: string;
  manual: boolean;
};

export type WeddingConfig = { weddingFrom: string; weddingTo: string };
/** stay_id → unit_id */
export type PlanMap = Record<string, string>;
export type Release = { released: boolean; map: PlanMap };

export type PublicData = {
  units: Unit[];
  stays: Stay[];
  config: WeddingConfig;
  release: Release;
};

export type StayInput = Omit<Stay, "manual"> & { secret: string };
export type AdminStayInput = Omit<Stay, "manual"> & { manual: boolean };

export type RideKind = "offer" | "request";
export type Direction = "hin" | "rueck" | "beide";

export type Ride = {
  id: string;
  kind: RideKind;
  name: string;
  origin: string;
  direction: Direction;
  dayOut: string | null;
  dayBack: string | null;
  timeNote: string;
  /** offer: Plätze für Mitfahrende; request: gesuchte Plätze */
  seats: number;
  contact: string;
  note: string;
  updatedAt: string;
};

export type Passenger = {
  id: string;
  rideId: string;
  name: string;
  persons: number;
  contact: string;
  note: string;
};

export type RideData = { rides: Ride[]; passengers: Passenger[] };
export type RideInput = Omit<Ride, "updatedAt"> & { secret: string };
export type PassengerInput = Passenger & { secret: string };

export type ChecklistItem = { id: string; text: string; done: boolean };

export type TaskStatus = "open" | "doing" | "done";
export type Assignee = "matschi" | "schlumpfine" | "beide";

/** Parent einer Aufgabe. color = Index in die Hausfarben u0–u6. */
export type Topic = { id: string; name: string; description: string; color: number; order: number };

export type Task = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  topicId: string | null;
  assignee: Assignee | null;
  due: string | null;
  /** Mithelfer, freie Namen */
  helpers: string[];
  checklist: ChecklistItem[];
  /** EUR, null = keine Angabe */
  costPlanned: number | null;
  costActual: number | null;
  /** Leer = wartet auf nichts */
  waitingFor: string;
  /** Reihenfolge innerhalb der Spalte (aufsteigend, Fractional Index). */
  order: number;
  createdAt: string;
};

/** Dateianhang einer Aufgabe (Datei im privaten Storage-Bucket, path = Schlüssel dort). */
export type TaskFile = { id: string; taskId: string; name: string; path: string; size: number; mime: string; createdAt: string };

export type TaskData = { topics: Topic[]; tasks: Task[]; files: TaskFile[] };
export type TaskInput = Omit<Task, "createdAt">;

/** Kleinkind = "baby" */
export type AgeGroup = "adult" | "child" | "baby";

export type Guest = {
  id: string;
  name: string;
  age: AgeGroup;
  /** Wessen Gast (gleiche Werte wie Zuständigkeit bei Aufgaben) */
  side: Assignee;
  note: string;
  /** Einladung verschickt */
  invited: boolean;
  createdAt: string;
};
export type GuestInput = Omit<Guest, "createdAt">;

export interface Api {
  readonly demo: boolean;
  hasSession(): Promise<boolean>;
  isAdmin(): Promise<boolean>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;

  loadPublic(): Promise<PublicData>;
  loadPlan(): Promise<PlanMap>;
  saveStay(e: StayInput): Promise<void>;
  deleteStay(id: string, secret: string): Promise<void>;
  adminSaveStay(e: AdminStayInput): Promise<void>;
  adminDeleteStay(id: string): Promise<void>;
  setAssignment(stayId: string, unitId: string | null): Promise<void>;
  setRelease(released: boolean, map: PlanMap): Promise<void>;
  saveConfig(c: WeddingConfig): Promise<void>;
  saveUnit(u: Unit): Promise<void>;
  deleteUnit(id: string): Promise<void>;

  loadRides(): Promise<RideData>;
  saveRide(r: RideInput): Promise<void>;
  deleteRide(id: string, secret: string): Promise<void>;
  joinRide(p: PassengerInput): Promise<void>;
  leaveRide(id: string, secret: string): Promise<void>;
  adminDeleteRide(id: string): Promise<void>;
  adminDeletePassenger(id: string): Promise<void>;

  /** Nur Admins (RLS). */
  loadTasks(): Promise<TaskData>;
  saveTask(t: TaskInput): Promise<void>;
  /** Spalte und/oder Position ändern. */
  moveTask(id: string, status: TaskStatus, order: number): Promise<void>;
  deleteTask(id: string): Promise<void>;
  saveTopic(t: Topic): Promise<void>;
  /** Mehrere neue Themen und Aufgaben in einem Rutsch (Vorlage). */
  importTasks(topics: Topic[], tasks: TaskInput[]): Promise<void>;
  /** Anhänge: Hochladen, kurzlebige URLs (id → URL), Löschen. */
  uploadTaskFile(taskId: string, file: File): Promise<void>;
  taskFileUrls(files: TaskFile[]): Promise<Record<string, string>>;
  deleteTaskFile(f: TaskFile): Promise<void>;

  /** Gästeliste, nur Admins (RLS). */
  loadGuests(): Promise<Guest[]>;
  saveGuests(g: GuestInput[]): Promise<void>;
  deleteGuest(id: string): Promise<void>;
  deleteTopic(id: string): Promise<void>;
}
