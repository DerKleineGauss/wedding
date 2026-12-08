import type { AgeGroup, Assignee, Guest } from "./api/types";

export const AGES: { id: AgeGroup; label: string; short: string }[] = [
  { id: "adult", label: "Erwachsen", short: "E" },
  { id: "child", label: "Kind", short: "K" },
  { id: "baby", label: "Kleinkind", short: "B" },
];
export const SIDES: { id: Assignee; label: string }[] = [
  { id: "matschi", label: "Matschi" },
  { id: "schlumpfine", label: "Schlumpfine" },
  { id: "beide", label: "Beide" },
];
export const ageLabel = (a: AgeGroup) => AGES.find((x) => x.id === a)!.label;
export const sideLabel = (s: Assignee) => SIDES.find((x) => x.id === s)!.label;

export type InviteFilter = "alle" | "ja" | "nein";
export type GuestFilter = { side: Assignee | "alle"; age: AgeGroup | "alle"; q: string; invited?: InviteFilter };
export type GuestSort = "name" | "side" | "age";

export function filterGuests(gs: Guest[], f: GuestFilter): Guest[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  return gs.filter((g) => {
    if (f.side !== "alle" && g.side !== f.side) return false;
    if (f.age !== "alle" && g.age !== f.age) return false;
    if (f.invited && f.invited !== "alle" && g.invited !== (f.invited === "ja")) return false;
    const hay = `${g.name} ${g.note}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

const byName = (a: Guest, b: Guest) => a.name.localeCompare(b.name, "de");
const rank = <T,>(list: { id: T }[], v: T) => list.findIndex((x) => x.id === v);

export function sortGuests(gs: Guest[], by: GuestSort): Guest[] {
  return [...gs].sort((a, b) =>
    (by === "side" ? rank(SIDES, a.side) - rank(SIDES, b.side) : by === "age" ? rank(AGES, a.age) - rank(AGES, b.age) : 0) || byName(a, b),
  );
}

export type GuestCounts = { total: number; invited: number; age: Record<AgeGroup, number>; side: Record<Assignee, number> };

export function countGuests(gs: Guest[]): GuestCounts {
  const c: GuestCounts = { total: gs.length, invited: 0, age: { adult: 0, child: 0, baby: 0 }, side: { matschi: 0, schlumpfine: 0, beide: 0 } };
  for (const g of gs) {
    c.age[g.age]++;
    c.side[g.side]++;
    if (g.invited) c.invited++;
  }
  return c;
}

/* -------------------------------------------------------------- Import */

export type ParsedGuest = { name: string; age: AgeGroup; side: Assignee; sideGiven: boolean; duplicate: boolean };

const SIDE_TOKENS: Record<string, Assignee> = {
  m: "matschi", matschi: "matschi",
  s: "schlumpfine", schlumpfine: "schlumpfine", steffi: "schlumpfine", stefanie: "schlumpfine",
  b: "beide", beide: "beide", mb: "beide", ms: "beide", sm: "beide",
};
const AGE_TOKENS: Record<string, AgeGroup> = { k: "child", kind: "child", b: "baby", baby: "baby", kk: "baby", kleinkind: "baby", e: "adult" };

/**
 * Eine Zeile pro Gast, z. B. aus einer Tabelle kopiert: "Name [K|B] [m|s|beide]".
 * Spalten per Tab, Semikolon oder Leerzeichen. Letztes Token = Seite (falls erkennbar), davor optional K (Kind) / B (Kleinkind).
 * Ein einzelnes "B" direkt am Ende gilt als Kleinkind, nicht als "beide" (wie in der Vorlage der Liste: Spalte 2 = Alter).
 * Ohne Seite: "beide". Vorhandene Namen (ohne Groß-/Kleinschreibung) werden als Dublette markiert.
 */
export function parseGuestLines(text: string, existing: Guest[] = []): ParsedGuest[] {
  const seen = new Set(existing.map((g) => g.name.toLowerCase()));
  const out: ParsedGuest[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const cols = raw.includes("\t") || raw.includes(";") ? raw.split(/[\t;]/).map((c) => c.trim()) : [raw.trim()];
    let tokens = cols.length > 1 ? cols.filter(Boolean) : raw.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    let side: Assignee | null = null;
    let age: AgeGroup = "adult";
    // Spaltenformat (aus Tabelle kopiert): Name | Alter | Seite, leere Zellen erlaubt
    if (cols.length > 1) {
      const [c1 = "", c2 = ""] = cols.slice(1).map((c) => c.toLowerCase());
      if (cols.length >= 3) {
        if (c1 in AGE_TOKENS) age = AGE_TOKENS[c1];
        if (c2 in SIDE_TOKENS) side = SIDE_TOKENS[c2];
      } else if (c1 in AGE_TOKENS) age = AGE_TOKENS[c1];
      else if (c1 in SIDE_TOKENS) side = SIDE_TOKENS[c1];
      tokens = cols[0] ? [cols[0]] : [];
    } else {
      // Freitext: von hinten Seite und Alter abschneiden
      const last = tokens.at(-1)!.toLowerCase();
      if (tokens.length > 1 && last in SIDE_TOKENS && last !== "b") {
        side = SIDE_TOKENS[last];
        tokens = tokens.slice(0, -1);
      }
      const a = tokens.at(-1)!.toLowerCase();
      if (tokens.length > 1 && a in AGE_TOKENS) {
        age = AGE_TOKENS[a];
        tokens = tokens.slice(0, -1);
      }
    }
    const name = tokens.join(" ").replace(/\s+/g, " ").trim().slice(0, 60);
    if (!name) continue;
    const key = name.toLowerCase();
    out.push({ name, age, side: side ?? "beide", sideGiven: !!side, duplicate: seen.has(key) });
    seen.add(key);
  }
  return out;
}
