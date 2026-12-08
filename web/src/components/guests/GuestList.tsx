import { CheckIcon, ClipboardPasteIcon, LogOutIcon, PlusIcon, SearchIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdminGate, logout } from "@/components/admin/Login";
import { ConfirmButton } from "@/components/common/ConfirmButton";
import { Providers } from "@/components/common/Providers";
import { Chip, Chips } from "@/components/tasks/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { uuid } from "@/lib/ids";
import { AGES, SIDES, ageLabel, countGuests, filterGuests, parseGuestLines, sideLabel, sortGuests, type GuestFilter, type GuestSort, type InviteFilter } from "@/lib/guests";
import { api, qk, queryClient, useGuests, useWrite } from "@/lib/queries";
import type { AgeGroup, Assignee, Guest, GuestInput } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export default function GuestListIsland() {
  return (
    <Providers>
      <AdminGate><GuestList /></AdminGate>
    </Providers>
  );
}

const inv = [qk.guests] as const;

function GuestList() {
  const q = useGuests(true);
  const guests = q.data ?? [];
  const [f, setF] = useState<GuestFilter>({ side: "alle", age: "alle", q: "", invited: "alle" });
  const [sort, setSort] = useState<GuestSort>("name");
  const [importOpen, setImportOpen] = useState(false);

  const save = useWrite((gs: GuestInput[]) => api().saveGuests(gs), { invalidate: inv });
  const del = useWrite((id: string) => api().deleteGuest(id), { ok: "Gast entfernt.", invalidate: inv });
  /** Optimistisch speichern: Liste reagiert sofort. */
  const upsert = (g: GuestInput) => {
    queryClient.setQueryData<Guest[]>(qk.guests, (list = []) =>
      list.some((x) => x.id === g.id) ? list.map((x) => (x.id === g.id ? { ...x, ...g } : x)) : [...list, { ...g, createdAt: new Date().toISOString() }],
    );
    save.mutate([g]);
  };

  const visible = useMemo(() => sortGuests(filterGuests(guests, f), sort), [guests, f, sort]);
  const c = countGuests(guests);
  const filtered = visible.length !== guests.length;

  if (q.isPending) return <p className="text-muted-foreground">Wird geladen …</p>;
  if (q.isError) return <p className="text-bad">Gästeliste konnte nicht geladen werden. Ist die Migration „guests“ in Supabase ausgeführt?</p>;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="flex flex-wrap gap-2">
          <Stat label="Gäste" value={c.total} strong />
          {AGES.map((a) => <Stat key={a.id} label={a.id === "adult" ? "Erwachsene" : a.id === "child" ? "Kinder" : "Kleinkinder"} value={c.age[a.id]} />)}
          {SIDES.map((s) => <Stat key={s.id} label={s.id === "beide" ? "Gäste von beiden" : `von ${s.label}`} value={c.side[s.id]} />)}
          <Stat label="Eingeladen" value={c.invited} suffix={`/ ${c.total}`} />
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}><ClipboardPasteIcon /> Liste einfügen</Button>
          <Button variant="ghost" onClick={logout}><LogOutIcon /> Abmelden</Button>
        </div>
      </div>

      <AddGuest onAdd={(g) => upsert(g)} existing={guests} />

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label="Gäste durchsuchen" placeholder="Name oder Notiz" className="pl-9" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
            Sortieren
            <select className="h-9 rounded-lg border bg-background px-2 text-sm text-foreground" value={sort} onChange={(e) => setSort(e.target.value as GuestSort)}>
              <option value="name">nach Name</option>
              <option value="side">nach „Gast von“</option>
              <option value="age">nach Alter</option>
            </select>
          </label>
          {filtered && (
            <button type="button" className="inline-flex h-8 items-center gap-1 rounded-full px-2 text-[13px] font-medium text-muted-foreground hover:text-foreground" onClick={() => setF({ side: "alle", age: "alle", q: "", invited: "alle" })}>
              <XIcon className="size-3.5" /> Filter zurücksetzen · {visible.length} von {guests.length}
            </button>
          )}
        </div>
        <Chips label="Gast von">
          <Chip active={f.side === "alle"} onClick={() => setF({ ...f, side: "alle" })}>Alle</Chip>
          {SIDES.map((s) => <Chip key={s.id} active={f.side === s.id} onClick={() => setF({ ...f, side: f.side === s.id ? "alle" : s.id })}>{s.label}</Chip>)}
        </Chips>
        <Chips label="Alter">
          <Chip active={f.age === "alle"} onClick={() => setF({ ...f, age: "alle" })}>Alle</Chip>
          {AGES.map((a) => <Chip key={a.id} active={f.age === a.id} onClick={() => setF({ ...f, age: f.age === a.id ? "alle" : a.id })}>{a.label}</Chip>)}
        </Chips>
        <Chips label="Einladung">
          {INVITE_OPTS.map((o) => <Chip key={o.id} active={f.invited === o.id} onClick={() => setF({ ...f, invited: f.invited === o.id ? "alle" : o.id })}>{o.label}</Chip>)}
        </Chips>
      </div>

      <ul className="grid divide-y rounded-2xl border bg-card">
        {visible.map((g) => <GuestRow key={g.id} guest={g} onSave={upsert} onDelete={() => del.mutate(g.id)} />)}
        {!visible.length && <li className="p-6 text-center text-sm text-muted-foreground">{guests.length ? "Keine Gäste für diese Filter." : "Noch keine Gäste. Oben einzeln hinzufügen oder eine Liste einfügen."}</li>}
      </ul>

      <ImportDialog open={importOpen} existing={guests} onClose={() => setImportOpen(false)} />
    </div>
  );
}

