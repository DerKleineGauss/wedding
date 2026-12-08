import { describe, expect, it } from "vitest";
import type { Guest } from "./api/types";
import { countGuests, filterGuests, parseGuestLines, sortGuests } from "./guests";

const G = (p: Partial<Guest>): Guest => ({ id: p.name ?? "x", name: "x", age: "adult", side: "beide", note: "", invited: false, createdAt: "", ...p });
const short = (ps: ReturnType<typeof parseGuestLines>) => ps.map((p) => [p.name, p.age, p.side]);

describe("guests", () => {
  it("liest Freitext: Name [K|B] [m|s]", () => {
    expect(short(parseGuestLines("Anton K\nHannah s\nChristian J m\nJonathan B s\nOpa Helmut s\nJonathan B\n\n  Felix   K  m "))).toEqual([
      ["Anton", "child", "beide"],
      ["Hannah", "adult", "schlumpfine"],
      ["Christian J", "adult", "matschi"],
      ["Jonathan", "baby", "schlumpfine"],
      ["Opa Helmut", "adult", "schlumpfine"],
      ["Jonathan", "baby", "beide"],
      ["Felix", "child", "matschi"],
    ]);
  });

  it("liest aus Tabellen kopierte Spalten, auch mit leeren Zellen", () => {
    expect(short(parseGuestLines("Anton\tK\t\nHannah\t\ts\nJonathan\tB\ts\nBirte\ts\nCarl;b"))).toEqual([
      ["Anton", "child", "beide"],
      ["Hannah", "adult", "schlumpfine"],
      ["Jonathan", "baby", "schlumpfine"],
      ["Birte", "adult", "schlumpfine"],
      ["Carl", "baby", "beide"],
    ]);
  });

  it("markiert fehlende Seite und Dubletten", () => {
    const p = parseGuestLines("Anna s\nanna m\nMalik K", [G({ name: "Malik" })]);
    expect(p.map((x) => [x.sideGiven, x.duplicate])).toEqual([[true, false], [true, true], [false, true]]);
  });

  it("filtert, sortiert, zählt", () => {
    const gs = [G({ name: "Zoe", side: "matschi", age: "child" }), G({ name: "Anna", side: "schlumpfine", note: "vegan" }), G({ name: "Ben", side: "matschi", age: "baby", invited: true })];
    expect(filterGuests(gs, { side: "matschi", age: "alle", q: "" }).map((g) => g.name)).toEqual(["Zoe", "Ben"]);
    expect(filterGuests(gs, { side: "alle", age: "alle", q: "VEG" }).map((g) => g.name)).toEqual(["Anna"]);
    expect(filterGuests(gs, { side: "alle", age: "alle", q: "", invited: "ja" }).map((g) => g.name)).toEqual(["Ben"]);
    expect(filterGuests(gs, { side: "matschi", age: "alle", q: "", invited: "nein" }).map((g) => g.name)).toEqual(["Zoe"]);
    expect(sortGuests(gs, "name").map((g) => g.name)).toEqual(["Anna", "Ben", "Zoe"]);
    expect(sortGuests(gs, "side").map((g) => g.name)).toEqual(["Ben", "Zoe", "Anna"]);
    expect(sortGuests(gs, "age").map((g) => g.name)).toEqual(["Anna", "Zoe", "Ben"]);
    expect(countGuests(gs)).toEqual({ total: 3, invited: 1, age: { adult: 1, child: 1, baby: 1 }, side: { matschi: 2, schlumpfine: 1, beide: 0 } });
  });
});
