# Tower Wars

A phone tower defense battle. Build towers, send monsters at your friends, last castle standing wins.

Live at https://sam-game-1.vercel.app (every push to `main` deploys). Plain HTML, CSS and JavaScript, no build step.

| File | What it does |
| --- | --- |
| `engine.js` | All rules, prices, maps, twists and the bots |
| `art.js` | All drawings, made in code |
| `app.js` | Screens, taps and the game loop |
| `config.js` | Supabase address and publishable key, for online play (not used yet) |

Playing against bots works now. Online rooms are next.

Run locally with `python3 -m http.server 8000`. This repo is public: never commit a secret or `service_role` key.
