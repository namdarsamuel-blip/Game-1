# Game 1

New game project. The game itself is not chosen yet.

Plain HTML, CSS and JavaScript with no build step, backed by Supabase.

| File | What it does |
| --- | --- |
| `index.html` | The page |
| `style.css` | The look |
| `app.js` | The code; for now it only checks the database connection |
| `config.js` | Supabase address and publishable key |
| `supabase/migrations/` | Database changes, in order |

Run it locally with `python3 -m http.server 8000`, then open http://localhost:8000

This repo is public. Never commit a secret or `service_role` key, and turn on row level security for every table.
