# justbump

Update a project's toolchain and package dependencies on demand. Review one
plan across managers, then verify the result yourself.

## Install and Run

```sh
pnpx skills add lumirelle/skills --skill=justbump
```

Start with a clean Git checkout. Invoke `justbump` for updates under current
project constraints, or choose `justbump patch`, `justbump minor` or
`justbump major` for direct updates within the current minor, within the
current major, or across stable majors respectively.

Each updater uses its own version baseline. If the declaration, lockfile and
installed version differ, the plan identifies which one sets the limit.
Manifest updates include eligible version ranges even when the lockfile
already resolves to the target version.

**Read the effective mode in the plan.** If a manager lacks the requested
mode, the plan preselects `default` and explains the difference. For example,
`patch → default` can move `^1.2.3` to `1.9.0`. Approving the plan accepts
those substitutions. You can narrow it or cancel.

## What Approval Covers

On the first run, justbump drafts [`.justbump/managers.json`](references/schema.md)
in memory. Independent projects get separate files; workspaces sharing a
lockfile use one. Later runs rescan the project. Review all roots' changes and
upgrade commands together before files are written. Custom checks or running
code in an untrusted checkout may require earlier approval. Unsupported managers
are listed; you can supply project-specific commands.

**Node projects using taze:** After eligible updates, justbump deletes
`node_modules` and the named lockfile(s), reinstalls and deduplicates where
supported. This lets indirect dependencies move even if their old locked
versions still satisfy the new requirements. Untouched direct dependencies
can also resolve differently. A failed install can leave the project without
installed dependencies. With no eligible direct updates, refresh is skipped.

Even `major` respects runtime support: a library supporting Node 22 can keep
`@types/node` on 22.x while developing on Node 26, including via shared catalogs.
See [Node policies](references/node.md) and [other manager capabilities](references/managers.md).

## Verify and Commit

Review actual changes, skipped updates and external pins by manager. Run the
suggested project checks yourself. Report a failure for diagnosis and approve
any proposed fix. After verification, review commit commands before execution.
Git can restore tracked content, not an installed environment or lost untracked files.
