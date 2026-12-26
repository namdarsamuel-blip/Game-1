# Tower Wars

A 3D phone tower battle for 2 to 6 friends, or solo against a computer rival. Battles are played sideways with both sides on screen.

* Both sides play the same course, mirrored, and get the same balloons every round. Last temple standing wins.
* Gold comes every 6 seconds. Spend it on heroes, upgrades, or on sending balloons at a rival.
* Small attacks raise your income. Blimps lower it.
* 20 heroes from Greek myth, bring 6. Two upgrade paths with 4 steps each. Every hero has a super power you tap.
* Every map has ponds. Only the Argo (a ship that hunts blimps) and Poseidon can go there.
* 6 courses, 14 balloon types plus camo and regrow. Big attacks unlock in rounds 13, 15, 18, 20 and 22. Prices, send costs, income changes and rounds follow published numbers of the classic battle game this plays like. Every round starts 8 seconds after the last balloon of the one before has come out.
* Selling gives back 80%. Everyone sees when a rival uses a boost. Computer rivals farm, bait, layer and rush.

## Files

* `towers.js` every hero, weapon, price and upgrade (the keys are old names, kept so saves still work)
* `heroes.js` what every hero looks like at each level
* `maps.js` the six courses
* `engine.js` balloons, rounds, attacks, powers, income and the computer rivals (no drawing, no network)
* `world.js` the 3D models and drawing
* `app.js` screens and touch
* `net.js` online rooms through Supabase

Pushing to `main` puts it live on Vercel.
