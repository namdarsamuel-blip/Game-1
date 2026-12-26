# Tower Wars

A premium looking 3D phone tower defense game with 3 maps and 27 stars to earn. 12 towers with 3 named upgrades each. Rounds keep getting harder: camo needs a Scout, metal needs a Cannon, blimps burst into more. Solo on Easy, Medium or Hard, or with friends on the same rounds until one castle is left.

Live at https://sam-game-1.vercel.app (every push to `main` deploys). Plain HTML, CSS and JavaScript, no build step.

| File | What it does |
| --- | --- |
| `engine.js` | All rules, prices, maps, twists and the bots |
| `world.js` | The 3D battlefield, all models made in code |
| `sound.js` | Sounds made in code |
| `three.js` | three.js 0.188 (MIT), only the parts the game uses |
| `app.js` | Screens, taps, the guided first game and the game loop |
| `net.js` | Calls to the server |
| `config.js` | Supabase address and publishable key, for online play |

Rooms hold 2 to 6 players with an invite link. The tables and functions (all named `tw_`) live in the Supabase project.

Run locally with `python3 -m http.server 8000`. This repo is public: never commit a secret or `service_role` key.
