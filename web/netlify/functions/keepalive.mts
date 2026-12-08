// Supabase Free pausiert Projekte nach ~7 Tagen ohne DB-Aktivität.
// Täglicher Lesezugriff (anon, öffentliche Tabelle `config`) hält das Projekt wach.
export default async (): Promise<Response> => {
  const url = process.env.PUBLIC_SUPABASE_URL;
  const key = process.env.PUBLIC_SUPABASE_KEY;
  if (!url || !key) {
    console.error("keepalive: PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_KEY fehlen");
    return new Response("missing env", { status: 500 });
  }
  const res = await fetch(`${url}/rest/v1/config?select=id&limit=1`, { headers: { apikey: key } });
  const body = await res.text();
  if (!res.ok) console.error(`keepalive: ${res.status} ${body}`);
  else console.log(`keepalive: ok ${body}`);
  return new Response(null, { status: res.ok ? 204 : 502 });
};

export const config = { schedule: "@daily" };
