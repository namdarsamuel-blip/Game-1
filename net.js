/* Online rooms. Every phone runs its own map; the server passes attacks, hearts and room changes between them. */
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
let off = 0;
export const serverNow = () => Date.now() + off;
export async function rpc(fn, args) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 6000), t0 = Date.now();
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/tw_' + fn, { method: 'POST', cache: 'no-store', signal: ac.signal, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(), t1 = Date.now();
    if (j && j.now) { const o = j.now - (t0 + t1) / 2; off = off && Math.abs(o - off) < 400 ? off + (o - off) * 0.2 : o; }
    return j;
  } finally { clearTimeout(to); }
}
