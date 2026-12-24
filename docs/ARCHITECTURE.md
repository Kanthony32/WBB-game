# Program Builder: audit, target design and migration plan

Written before the kernel was built. `SIMULATION-REPORT.md` holds the test results that came after.

## 1. What exists

| Area | How it works today |
|---|---|
| Front end | One file, `index.html`. No build step in the repo. Screens are drawn from state by `ui.js` |
| Back end, database | None. A career is one JSON object, `PB.G`, saved to browser storage by `careers.js` and exportable as a file |
| AI integrations | None. All dialogue is written by hand and filled from the save |
| Basketball | `match.js`: possession engine on the advantage model, seeded, replayable. Coach-live and simulated games use the same code |
| Season | `sim.js` runs the week, `core.js` rolls the season, `prog.js` holds days, polls, brackets and staff |
| Recruiting | `coach.js`: weights, rival utility, decision model. `talk.js`: conversations. `inbox.js`, `letters.js`: mail |
| World | `world.js`: 126 programs, rosters rebuilt each summer. `front.js`: head coaches, athletic director, carousel |

## 2. What is wrong with it

| Problem | Effect |
|---|---|
| Opponent players get new ids every summer | A player has no identity across seasons, so no history can point at her |
| Opponent classes are topped up with invented players at the school's usual level | Programs do not build anything. They drift back to average |
| The transfer portal is six fixed names a year | Nobody else's roster decision feeds it |
| News is the only record of what happened, capped at 80 lines | Nothing can be audited or replayed |
| A coaching change moves a rating | Recruits, players and rivals do not react to it |
| Relationships are kept in six places with six shapes | No system can ask "what does she think of him?" |
| Season results are overwritten at rollover, apart from the user's own line | History is thin |

## 3. Keep, extend, replace

- **Keep:** match engine, week loop, tactics, carousel, inbox, conversations, saves, promises ledger, finance ledger (`g.transactions`).
- **Extend:** recruiting weights (7 to 12), recruit people, staff, world rosters, Monday meeting.
- **Replace:** invented class top-ups and the fixed portal. Reason: they are the two places the world cheats.

## 4. Target design

```
        decisions (user, staff, 125 programs)
                      |
   rules and maths  (core, coach, match, auto)   <- deterministic, seeded
                      |
              Kernel.emit(event)
        /        |          |          \
  reactions   relations   news/mail   season archive (sealed)
```

Rules every module follows:

1. **One source of truth.** A fact lives in one place. The kernel never copies a value; it reads it through an adapter.
2. **Important actions emit an event.** Offers, commitments, signings, flips, transfers, staff and head coaching changes, promises, meeting decisions, titles.
3. **Events carry provenance:** who decided, when, what they knew, what changed, and which event caused it.
4. **Reproducible.** Outcomes come from the save's own number stream or a hash of the save and the date. Each event stores the stream position.
5. **History is sealed.** At season end the year is archived with a checksum that includes the year before. `Kernel.verify` detects any later change.
6. **Dialogue never changes state.** Text is chosen after the rules decide.

## 5. Entities

Ids are strings with a type prefix: `p:` person, `s:` school, `c:` head coach, `a:` assistant, `u` the user, `w` the world.

| Entity | Lives in | Notes |
|---|---|---|
| Player on your team | `g.roster[]` | keeps her recruit id |
| Player elsewhere | `g.world.t[school].r[]` | row 7 is a permanent id |
| Recruit | `g.prospects[]`, `g.portal[]` | `rp` recruiting profile, `meters`, `history` |
| Preferences | `rp.w` (12 weights), `rp.known` | weights hidden until learned |
| Personality | `rp.arch`, `rp.tr`, `rp.voice` | separate from preferences |
| Family, coaches | `rp.ppl` | motive, influence, leaning, relationship |
| Conversations, contacts, visits, offers, reports | `p.history[]` | one timeline per recruit, never trimmed |
| Assistants | `g.pg.assts[]` | seven attributes, assignments, record |
| Tasks, meetings, game and practice plans | `g.pg.tasks`, `g.pg.minutes`, `g.pg.plan2` | |
| Programs | `g.k.prog[school]` | budget, needs, strategy, prestige trend |
| Events | `g.k.ev[]` | this season and last in full |
| Archive | `g.k.arc[]` | one sealed record a season |

## 6. Migration

Old saves open without a step from the player. On first load: the event record starts empty from that day, seven preference weights widen to twelve with her old order kept, people are created the first time a recruit is opened, and opponent players get a permanent id at the next summer.

## 7. Risks

| Risk | Handling |
|---|---|
| Browser storage is about 5 MB | Archives keep full rosters for the Top 25 and your league, standings for everyone. Weekly events are folded into counts when the season is sealed |
| Balance | Title share and upset checks run in the game's own QA. A multi-season test compares before and after |
| Live AI dialogue needs a server and a paid key | Not built. `Talk` is the only place text is chosen, so it can be swapped later |

## 8. What was built, and what was not

| Part | Where | State |
|---|---|---|
| Event record, cause chains, relationship readings, sealed seasons, checks | `kernel.js` | Built |
| Programs that run themselves | `auto.js` | Built |
| Twelve preferences, people around a recruit, assistants, tasks, advice | `coach.js`, `people.js` | Built |
| Talks you lead, talks with family and coaches | `talk.js`, `voices.js` | Built, hand-written |
| Three meetings, minutes graded after the game | `meet.js` | Built |
| Packed saves, spare copy, damaged-save recovery | `careers.js` | Built |
| World test and report | `scripts/world_test.js`, `docs/SIMULATION-REPORT.md` | Built |

Not built yet, in the order they are worth doing:

1. **Live AI dialogue.** Needs a server and a paid key. `Talk` is the only place text is chosen, and it receives facts, never writes them, so it can be swapped there.
2. **The other programs' staffs.** Rivals have a head coach, a budget and a plan. They do not have named assistants with assignments.
3. **Relationships between other people.** The store takes any pair, but only your own program's pairs are used for decisions so far.
4. **Conference moves by the other programs.** Realignment still only happens around you.
5. **Contracts and eligibility for other programs.** They follow the 15-player limit and class years, not signed contracts.
6. **Your roster when you do not recruit.** Nobody fills it for you, so an ignored program falls apart in about four years. That is on purpose for a career, not for a spectator mode.
