# Install grouping lists one global-available plugin

[ADR-0005](0005-install-grouping-is-one-global-plugin.md) settled the mechanism: a
`plugins[]` entry in `.claude-plugin/marketplace.json` becomes a heading in `--list` and a
group in the interactive picker, and every unlisted skill falls to `Other` (`General` under
`--list`). This records what the manifest lists now.

The manifest declares one plugin, `Global Available`, listing `agent-browser` and
`agent-desktop`. Everything else is unlisted and lands in `Other`, the "install it when a
project needs it" bucket.

## Why one plugin

The skills that are worth having before any project exists are the host-level toolchain
pair: `agent-browser` drives Chrome, `agent-desktop` drives the operating system, and both
act on whatever is under them rather than on the checkout that happens to be open. Every
other skill either acts on the project at hand (specs, tickets, reviews, domain docs, TDD,
mise) or is invoked explicitly per task — those carry `disable-model-invocation: true` in
their frontmatter, so the agent does not pull them in on its own. Recommending them for a
global install adds always-on descriptions without adding capability, so they stay in
`Other`.

The name states the recommendation, not an enforcement: `-g` still decides whether a skill
lands in `~/.agents/skills` or in a project.

## Considered options

- **Two plugins, `Global` and `Glocal`.** Cannot express the difference between a skill a
  new machine wants before any project exists and one that is only useful once a repo pins
  it without a hand-drawn per-skill boundary that moves whenever a skill is reclassified.
- **List every skill under project-only plugins.** A hand-maintained catalog that drifts
  against `meta.ts` for every skill added, and it labels per-project skills as
  recommendations.
- **No manifest.** Keeps the picker's search box and loses the only place the grouping is
  visible: `skills add` prints the list, nobody reads the README first.

## Consequences

The picker still loses its search box (any plugin grouping sets `searchable: false`), but
the tree is now one heading plus `Other`. Drift fails in the safe direction only — a skill
missing from the manifest, or a listed path that no longer resolves, silently lands in
`Other` — so `mise run start check` asserts that every listed path still has a `SKILL.md`
and nothing can assert the reverse. `/plugin marketplace add lumirelle/skills` now surfaces
one plugin.
