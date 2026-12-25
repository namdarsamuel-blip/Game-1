# Game 1

New game project. The game itself is not chosen yet.

Plain HTML, CSS and JavaScript with no build step, backed by Supabase.

| File | What it does |
| --- | --- |
| `index.html` | The game; just a red screen for now |
| `config.js` | Supabase address and publishable key, not used by the page yet |
| `supabase/migrations/` | Database changes, in order |

Run it locally with `python3 -m http.server 8000`, then open http://localhost:8000

This repo is public. Never commit a secret or `service_role` key, and turn on row level security for every table.
