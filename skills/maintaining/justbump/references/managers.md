---
name: justbump-managers
description: Project detection, non-Node capabilities, external pins and hk migrations.
---

# Manager Capabilities

## Detection

Use files in the project, never installed binaries or global tool listings.
Resolve each independent project root separately. A manifest identifies an
ecosystem; verify the manager from its fields and lockfiles. For Node use
[Node detection and commands](node.md).

| Signals | Manager |
|---|---|
| `mise.toml`, `.mise.toml`, `mise.local.toml`, `.config/mise.toml`, `.config/mise.local.toml`, `mise.lock`, `.tool-versions` | mise |
| `go.mod` / `Cargo.toml` | go / cargo |
| `pyproject.toml` with `[tool.uv]` or `[tool.poetry]`, `uv.lock` or `poetry.lock` | uv or poetry |
| `requirements.in` and `requirements.txt` | pip-tools |
| `Gemfile` or `Gemfile.lock` | bundler |
| `deno.json` or `deno.jsonc` | deno |
| `composer.json` or `composer.lock` / `mix.exs` | composer / mix |
| `pom.xml` / `build.gradle*` / `*.csproj` or `*.sln` | maven / gradle / dotnet |

Flag ambiguous evidence in the plan. Record uncovered signals such as a
`Brewfile`, bare Python manifest or standalone runtime pin (`.nvmrc`,
`.python-version`, `rust-toolchain.toml`, `.ruby-version`) without commands.
If a binary is missing, try the existing project toolchain (`mise x -- …`)
only if it can supply the declared binary without provisioning during inspection.

## Command Selection

Use only supported commands for the installed version. Check unfamiliar flags
with `<manager> <subcommand> --help` or `mix help <task>`. A help entry proves
syntax, not upgrade scope. Treat checks as inspection only when their project
configuration, plugins and lockfile behavior permit it.

| Manager | Check | Default | Additional Modes | Refresh |
|---|---|---|---|---|
| mise | `mise outdated --no-global --json` | `mise upgrade --no-global` | major: `mise upgrade --no-global --bump` | — |
| go | `go list -mod=readonly -m -u all` | `go get -u ./...` | patch: `go get -u=patch ./...`; minor: same as default | — |
| cargo | `cargo update --dry-run` | `cargo update` | See below | — |
| uv | `uv tree --locked --outdated` | `uv lock --upgrade` | — | `uv sync` |
| poetry | `poetry show --outdated` | `poetry update` | — | — |
| pip-tools | `pip-compile --dry-run --upgrade` | `pip-compile --upgrade` | — | `pip-sync` |
| bundler | `bundle outdated` | `bundle update --all` | append `--patch --strict`, `--minor --strict` or `--major` within Gemfile limits | — |
| deno | `deno outdated` | `deno outdated --update` | major: `deno outdated --update --latest` | — |
| composer | `composer outdated` | `composer update` | — | — |
| mix | `mix hex.outdated` | `mix deps.update --all` | — | — |

- **mise:** Override the major check with `mise outdated --no-global --bump --json`.
  Otherwise a current Node 20 can hide Node 22. Accept `--local` where it is
  the equivalent project-only flag. Confirm sources belong to the project.
- **Go:** Intersect outdated modules with direct `go.mod` requirements reachable
  from the packages targeted by `./...`. Check build tags, workspace scope and
  replacements. Indirect-only updates do not trigger a run; report incidental
  changes separately and flag uncovered direct modules rather than calling them
  current. Separate module path changes (e.g. `/v2`) require migration. Inspect
  actual writes to `go.mod`, `go.sum` and toolchain directives. `-mod=readonly`
  alone does not protect `go.sum`; isolate inspection if sums may change.
- **Cargo:** A default dry run cannot rule out incompatible updates. Only plan
  `cargo update --breaking` with a supporting toolchain and matching dry run.
  `cargo upgrade --incompatible` requires installed cargo-edit, separate review
  and lockfile reconciliation; it is not a drop-in replacement.
- **Python:** Require a verified project-exclusive environment for synchronization.
  Both `uv sync` and `pip-sync` may remove unrelated packages. A missing or stale
  lock under `--locked` is a failed check. `--upgrade` still respects requirements.
- **Exit status:** mise and Composer can return 0 with updates. Mix returns 1
  for outdated dependencies; distinguish errors and filter by requirements.
  Confirm other tools' status conventions for the installed version.
- **Maven:** Use `mvn versions:display-dependency-updates` for inspection and
  `mvn versions:use-latest-releases` for updates. Append the same flags to
  both commands and write out all four modes:

  | Mode | Flags |
  |---|---|
  | `default`, `minor` | `-DallowMajorUpdates=false` |
  | `patch` | `-DallowMinorUpdates=false -DallowMajorUpdates=false` |
  | `major` | none |

  Verify both goals support the limits and use the same version segments
  for the project's versions. Check effective plugin settings, release filters
  and property-managed dependencies. Surface coverage gaps; do not assume an
  ignored flag enforces a limit. Account for `pom.xml.versionsBackup` before
  writing and keep backups out of commits.
- **No safe bulk default:** Gradle `dependencyUpdates` requires a plugin. .NET bulk support
  depends on the SDK. Record detection only unless a project-specific command
  set is reviewed. Constraint edits for Poetry, Composer or Mix likewise need
  a separate concrete plan.

## External Version References

Before planning, identify likely copies of changing pins. After each manager,
search actual prior versions, including `v` and `name@` forms, in project files
outside manager-owned declarations. Exclude lockfiles, `.git`, submodules,
`node_modules`, vendored sources and build outputs.

Edit only an approved live pin with evidence of shared ownership and policy:
for example `NODE_VERSION` in a deployment targeting the same runtime or
`FROM node:20.11.0` in its container. Match exact structured keys, image names
or package identities; `go` does not identify `golangci-lint`. Treat unrelated
matrix versions, minimum support ranges, fixtures, prose and ambiguous matches
as candidates to report, not replace.

### Configure the hk Module Reader

When upgrading hk, check `hk.pkl` even if a URL has drifted from the old pin.
Below 2.15.0 keep the versioned package URL and update both release and package
versions. From 2.15.0 migrate confirmed hk `Config.pkl` and `Builtins.pkl`
imports to `hk:/Config.pkl` and `hk:/Builtins.pkl`.

Even for existing `hk:/` imports, check the governing `PklProject`. Merge the
reader without replacing other settings, keep equivalent readers and surface
conflicts before editing. If none applies, create beside `hk.pkl`:

```pkl
amends "pkl:Project"

evaluatorSettings {
  externalModuleReaders {
    ["hk"] {
      executable = "hk"
      arguments { "read" }
    }
  }
}
```

Include reader changes and validation in the plan. Run `hk validate` and
`pkl eval -x steps.keys hk.pkl` from the project directory; only the latter
exercises standalone Pkl's reader. Report both results.

<!--
Source references:
- https://mise.jdx.dev/cli/outdated.html
- https://mise.jdx.dev/cli/upgrade.html
- https://go.dev/doc/modules/managing-dependencies
- https://doc.rust-lang.org/cargo/commands/cargo-update.html
- https://docs.astral.sh/uv/reference/cli/
- https://bundler.io/man/bundle-update.1.html
- https://www.mojohaus.org/versions/versions-maven-plugin/display-dependency-updates-mojo.html
- https://www.mojohaus.org/versions/versions-maven-plugin/use-latest-releases-mojo.html
-->
