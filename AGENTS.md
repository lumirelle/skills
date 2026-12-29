# Skills Generator

Generate [Agent Skills](https://agentskills.io/home) from project documentation.

PLEASE STRICTLY FOLLOW THE BEST PRACTICES FOR SKILL: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices

- Focus on agents capabilities and practical usage patterns.
- Ignore user-facing guides, introductions, get-started, install guides, etc.
- Ignore content that LLM agents already confident about in their training data.
- Make the skill as concise as possible, avoid creating too many references.

## Tooling

Managed with [mise](https://mise.jdx.dev/) and [aube](https://aube.sh/). Run commands through mise:

- `mise install` — provision tools (Node, aube, hk, pkl); `mise deps` installs project dependencies
- `mise run start <command>` — run the skills CLI in `scripts/cli.ts` (`init`, `sync`, `check`, `cleanup`)
- `mise run check` / `mise run fix` — lint / auto-fix via hk

A pre-commit hook (`hk`) lints and fixes staged files.

## Skill Source Types

There are two types of skill sources. The project lists are defined in `meta.ts`:

### Type 1: Generated Skills (`sources/`)

For OSS projects **without existing skills**. We clone the repo as a submodule and generate skills from their documentation.

- **Projects:** ...
- **Workflow:** Read docs → Understand → Generate skills
- **Source:** `sources/{project}/docs/`

### Type 2: Synced Skills (`vendor/`)

For projects that **already maintain their own skills**. We clone their repo as a submodule and sync specified skills to ours.

- **Projects:** vercel-labs/agent-skills, ...
- **Workflow:** Pull updates → Copy specified skills (with optional renaming)
- **Source:** `vendor/{project}/skills/{skill-name}/`
- **Config:** Each vendor specifies which skills to sync and their output names in `meta.ts`

### Type 3: Hand-written Skills

For skills that are written by Lumirelle with his preferences, experience, tastes and best practices.

You don't need to do anything about them unless being asked.

## Repository Structure

```
.
├── meta.ts                     # Project metadata (repos & URLs)
├── instructions/               # Instructions for generating skills
│   └── {project}.md            # Instructions for generating skills for {project}
│
├── sources/                    # Type 1: OSS repos (generate from docs)
│   └── {project}/
│       └── docs/               # Read documentation from here
│
├── vendor/                     # Type 2: Projects with existing skills (sync only)
│   └── {project}/
│       └── skills/
│           └── {skill-name}/   # Individual skills to sync
│
├── .agents/
│   └── skills -> ../skills     # Pi discovers the repo's own skills here
│
├── .claude/
│   └── skills -> ../skills     # Claude Code discovers the repo's own skills here
│
├── .claude-plugin/
│   └── marketplace.json        # Install grouping: the `Global Available` plugin lists skills worth installing globally; everything else installs per project
│
└── skills/                     # Output directory
    └── {category}/             # building | maintaining | shaping | starting | toolchain
        └── {output-name}/
            ├── SKILL.md        # Entry point / reference index
            ├── GENERATION.md   # Tracking metadata (generated skills)
            ├── SYNC.md         # Tracking metadata (synced skills)
            └── references/
                └── *.md        # Individual reference files
```

**Important:** For Type 1 (generated), the `skills/{project}/` name must match `sources/{project}/`. For Type 2 (synced), the output name is configured in `meta.ts` and may differ from the source skill name.

`.agents/skills` and `.claude/skills` are committed symlinks, so both agents resolve skills without copying. Adding or removing a skill needs no change there; only `marketplace.json` needs pruning.

`marketplace.json` only drives what the `skills` CLI displays at install time, and it fails silently: unlisted skills fall into the CLI's `Other` bucket, which is the intended default for anything that has to be installed and configured per project before it is shared with others. Renaming or removing a skill therefore needs its path pruned from the manifest, and `mise run start check` reports any listed path that no longer resolves.

## Workflows

### For Generated Skills (Type 1)

#### Adding a New Project

1. **Add entry to `meta.ts`** in the `submodules` object:

   ```ts
   export const submodules = {
     // ... existing entries
     'new-project': 'https://github.com/org/repo',
   }
   ```

2. **Run sync script** to clone the submodule:

   ```bash
   mise run start init -y
   ```

   This will clone the repository to `sources/{project}/`

3. **Follow the generation guide** below to create the skills

#### General Instructions for Generation

- Focus on agents capabilities and practical usage patterns. For user-facing guides, introductions, get-started, or common knowledge that LLM agents already know, you can skip those content.
- Categorize each references into `core`, `features`, `best-practices`, `advanced`, etc categories, and prefix the reference file name with the category. For each feature field, feel free to create more categories if needed to better organize the content.

#### Creating New Skills

- **Read** source docs from `sources/{project}/docs/`
- **Read** the instructions in `instructions/{project}.md` for specific generation instructions if exists
- **Understand** the documentation thoroughly
- **Create** skill files in `skills/{project}/references/`
- **Create** `SKILL.md` index listing all skills
- **Create** `GENERATION.md` with the source git SHA

#### Updating Generated Skills

1. **Check** git diff since the SHA recorded in `GENERATION.md`:
   ```bash
   cd sources/{project}
   git diff {old-sha}..HEAD -- docs/
   ```
2. **Update** affected skill files based on changes
3. **Update** `SKILL.md` with the new version of the tool/project and skills table.
4. **Update** `GENERATION.md` with new SHA

### For Synced Skills (Type 2)

#### Initial Sync

1. **Copy** specified skills from `vendor/{project}/skills/{skill-name}/` to `skills/{output-name}/`
2. **Create** `SYNC.md` with the vendor git SHA

#### Updating Synced Skills

1. **Check** git diff since the SHA recorded in `SYNC.md`:
   ```bash
   cd vendor/{project}
   git diff {old-sha}..HEAD -- skills/{skill-name}/
   ```
2. **Copy** changed files from `vendor/{project}/skills/{skill-name}/` to `skills/{output-name}/`
3. **Update** `SYNC.md` with new SHA

**Note:** Do NOT modify synced skills manually. Changes should be contributed upstream to the vendor project.

## File Formats

### `SKILL.md`

Index file listing all skills with brief descriptions. Name should be in `kebab-case`.

The version should be the date of the last sync.

Also record the version of the tool/project when the skills were generated.

```markdown
---
name: { name }
description: { description }
metadata:
  author: Lumirelle
  version: '2026.1.1'
  source: Generated from {source-url}, scripts located at https://github.com/lumirelle/skills
---

> The skill is based on {project} v{version}, generated at {date}.

// Some concise summary/context/introduction of the project

## Core References

| Topic           | Description                                       | Reference                                        |
| --------------- | ------------------------------------------------- | ------------------------------------------------ |
| Markdown Syntax | Slide separators, frontmatter, notes, code blocks | [core-syntax](references/core-syntax.md)         |
| Animations      | v-click, v-clicks, motion, transitions            | [core-animations](references/core-animations.md) |
| Headmatter      | Deck-wide configuration options                   | [core-headmatter](references/core-headmatter.md) |

## Features

### Feature a

| Topic             | Description              | Reference                                |
| ----------------- | ------------------------ | ---------------------------------------- |
| Feature A Editor  | Description of feature a | [feature-a](references/feature-a-foo.md) |
| Feature A Preview | Description of feature b | [feature-b](references/feature-a-bar.md) |

### Feature b

| Topic     | Description              | Reference                                |
| --------- | ------------------------ | ---------------------------------------- |
| Feature B | Description of feature b | [feature-b](references/feature-b-bar.md) |

// ...
```

### `GENERATION.md`

Tracking metadata for generated skills (Type 1):

```markdown
# Generation Info

- **Source:** `sources/{project}`
- **Git SHA:** `abc123def456...`
- **Generated:** 2024-01-15
```

### `SYNC.md`

Tracking metadata for synced skills (Type 2):

```markdown
# Sync Info

- **Source:** `vendor/{project}/skills/{skill-name}`
- **Git SHA:** `abc123def456...`
- **Synced:** 2024-01-15
```

### `references/*.md`

Individual skill files. One concept per file.

At the end of the file, include the reference links to the source documentation.

```markdown
---
name: { name }
description: { description }
---

# {Concept Name}

Brief description of what this skill covers.

## Usage

Code examples and practical patterns.

## Key Points

- Important detail 1
- Important detail 2

<!--
Source references:
- {source-url}
- {source-url}
- {source-url}
-->
```

## Writing Guidelines

When generating skills (Type 1 only):

1. **Rewrite for agents** - Don't copy docs verbatim; synthesize for LLM consumption
2. **Be practical** - Focus on usage patterns and code examples
3. **Be concise** - Remove fluff, keep essential information
4. **One concept per file** - Split large topics into separate skill files
5. **Include code** - Always provide working code examples
6. **Explain why** - Not just how to use, but when and why

## Commit Conventions

Skills are this project's source code. Classify a commit by the change it makes to the
skill catalog, not by which files it touches:

| Change                                                                  | Type            |
| ----------------------------------------------------------------------- | --------------- |
| Add a skill, or sync a vendor skill whose content changed               | `feat`          |
| Delete a skill                                                          | breaking change |
| Move or rename a skill without changing what it does or how it installs | `refactor`      |
| Anything not related to skills (tooling, docs, configuration)           | `chore`         |

Two consequences worth stating:

- A vendor sync that only bumps the SHA in `SYNC.md` is `chore`; if the skill's content
  changed, it is `feat`.
- Moving a skill between categories is `refactor` even though `meta.ts` and `README.md`
  change, because the installed skill and its behavior stay the same.

Mark a deletion as a breaking change with `!` in the subject (for example
`feat!: remove <skill>`) and a `BREAKING CHANGE:` footer naming what integrators must drop.

## Supported Projects

See `meta.ts` for the canonical list of projects and their repository URLs.

## Agent skills

### Issue tracker

Issues for this repo live as GitHub issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles map to their same-named labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
