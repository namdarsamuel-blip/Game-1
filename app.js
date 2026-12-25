import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const status = document.getElementById('status');

async function checkDatabase() {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: SUPABASE_KEY },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    status.textContent = 'Database connected';
    status.className = 'ok';
  } catch (err) {
    console.error(err);
    status.textContent = 'Database not reachable';
    status.className = 'bad';
  }
}

checkDatabase();
