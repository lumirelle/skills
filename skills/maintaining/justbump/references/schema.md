---
name: justbump-schema
description: Version 6 project configuration, command selection and compatibility.
---

# `.justbump/managers.json`

Draft valid JSON per independent root. Resolve signals and commands from the
directory containing `.justbump`, not from `.justbump` itself. Manager names
are unique within that file only. Compare with the existing file before
approval. For example, this mise record inspects the full range for `major`:

```json
{
  "version": 6,
  "verify": "Run mise run check and confirm the CLI starts.",
  "managers": [
    {
      "name": "mise",
      "kind": "toolchain",
      "detect": ["mise.toml", "mise.lock"],
      "commands": {
        "check": "mise outdated --no-global --json",
        "checks": {
          "major": "mise outdated --no-global --bump --json"
        },
        "bump": {
          "default": "mise upgrade --no-global",
          "major": "mise upgrade --no-global --bump"
        }
      }
    }
  ]
}
```

## Validation and Compatibility

- Keep `version: 6` and the existing `commands.check` string. `checks` is an
  optional mode-keyed override map. Select `checks[effectiveMode]` first, then
  `check` only if it covers that mode. Draft missing overrides before inspection.
  A missing override alone does not warrant regenerating the file. Compatibility
  means this skill reads existing v6 files. Older consumers may ignore `checks`;
  require a reader that understands all active overrides and constraints.
- On a version mismatch rebuild known entries in memory. Preserve `verify`,
  notes, custom commands and unsupported entries for review. Never silently
  replace custom behavior. Reconcile changed signals and capabilities on every run.
- `verify` is optional user guidance. `managers` is an ordered array with
  unique `name`, `kind` (`toolchain` or `package`), nonempty `detect` array
  and optional `note`. Store project-relative signals. Match file patterns
  or parsed content, e.g. `packageManager=pnpm` matches `pnpm@10.0.0` in
  `package.json`. Any signal suggests presence; resolve conflicts before use.
- Omit `commands` for unsupported entries. Otherwise require `check` and a
  `bump` map containing `default`. Include only supported mode keys. Missing
  modes trigger the plan's substitution rule. Optional `refresh` is an ordered
  array only for updates that leave the installation or lock out of sync.
- For [Node runtime support](node.md#runtime-support), set manager-level
  `constraints` and `commands.constrained` as described there. Validate
  exclusions, separate commands and refresh together. Record only supported
  constrained modes. A missing safe command blocks that target, never authorizes
  including it in an unrestricted bulk update.
- Each command is one complete nonempty string portable across bash, `cmd`
  and PowerShell. Resolve templates when drafting; no shell chaining, runtime
  interpolation or executable free-text fields. Reject malformed entries
  before running any command from them.
