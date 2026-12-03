# Credits

This skill is a hand-maintained adaptation of [`antfu-simplify`](https://github.com/antfu/skills/blob/main/skills/antfu-simplify/SKILL.md) from [antfu/skills](https://github.com/antfu/skills).

- **Source commit:** `7dd012d13c8eae268ef3ba149dcdc9cfb66c4b12` (2026-10-30, "feat: add antfu-simplify and antfu-query skills")
- **License:** MIT, copyright Anthony Fu. See [LICENSE.md](LICENSE.md).
- **Sync status:** Hand-maintained, not synced with upstream.

## Changes from upstream

- Resolve one baseline per PR/MR target instead of assuming the default branch.
- Run per-target ablation when target baselines differ.
- Generalize verification from "tests, typecheck, lint" to the project's checks and tests.
- Generalize TypeScript-specific examples to language-neutral wording.