function Stat({ label, value, strong, suffix }: { label: string; value: number; strong?: boolean; suffix?: string }) {
  return (
    <div className={cn("grid rounded-xl border px-3 py-1.5", strong ? "bg-primary text-primary-foreground" : "bg-card")}>
      <dt className={cn("text-[11px] font-semibold tracking-wide uppercase", strong ? "opacity-80" : "text-muted-foreground")}>{label}</dt>
      <dd className="tabular text-lg leading-tight font-bold">{value}{suffix && <span className="text-sm font-medium text-muted-foreground"> {suffix}</span>}</dd>
    </div>
  );
}

/** Kompakte Auswahl als Knopfgruppe. */
function Segmented<T extends string>({ label, value, options, onChange, size = "sm" }: {
  label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; size?: "sm" | "md";
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border bg-background p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => value !== o.id && onChange(o.id)}
          className={cn(
            "rounded-md font-medium whitespace-nowrap text-muted-foreground hover:text-foreground aria-checked:bg-primary aria-checked:text-primary-foreground",
            size === "sm" ? "h-7 px-2 text-xs" : "h-9 px-3 text-[13px]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const AGE_OPTS = AGES.map((a) => ({ id: a.id, label: a.label }));
const SIDE_OPTS = SIDES.map((s) => ({ id: s.id, label: s.label }));
const INVITE_OPTS: { id: InviteFilter; label: string }[] = [{ id: "alle", label: "Alle" }, { id: "ja", label: "Verschickt" }, { id: "nein", label: "Noch offen" }];

function AddGuest({ onAdd, existing }: { onAdd: (g: GuestInput) => void; existing: Guest[] }) {
  const [name, setName] = useState("");
  // Alter und Seite bleiben nach dem Hinzufügen stehen: schnelles Eintippen mehrerer Gäste einer Seite
  const [age, setAge] = useState<AgeGroup>("adult");
  const [side, setSide] = useState<Assignee>("matschi");
  const ref = useRef<HTMLInputElement>(null);
  const n = name.trim().replace(/\s+/g, " ");
  const dup = !!n && existing.some((g) => g.name.toLowerCase() === n.toLowerCase());
  const submit = (e: { preventDefault(): void }) => {
    e.preventDefault();
    if (!n) return;
    onAdd({ id: uuid(), name: n.slice(0, 60), age, side, note: "", invited: false });
    setName("");
    ref.current?.focus();
  };
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border bg-card p-4 shadow-soft sm:flex sm:flex-wrap sm:items-end">
      <label className="grid min-w-48 flex-1 gap-1.5">
        <span className="text-[13px] font-semibold">Neuer Gast</span>
        <Input ref={ref} maxLength={60} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} aria-describedby={dup ? "add-dup" : undefined} />
      </label>
      <div className="grid gap-1.5">
        <span className="text-[13px] font-semibold">Alter</span>
        <Segmented label="Alter des neuen Gasts" value={age} options={AGE_OPTS} onChange={setAge} size="md" />
      </div>
      <div className="grid gap-1.5">
        <span className="text-[13px] font-semibold">Gast von</span>
        <Segmented label="Gast von (neuer Gast)" value={side} options={SIDE_OPTS} onChange={setSide} size="md" />
      </div>
      <Button type="submit" disabled={!n}><PlusIcon /> Hinzufügen</Button>
      {dup && <p id="add-dup" className="flex items-center gap-1 text-xs text-warn sm:basis-full"><TriangleAlertIcon className="size-3.5" /> Den Namen gibt es schon. Zur Unterscheidung z. B. einen Nachnamen ergänzen.</p>}
    </form>
  );
}

function GuestRow({ guest: g, onSave, onDelete }: { guest: Guest; onSave: (g: GuestInput) => void; onDelete: () => void }) {
  const [name, setName] = useState(g.name);
  const [note, setNote] = useState(g.note);
  useEffect(() => setName(g.name), [g.name]);
  useEffect(() => setNote(g.note), [g.note]);
  const base: GuestInput = { id: g.id, name: g.name, age: g.age, side: g.side, note: g.note, invited: g.invited };
  const commitName = () => {
    const n = name.trim().replace(/\s+/g, " ").slice(0, 60);
    if (n && n !== g.name) onSave({ ...base, name: n });
    else setName(g.name);
  };
  const commitNote = () => {
    const n = note.trim().slice(0, 200);
    if (n !== g.note) onSave({ ...base, note: n });
  };
  const blurOnEnter = (e: React.KeyboardEvent<HTMLInputElement>) => e.key === "Enter" && e.currentTarget.blur();
  return (
    <li className="grid items-center gap-2 p-2 sm:grid-cols-[minmax(10rem,1.2fr)_auto_auto_auto_minmax(8rem,1fr)_auto] sm:gap-3 sm:px-3">
      <input
        className="h-9 min-w-0 rounded-md border border-transparent bg-transparent px-2 font-semibold hover:border-border focus:border-ring focus:outline-none"
        aria-label={`Name von ${g.name}`}
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
        onKeyDown={blurOnEnter}
      />
      <div className="flex flex-wrap gap-2 sm:contents">
        <Segmented label={`Alter von ${g.name}`} value={g.age} options={AGE_OPTS} onChange={(age) => onSave({ ...base, age })} />
        <Segmented label={`${g.name} ist Gast von`} value={g.side} options={SIDE_OPTS} onChange={(side) => onSave({ ...base, side })} />
        <label className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-xs font-medium select-none has-focus-visible:ring-2 has-focus-visible:ring-ring", g.invited ? "border-ok/40 bg-ok-tint text-ok" : "text-muted-foreground hover:text-foreground")}>
          <input type="checkbox" className="peer sr-only" checked={g.invited} onChange={(e) => onSave({ ...base, invited: e.target.checked })} />
          <span aria-hidden className={cn("grid size-4 place-items-center rounded border", g.invited ? "border-ok bg-ok text-white" : "border-input bg-background")}>{g.invited && <CheckIcon className="size-3" strokeWidth={3} />}</span>
          Eingeladen<span className="sr-only"> {g.name}</span>
        </label>
      </div>
      <input
        className="h-9 min-w-0 rounded-md border border-transparent bg-transparent px-2 text-sm text-muted-foreground placeholder:text-muted-foreground/60 hover:border-border focus:border-ring focus:text-foreground focus:outline-none"
        aria-label={`Notiz zu ${g.name}`}
        placeholder="Notiz"
        maxLength={200}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={commitNote}
        onKeyDown={blurOnEnter}
      />
      <ConfirmButton size="sm" variant="ghost" className="justify-self-end" onConfirm={onDelete} armedLabel={`${g.name} wirklich entfernen?`}>
        Entfernen<span className="sr-only"> {g.name}</span>
      </ConfirmButton>
    </li>
  );
}

function ImportDialog({ open, existing, onClose }: { open: boolean; existing: Guest[]; onClose: () => void }) {
  const [text, setText] = useState("");
  useEffect(() => { if (open) setText(""); }, [open]);
  const parsed = useMemo(() => parseGuestLines(text, existing), [text, existing]);
  const fresh = parsed.filter((p) => !p.duplicate);
  const run = useWrite(
    () => api().saveGuests(fresh.map((p) => ({ id: uuid(), name: p.name, age: p.age, side: p.side, note: "", invited: false }))),
    { ok: `${fresh.length} Gäste übernommen.`, invalidate: inv },
  );
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Liste einfügen</DialogTitle>
          <DialogDescription>
            Eine Zeile pro Gast, z. B. direkt aus einer Tabelle kopiert: Name, dann K (Kind) oder B (Kleinkind), dann m (Matschi), s (Schlumpfine) oder beide.
            Ohne Angabe: erwachsen und Gast von beiden. Namen, die es schon gibt, werden übersprungen.
          </DialogDescription>
        </DialogHeader>
        <Textarea aria-label="Gästeliste" rows={8} className="font-mono text-sm" placeholder={"Anna\t\ts\nFelix\tK\tm\nJonathan\tB\ts"} value={text} onChange={(e) => setText(e.target.value)} />
        {parsed.length > 0 && (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="text-left text-xs tracking-wide text-muted-foreground uppercase">
                <tr className="border-b"><th className="p-2">Name</th><th className="p-2">Alter</th><th className="p-2">Gast von</th><th className="p-2" /></tr>
              </thead>
              <tbody>
                {parsed.map((p, i) => (
                  <tr key={i} className={cn("border-b last:border-0", p.duplicate && "opacity-50")}>
                    <td className="p-2 font-medium">{p.name}</td>
                    <td className="p-2">{ageLabel(p.age)}</td>
                    <td className={cn("p-2", !p.sideGiven && "text-warn")}>{sideLabel(p.side)}{!p.sideGiven && " (keine Angabe)"}</td>
                    <td className="p-2 text-xs text-muted-foreground">{p.duplicate && "schon vorhanden"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" disabled={!fresh.length || run.isPending} onClick={() => run.mutate(undefined, { onSuccess: onClose })}>
            {run.isPending ? "Übernimmt …" : `${fresh.length} ${fresh.length === 1 ? "Gast" : "Gäste"} übernehmen`}
          </Button>
          {parsed.some((p) => !p.sideGiven) && <span className="text-xs text-warn">Gelb markierte Zeilen ohne Seite werden als „Beide“ übernommen und lassen sich danach ändern.</span>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
