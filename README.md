# Tower Wars

A 3D phone tower battle for 2 to 6 friends, or solo against a computer rival.

* Everyone gets the same balloons every round. Last castle standing wins.
* Gold comes every 6 seconds. Spend it on towers, upgrades, or on sending balloons at a rival.
* Small attacks raise your income. Blimps lower it.
* 18 towers, bring 6. Each has two upgrade paths with 4 steps; only one path can go past step 2.
* 14 balloon types plus camo and regrow. See the Balloon guide in the game.

## Files

* `towers.js` every tower, price and upgrade
* `engine.js` balloons, rounds, attacks, income and the computer rivals (no drawing, no network)
* `world.js` the 3D models and drawing
* `app.js` screens and touch
* `net.js` online rooms through Supabase

Pushing to `main` puts it live on Vercel.
