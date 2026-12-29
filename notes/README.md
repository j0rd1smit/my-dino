# Notes — project memory

Start here. These files are written for future sessions (human or AI) so nothing has to be
re-discovered. Update them in the same commit as the change they describe.

| File | What it holds |
| --- | --- |
| [state.md](state.md) | **What is in the game today**, in plain words; what is checked and what is not |
| [game-loop.md](game-loop.md) | **Game loop v2**: wishes, rewards, when which feature arrives, how the park stays small |
| [roadmap.md](roadmap.md) | How the backlog works (it lives in GitHub issues: `task` vs `idea`) |
| [design.md](design.md) | Who the game is for, the play loops, toddler-UX rules, safety rules |
| [architecture.md](architecture.md) | Code map, module responsibilities, data flow, save format, deployment |
| [dino-builder.md](dino-builder.md) | How the procedural dinosaurs are generated, rigged and animated; how to add a species |
| [engine-review.md](engine-review.md) | The December 2026 review of time, events and ordering: why gifts landed in the close-up, the plan for a director and a story clock (line numbers are of commit 2129c02) |
| [learnings.md](learnings.md) | Gotchas and things that were tried and did not work |
| [testing.md](testing.md) | **How the tests are being rebuilt** (#184): where the minutes and the flakes go, the test pyramid, the steps; the three reviews in `tests-review/` |
| [games/README.md](games/README.md) | Games with the dinosaurs (#157): a LAB (only in a test slot, `/?try=games`): the games table, memory and tic-tac-toe, the adaptive opponent; the design, its critique and the reviews |

House rules:

- The player is three years old. No text needed to play, no fail states, nothing scary, big touch targets.
- No build step. The repo *is* the deployed site. Third-party code lives in `vendor/`.
- No network services, no API keys, no analytics. Everything works offline.
  (Google Analytics on the game was considered and declined by the owner, 21 December 2026:
  the pages promise "no tracking" to parents of toddlers, and consent cannot come from a child
  tapping Play. The blog at the root of the domain has its own GA; the game does not load it.)
- Commit small and often; push after every commit.
- The backlog is the issue tracker. `task` issues are ready to build, `idea` issues are not
  (see roadmap.md). Keep `state.md` true: it is how the owner knows what the game is.
