---
name: justbump-node
description: Node manager selection, native and taze commands, runtime alignment and clean resolution.
---

# Node Dependencies

## Manager Selection

Inspect `package.json`, workspace files and lockfiles. Prefer the parsed
`packageManager` name, then a unique tracked lockfile. For ambiguous evidence
show the proposed choice in the plan before running manager-specific writes.
Use `nub`, `pnpm`, `npm`, `yarn`, `bun` in that order only to break ties.
Distinguish Yarn Classic and Berry from the project version and configuration.

| Manager | Additional Signals | Check | Native Default | Native Major |
|---|---|---|---|---|
| nub | `nub.lock` | `nub outdated --json` | `nub update` | `nub update --latest` |
| pnpm | `pnpm-lock.yaml`, `pnpm-workspace.yaml` | `pnpm outdated` | `pnpm update` | `pnpm update --latest` |
| npm | `package-lock.json`, `npm-shrinkwrap.json` | `npm outdated --json` | `npm update` | — |
| Yarn Classic | `yarn.lock` | `yarn outdated --json` | `yarn upgrade` | `yarn upgrade --latest` |
| Yarn Berry | `yarn.lock`, `.yarnrc.yml` | See below | — | — |
| bun | `bun.lock`, `bun.lockb` | `bun outdated` | `bun update` | `bun update --latest` |

For nub, npm and Classic Yarn, status 1 can mean updates; require valid
update rows. Compare current, wanted and latest against declarations and
workspace coverage. Native updates settle the tree without a separate refresh.
Classic Yarn's `--latest --tilde` and `--latest --caret` set range spelling,
not patch or minor ceilings. Berry without a reviewed check is unsupported.

## Declared taze

Prefer taze only when declared in `dependencies` or `devDependencies`.
Verify the resolved project binary and version before invoking it. Reject
global, cached substitute or auto-fetch resolution. Never add taze. If missing,
only offer early refresh after independent read-only evidence establishes
eligible updates. Include refresh, retry and any reviewed native fallback in
the approved plan, with respective modes and effects. Never delete to enable
inspection. If eligibility is unknown, report the gap. After recovery recheck
eligibility before writing; refresh again only for actual declaration changes.

| Manager | Project Runner |
|---|---|
| nub | `nub exec taze` |
| pnpm | `pnpm exec taze` |
| npm | `npx --no -- taze` |
| yarn | `yarn run taze` (verify no shadowing script) |
| bun | `bunx --no-install taze` |

Inspect taze configuration for write, install, mode, filter and workspace
overrides. Use native checks except on Berry: `yarn run taze --json --no-write
--no-interactive` with the effective mode and exclusions if supported. Only run
when all other write effects are disabled. If unavailable, report the gap.

Compare the proposed write targets with check results by workspace, manifest
or catalog owner, dependency and allowed version range. Account for filters,
shared owners and excluded packages. A latest-only listing cannot rule out a
patch when latest is a new major. Supplement gaps with scoped read-only
version queries or narrow the write to covered owners. An unmatched target
blocks that bulk command; report it as unresolved.

Generate complete commands for each supported mode. Place `patch`, `minor`
or `major` after the runner; omit the mode for `default` when it respects
current ranges. Always append `-w --no-interactive --no-node-version
--no-github-actions`. Exclude `nub` on nub projects (`-x nub`): the registry
package is unrelated to the tool. Combine exclusions in one comma-separated list.

## Runtime Support

Find direct `@types/node` declarations across root and workspace manifests.
Follow `catalog:` references to default or named catalogs and process each
owner once without breaking links. Ignore transitive copies. Record:

```json
{
  "constraints": {
    "@types/node": { "target": "node", "source": "runtime-support", "align": "major" }
  }
}
```

Resolve the target each run. Plan explicit runtime migrations separately.
Otherwise use deployment or host requirements (including extension hosts);
for libraries and CLIs use the oldest supported Node LTS major from project
policy and `engines.node`. Installed Node and registry latest are not policy.

- Unclear target: keep the current major and flag uncertainty. Conflicting
  catalog consumers or an existing mismatch: skip that owner and report both
  sides. Never silently downgrade or edit runtime support.
- With `>=22` and `^22.20.0`, look for newer 22.x even when latest is 26.x.
  Report blocked majors. Use `minor` for `major`, otherwise the requested
  mode; require a single current major and an in-major range for `default`.
  For example, with `^22.10.0` already locked to `22.20.8`, a `major` request
  still updates the declaration to `^22.20.8` if that is the latest allowed
  release. Report the changed range and unchanged resolution separately.
- **Native managers:** The table assumes unconstrained updates. When constraints
  apply, use verified package allowlists or equivalent isolation for ordinary
  updates. Record only supported, independently scoped constrained commands.
  If an owner cannot be isolated, report the blocked scope and proceed with
  independent safe targets. Apply this to native fallbacks too.
- **taze:** Exclude `@types/node` in every bulk command. Store separate complete
  `commands.constrained["@types/node"]` commands for `default`, `patch` and
  `minor`. For example, the two nub passes for a major request are:

```text
nub exec taze major -x nub,@types/node -w --no-interactive --no-node-version --no-github-actions
nub exec taze minor --include @types/node -w --no-interactive --no-node-version --no-github-actions
```

Run eligible passes before deleting locks (Bun catalogs need the lockfile).
If filters would touch skipped owners or native commands cannot isolate them,
propose scoped alternatives or skip unsafe passes. Verify declarations and
each owning lock resolution against the target after install.

## Clean Resolution

Before proposing a clean refresh and again before deletion, verify that the
resulting ranges and enforced resolver rules keep **every** constrained owner
within its target, even excluded or skipped entries. A lock at 22.x with
`@types/node: ">=22"` is insufficient. If unproven, block the dependent update
and refresh together. Show any proposed range tightening as a separate edit
requiring explicit approval; preserve unrelated eligible work.

For npm, `npm-shrinkwrap.json` takes precedence over `package-lock.json` and
may ship with the package. If present, replace the ordinary template with a
reviewed plan covering both files, preservation of the published lock format
and recovery. Without one, block the affected pass before editing manifests.

For eligible taze updates, record these ordered `refresh` steps:

1. Delete `node_modules` and the manager's actual lockfile(s). For npm:

   ```text
   node --input-type=commonjs -e "const fs=require('fs');for(const p of ['node_modules','package-lock.json'])fs.rmSync(p,{recursive:true,force:true})"
   ```

   Substitute `nub.lock`, `pnpm-lock.yaml` or `yarn.lock` for the corresponding
   owner. For Bun include both formats:

   ```text
   bun -e "const fs=require('fs');for(const p of ['node_modules','bun.lock','bun.lockb'])fs.rmSync(p,{recursive:true,force:true})"
   ```

2. Run the selected manager's `install`.
3. Run its `dedupe` only when supported; omit for Classic Yarn.

Deletion is not atomic. On failure report which paths remain and what needs reinstalling.

<!--
Source references:
- https://github.com/antfu/taze
- https://classic.yarnpkg.com/en/docs/cli/upgrade/
- https://docs.npmjs.com/cli/v11/commands/npx/
- https://bun.sh/docs/pm/bunx
- https://nubjs.com/docs/install
-->
