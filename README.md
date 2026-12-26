# Tower Wars

A 3D phone tower battle for 2 to 6 friends, or solo against a computer rival. Battles are played sideways with both sides on screen.

* Both sides play the same course, mirrored, and get the same balloons every round. Last castle standing wins.
* Gold comes every 6 seconds. Spend it on towers, upgrades, or on sending balloons at a rival.
* Small attacks raise your income. Blimps lower it.
* 18 towers, bring 6. Two upgrade paths with 4 steps each. Upgrades add new weapons, and most towers end in a super power you tap.
* 6 courses, 14 balloon types plus camo and regrow.

## Files

* `towers.js` every tower, weapon, price and upgrade
* `maps.js` the six courses
* `engine.js` balloons, rounds, attacks, powers, income and the computer rivals (no drawing, no network)
* `world.js` the 3D models and drawing
* `app.js` screens and touch
* `net.js` online rooms through Supabase

Pushing to `main` puts it live on Vercel.
