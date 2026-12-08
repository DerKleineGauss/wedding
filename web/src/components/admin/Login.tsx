import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Field } from "@/components/stays/StayForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, markBrautpaar, qk, queryClient, useIsAdmin } from "@/lib/queries";

/** Zeigt children nur dem angemeldeten Brautpaar, sonst das Login. */
export function AdminGate({ children }: { children: ReactNode }) {
  const adminQ = useIsAdmin();
  if (adminQ.isPending) return <p className="text-muted-foreground">Prüfe Anmeldung …</p>;
  if (!adminQ.data) return <Login />;
  return <>{children}</>;
}

export async function logout() {
  await api().signOut();
  markBrautpaar(false);
  queryClient.setQueryData(qk.admin, false);
  queryClient.removeQueries({ queryKey: qk.plan });
  queryClient.removeQueries({ queryKey: qk.tasks });
  queryClient.removeQueries({ queryKey: qk.guests });
}

function Login() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api().signIn(email.trim(), pw);
      const ok = await api().isAdmin();
      if (!ok) {
        await api().signOut();
        toast.error("Mit diesem Konto könnt ihr die Zuteilung nicht bearbeiten.");
      } else {
        setPw("");
        await queryClient.invalidateQueries({ queryKey: qk.admin });
        toast.success("Angemeldet.");
      }
    } catch {
      toast.error("Anmeldung fehlgeschlagen. Prüft E-Mail und Passwort.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="grid max-w-md gap-4 rounded-2xl border bg-card p-6 shadow-soft">
      <h2 className="text-xl font-bold">Anmeldung für das Brautpaar</h2>
      {api().demo && <p className="text-sm text-warn">Vorschau-Modus: Hier funktionieren beliebige Eingaben.</p>}
      <Field label="E-Mail" id="l-email"><Input id="l-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Passwort" id="l-pw"><Input id="l-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      <Button type="submit" size="lg" disabled={busy || (!api().demo && (!email || !pw))}>{busy ? "Meldet an …" : "Anmelden"}</Button>
    </form>
  );
}
