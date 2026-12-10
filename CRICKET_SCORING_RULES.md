# Cricket Scoring Rules

> **⚠️ AUTHORITATIVE REFERENCE**
>
> This document is the authoritative reference for cricket scoring behavior in the Cricket Scorecard System.
>
> Core scoring calculations **must not** be changed without reviewing this document.
>
> If a cricket rule is unclear or conflicts with an approved rule in this document, **stop and flag the issue** rather than inventing behavior.

## Fundamental Principle

**Ball-by-ball event data is the single source of truth.**

All derived statistics — scorecards, batting averages, bowling figures, strike rates, economy rates, Net Run Rate, partnerships, fall of wickets — are calculated from the authoritative ball event records.

Derived statistics must never become an independent, manually maintained source of truth.

## Core Scoring Concepts

### 1. Delivery Types

#### Legal Deliveries

- A legal delivery counts toward the over and bowler's ball count.
- Six legal deliveries complete an over.

#### Wide

- A wide does **not** count as a legal delivery.
- A wide adds 1 run to extras (wide) plus any additional runs scored off the wide.
- Wide runs are charged to the bowler's conceded runs.
- The batter's individual score is not affected by wide runs.
- The delivery must be re-bowled.

#### No-Ball

- A no-ball does **not** count as a legal delivery.
- A no-ball adds 1 run to extras (no-ball).
- Additional runs scored off the bat on a no-ball are credited to the batter.
- Additional runs scored as byes or leg-byes off a no-ball are credited to the respective extra type.
- No-ball penalty runs are charged to the bowler's conceded runs.
- A batter **cannot** be bowled, caught, LBW, stumped, or hit wicket off a no-ball (the delivery is free).
- Run outs are still possible off a no-ball.
- The delivery must be re-bowled.

#### Bye

- Runs scored when the ball passes the batter without touching the bat or body (on a legal delivery).
- Byes are extras — not credited to the batter.
- Byes are **not** charged to the bowler's conceded runs.

#### Leg-Bye

- Runs scored when the ball hits the batter's body (not the bat) and runs are taken.
- Leg-byes are extras — not credited to the batter.
- Leg-byes are **not** charged to the bowler's conceded runs.

### 2. Runs

#### Batter Runs

- Runs scored off the bat by the batter.
- Credited to the batter's individual score.
- Charged to the bowler's conceded runs.

#### Team Runs (Total)

- The sum of all batter runs + all extras.
- This is the team's innings total.

#### Bowler Conceded Runs

- Batter runs scored off the bowler.
- Wide runs (including additional runs off a wide).
- No-ball penalty runs (1 run; additional batter runs off a no-ball are also conceded).
- Byes and leg-byes are **not** charged to the bowler.

#### Extras Breakdown

| Extra Type | Counts Toward Team Total | Credited to Batter | Charged to Bowler |
|---|---|---|---|
| Wide | Yes | No | Yes |
| No-Ball (penalty) | Yes | No | Yes |
| No-Ball (bat runs) | Yes | Yes | Yes |
| Bye | Yes | No | No |
| Leg-Bye | Yes | No | No |

### 3. Wickets

#### Dismissal Types

- **Bowled** — Ball hits stumps directly
- **Caught** — Ball caught by fielder off the bat
- **LBW** — Leg before wicket
- **Stumped** — Keeper breaks stumps while batter is out of crease
- **Run Out** — Fielding side breaks stumps while batter is short of crease
- **Hit Wicket** — Batter accidentally breaks own stumps
- **Retired Out** — Batter retires and does not return
- **Obstructing the Field** — Batter obstructs a fielder
- **Hit the Ball Twice** — Batter deliberately hits the ball twice
- **Timed Out** — Incoming batter fails to arrive within the allowed time
- **Retired Hurt** — Batter retires due to injury (NOT a wicket — does not count as out)

#### Bowler-Credited Wickets

Not all dismissals credit the bowler:

| Dismissal | Bowler Credited |
|---|---|
| Bowled | Yes |
| Caught | Yes |
| LBW | Yes |
| Stumped | Yes |
| Hit Wicket | Yes |
| Run Out | No |
| Retired Out | No |
| Obstructing the Field | No |
| Hit the Ball Twice | No |
| Timed Out | No |

### 4. Strike Rotation

- After an odd number of runs, the batter on strike changes (strike rotates).
- After an even number of runs (including 0), strike does not change.
- At the end of a completed over, strike rotates (non-striker faces the new over).
- After a wicket, the new batter takes the dismissed batter's position; strike depends on runs scored before the dismissal.

### 5. Overs

- An over consists of 6 legal deliveries.
- Wides and no-balls do not count as legal deliveries and do not advance the ball count within the over.
- When 6 legal deliveries have been bowled, the over is complete.

### 6. Undo

- The system must support undoing the last ball event.
- Undo must correctly reverse all effects: runs, extras, wickets, strike position, over count.
- Undo must maintain data integrity.

### 7. Edit and Recalculation

- The system must support editing a previous ball event.
- After editing, all subsequent derived statistics must be fully recalculated from the corrected ball event sequence.
- Partial recalculation is not acceptable — the full sequence from the edited event forward must be reprocessed.

### 8. Scorecard Derivation

- Batting scorecard (runs, balls faced, 4s, 6s, strike rate) is derived from ball events.
- Bowling scorecard (overs, maidens, runs conceded, wickets, economy) is derived from ball events.
- Extras breakdown is derived from ball events.
- Fall of wickets is derived from ball events.
- Partnerships are derived from ball events.

### 9. Net Run Rate (NRR)

NRR is calculated using cricket-aware formulas:

```
NRR = (Total Runs Scored / Total Overs Faced) - (Total Runs Conceded / Total Overs Bowled)
```

Critical NRR rules:

- Overs must be expressed in decimal form: 19.3 overs = 19.5 (i.e., 19 + 3/6).
- If a team is bowled out, the full allotted overs are used in the denominator (not the actual overs faced).
- NRR calculations must use cricket-aware over-to-decimal conversion, not naive decimal parsing.

## Detailed Rules

Detailed edge-case rules and expanded calculations will be documented as they are implemented during Phase 1B (Core Scoring Engine).

Topics to be detailed:

- Maiden over calculation
- Boundary counting rules
- Multiple run outs on a single delivery
- Batter retired hurt and return
- Innings completion conditions
- Match result determination
- DLS (Duckworth-Lewis-Stern) — if in scope
- Penalty runs beyond standard extras

## Change Control

Any modification to the scoring rules defined in this document requires:

1. Identification of the rule change and rationale.
2. Impact analysis on existing calculations and stored data.
3. Explicit approval from the project owner.
4. Update to this document before implementation.
5. Regression testing of all affected scoring logic.
