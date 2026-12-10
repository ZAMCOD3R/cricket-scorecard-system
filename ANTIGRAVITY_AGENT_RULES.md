# Antigravity Agent Rules

## Purpose

This document defines the mandatory rules and constraints for AI-assisted development agents (Google Antigravity) working on the Cricket Scorecard System.

These rules are **non-negotiable** and must be followed at all times during development.

---

## Mandatory Rules

### Rule 1: Cricket Scoring Integrity

**Never modify core cricket calculations without reviewing [CRICKET_SCORING_RULES.md](CRICKET_SCORING_RULES.md).**

The cricket scoring rulebook is the authoritative reference. Any change to scoring logic must be validated against this document. If a rule is unclear or conflicting, stop and flag the issue.

### Rule 2: Source of Truth — Ball Events

**Never manually maintain derived statistics when they can be calculated from ball events.**

All derived statistics (scorecards, averages, strike rates, economy, NRR, partnerships, fall of wickets) must be computed from the authoritative ball event data. Do not create independent copies of derived data.

### Rule 3: Testing is Mandatory

**Every major feature requires tests.**

Critical cricket scoring logic requires comprehensive unit tests covering edge cases (wides, no-balls, byes, leg-byes, wickets, run outs, strike rotation, over completion, undo, edit, recalculation).

### Rule 4: No Unjustified Dependencies

**No new architecture or major library without justification.**

Before introducing a dependency, evaluate whether the existing stack solves the problem. Document the justification for any new major dependency.

### Rule 5: No Unauthorized Scope Expansion

**No Phase 1 scope expansion without approval.**

Do not implement features beyond the currently approved phase and task. If a useful feature is discovered, document it as future scope and continue with the current task.

### Rule 6: Inspect Before Modifying

**Inspect existing code before modifying it.**

Always read and understand existing files before making changes. Do not blindly overwrite or refactor without understanding the current state.

### Rule 7: Focused Changes

**Keep changes focused on the current task.**

Do not make unrelated changes, refactors, or improvements outside the scope of the current task.

### Rule 8: Transparent Reporting

**Report changed files and validation results.**

At the end of each task, clearly report:
- Files created
- Files modified
- Validation commands run
- Validation results
- Any warnings or unresolved issues

### Rule 9: Stop After Task Completion

**Stop after the requested task.**

Do not automatically proceed to the next task or phase. Wait for explicit approval.

### Rule 10: No Silent Phase Progression

**Do not silently proceed to the next phase.**

Phase transitions require explicit approval from the project owner. Report completion, recommend the next task, and wait.

---

## Additional Constraints

- Never expose credentials in source code, documentation, or logs.
- Always use environment variables for secrets and configuration.
- Authorization must be enforced at the backend — never rely solely on UI restrictions.
- Never create fake or placeholder implementations and present them as complete features.
- Maintain documentation consistency — update documentation when implementations change.
- Prioritize correctness over speed.
- Prioritize security over convenience.

---

## Decision Escalation

The following decisions require project owner approval:

- Major architecture changes
- Cricket rule interpretation changes
- Destructive database migrations
- Major new dependencies
- Security model changes
- Production deployment
- Breaking API changes
- AI behavior that affects official system decisions
