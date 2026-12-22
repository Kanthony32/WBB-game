# Program Builder

Women's college basketball program sim. One file, `index.html`: no build step, no server. The code is in marked blocks (`<!-- match.js -->`, `<!-- coach.js -->` and so on), then `ui.js`. Find the block first and edit inside it. `PB.G` is the live game state.

## Do the whole job in one pass

- A feature means the engine, the screen, a place to reach it, old saves still loading, and a line in the in-game QA if it can break silently.
- Keep the current look. Add what's missing, don't redesign, unless a redesign was asked for.
- Screenshot or mockup attached: match it, and list anything you changed and why.
- Design choices nobody specified are yours to make. Say what you chose at the end.

## How much to test

- Wording or style: `python3 scripts/smoke.py --quick`, once.
- Anything in the engine, saves, rosters or recruiting: `python3 scripts/smoke.py`, once. It opens every tab, runs the game's own QA, sims a season and starts a 2015 career, in about 30 seconds.
- New balance numbers: the same full run covers it. Its QA simulates 2,000 title races and fails if one program wins over 25% or upsets leave the 5 to 25% range. Report those two numbers before and after.
- Don't re-run a passing check. Changes to the save format are the risky ones: check those as much as you need to.

## Fresh eyes

Keil wants an independent playtest of new screens before they ship. Run `smoke.py --quick --shots DIR`, then start one `fresh-eyes` subagent (`.claude/agents/fresh-eyes.md`; if that type isn't offered, give the file's text to a general-purpose one) with the phone and desktop shots of the changed tabs and one line on what the player is trying to do there. Fix every MUST FIX that holds up. One round, two at most.

## Rules

- Ratings and attributes are invented game values. Never present them as real evaluations.
- Current rosters are real players. Future classes, the American and the SoCon are made up.
- "It shouldn't be hard to sign players. It should be hard to sign good players."
- 4PN's sourcing rules don't apply to this game.
- Pushing to `main` does not update the live test site. Say so, and offer to deploy it to the Netlify project `program-builder-wbb`.
- Do what was asked. List other problems at the end and leave them alone.
