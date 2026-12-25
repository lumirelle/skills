import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, matchesGlob, relative, sep } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import * as p from '@clack/prompts'
import { manual, submodules, vendors } from '../meta.ts'

const root = join(import.meta.dirname, '..')

// Submodules are checked out with the host's `core.autocrlf`, and `cpSync` copies raw
// bytes, so their CRLF endings land in this repo even though `.gitattributes` says LF.
// Normalize text files after copying so the worktree matches the attribute.
const TEXT_EXTENSIONS = new Set([
  '.cjs',
  '.css',
  '.html',
  '.js',
  '.json',
  '.jsonc',
  '.md',
  '.mdx',
  '.mjs',
  '.py',
  '.sh',
  '.toml',
  '.ts',
  '.tsx',
  '.txt',
  '.yaml',
  '.yml',
])

function normalizeEol(filePath: string): void {
  if (!TEXT_EXTENSIONS.has(extname(filePath).toLowerCase())) return

  const content = readFileSync(filePath, 'utf8')
  const normalized = content.replaceAll('\r\n', '\n')
  if (normalized !== content) writeFileSync(filePath, normalized)
}

function exec(cmd: string, cwd = root): string {
  return execSync(cmd, { cwd, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
}

function execSafe(cmd: string, cwd = root): string | null {
  try {
    return exec(cmd, cwd)
  } catch {
    return null
  }
}

function getGitSha(dir: string): string | null {
  return execSafe('git rev-parse HEAD', dir)
}

// Submodules sit in detached HEAD, where the upstream tracking ref (`@{u}`) does
// not exist, so upstream is resolved from the remote's default branch instead.
function getUpstreamRef(dir: string): string | null {
  const symbolic = execSafe('git symbolic-ref --quiet refs/remotes/origin/HEAD', dir)
  if (symbolic !== null) return symbolic

  // origin/HEAD is only written at clone time; ask the remote when it is missing.
  const lsRemote = execSafe('git ls-remote --symref origin HEAD', dir)
  const match = lsRemote?.match(/^ref:\s+refs\/heads\/(?<branch>\S+)\s+HEAD$/m)
  const branch = match?.groups?.branch
  if (branch === undefined) return null
  return `refs/remotes/origin/${branch}`
}

function submoduleExists(path: string): boolean {
  const gitmodules = join(root, '.gitmodules')
  if (!existsSync(gitmodules)) return false
  const content = readFileSync(gitmodules, 'utf8')
  return content.includes(`path = ${path}`)
}

const RE_SUBMODULE_PATH = /path\s*=\s*(?<path>.+)/g

function getExistingSubmodulePaths(): string[] {
  const gitmodules = join(root, '.gitmodules')
  if (!existsSync(gitmodules)) return []
  const content = readFileSync(gitmodules, 'utf8')
  const matches = content.matchAll(RE_SUBMODULE_PATH)
  return Array.from(matches, (match) => match.groups?.path?.trim() ?? '')
}

function removeSubmodule(submodulePath: string): void {
  // Deinitialize the submodule
  execSafe(`git submodule deinit -f ${submodulePath}`)
  // Remove from .git/modules
  const gitModulesPath = join(root, '.git', 'modules', submodulePath)
  if (existsSync(gitModulesPath)) {
    rmSync(gitModulesPath, { recursive: true })
  }
  // Remove from working tree and .gitmodules
  exec(`git rm -f ${submodulePath}`)
}

interface Project {
  name: string
  url: string
  type: 'source' | 'vendor'
  path: string
}

interface VendorConfig {
  source: string
  skillsPath?: string // Optional custom path to skills directory (default: 'skills')
  licensePath?: string // Optional license file relative to the repo root (default: the first LICENSE* found at the root)
  include?: string[] // Optional glob whitelist of files to copy, relative to the skill directory
  skills: Record<string, string> // sourceSkillName -> outputSkillName
}

async function initSubmodules(skipPrompt = false) {
  const allProjects: Project[] = [
    ...Object.entries(submodules).map(([name, url]) => ({
      name,
      url,
      type: 'source' as const,
      path: `sources/${name}`,
    })),
    ...Object.entries(vendors).map(([name, config]) => ({
      name,
      url: (config as VendorConfig).source,
      type: 'vendor' as const,
      path: `vendor/${name}`,
    })),
  ]

  const spinner = p.spinner()

  // Check for extra submodules that are not in meta.ts
  const existingSubmodulePaths = getExistingSubmodulePaths()
  const expectedPaths = new Set(allProjects.map((project) => project.path))
  const extraSubmodules = existingSubmodulePaths.filter((path) => !expectedPaths.has(path))

  if (extraSubmodules.length > 0) {
    p.log.warn(`Found ${extraSubmodules.length} submodule(s) not in meta.ts:`)
    for (const path of extraSubmodules) {
      p.log.message(`  - ${path}`)
    }

    const shouldRemove = skipPrompt
      ? true
      : await p.confirm({
          message: 'Remove these extra submodules?',
          initialValue: true,
        })

    if (p.isCancel(shouldRemove)) {
      p.cancel('Cancelled')
      return
    }

    if (shouldRemove) {
      for (const submodulePath of extraSubmodules) {
        spinner.start(`Removing submodule: ${submodulePath}`)
        try {
          removeSubmodule(submodulePath)
          spinner.stop(`Removed: ${submodulePath}`)
        } catch (error) {
          spinner.stop(`Failed to remove ${submodulePath}: ${String(error)}`)
        }
      }
    }
  }

  const existingProjects = allProjects.filter((project) => submoduleExists(project.path))
  const newProjects = allProjects.filter((project) => !submoduleExists(project.path))

  if (newProjects.length === 0) {
    p.log.info('All submodules already initialized')
    return
  }

  const selected = skipPrompt
    ? newProjects
    : await p.multiselect({
        message: 'Select projects to initialize',
        options: newProjects.map((project) => ({
          value: project,
          label: `${project.name} (${project.type})`,
          hint: project.url,
        })),
        initialValues: newProjects,
      })

  if (p.isCancel(selected)) {
    p.cancel('Cancelled')
    return
  }

  for (const project of selected) {
    spinner.start(`Adding submodule: ${project.name}`)

    // Ensure parent directory exists
    const parentDir = join(root, dirname(project.path))
    if (!existsSync(parentDir)) {
      mkdirSync(parentDir, { recursive: true })
    }

    try {
      exec(`git submodule add ${project.url} ${project.path}`)
      spinner.stop(`Added: ${project.name}`)
    } catch (error) {
      spinner.stop(`Failed to add ${project.name}: ${String(error)}`)
    }
  }

  p.log.success('Submodules initialized')

  if (existingProjects.length > 0) {
    p.log.info(`Already initialized: ${existingProjects.map((project) => project.name).join(', ')}`)
  }
}

function syncSubmodules() {
  const spinner = p.spinner()

  // Update all submodules.
  // Use the default `--checkout`, NOT `--merge`: submodules sit in detached HEAD,
  // so `--merge` creates a local-only merge commit whenever the pinned commit has
  // diverged from the remote tip. That commit is referenced by no remote branch,
  // so a fresh `git clone --recurse-submodules` fails to check it out.
  spinner.start('Updating submodules...')
  try {
    exec('git submodule update --remote')
    spinner.stop('Submodules updated')
  } catch (error) {
    spinner.stop(`Failed to update submodules: ${String(error)}`)
    return
  }

  // Sync Type 2 skills
  for (const [vendorName, config] of Object.entries(vendors)) {
    const vendorConfig = config as VendorConfig
    const vendorPath = join(root, 'vendor', vendorName)
    const skillsBasePath = vendorConfig.skillsPath ?? 'skills'
    const vendorSkillsPath = join(vendorPath, skillsBasePath)

    if (!existsSync(vendorPath)) {
      p.log.warn(`Vendor submodule not found: ${vendorName}. Run init first.`)
      continue
    }

    if (!existsSync(vendorSkillsPath)) {
      p.log.warn(`No skills directory in vendor/${vendorName}/${skillsBasePath}/`)
      continue
    }

    // Sync each specified skill
    for (const [sourceSkillName, outputSkillName] of Object.entries(vendorConfig.skills)) {
      const sourceSkillPath = join(vendorSkillsPath, sourceSkillName)
      const outputPath = join(root, 'skills', outputSkillName)

      if (!existsSync(sourceSkillPath)) {
        p.log.warn(`Skill not found: vendor/${vendorName}/skills/${sourceSkillName}`)
        continue
      }

      spinner.start(`Syncing skill: ${sourceSkillName} → ${outputSkillName}`)

      // Remove existing output directory to ensure clean sync
      if (existsSync(outputPath)) {
        rmSync(outputPath, { recursive: true })
      }
      mkdirSync(outputPath, { recursive: true })

      // Copy all files from source skill to output. `include` is a whitelist: a defined
      // list copies only matching files; the default leaves it undefined and copies all.
      const include = vendorConfig.include
      const files = readdirSync(sourceSkillPath, { recursive: true, withFileTypes: true })
      for (const file of files) {
        if (!file.isFile()) continue

        const fullPath = join(file.parentPath, file.name)
        const relativePath = relative(sourceSkillPath, fullPath).split(sep).join('/')
        if (include !== undefined && !include.some((pattern) => matchesGlob(relativePath, pattern))) {
          continue
        }

        const destPath = join(outputPath, relativePath)

        // Ensure destination directory exists
        const destDir = dirname(destPath)
        if (!existsSync(destDir)) {
          mkdirSync(destDir, { recursive: true })
        }

        cpSync(fullPath, destPath)
        normalizeEol(destPath)
      }

      // Copy the LICENSE file: the configured one when a monorepo licenses its packages
      // individually, otherwise the first one found at the vendor repo root.
      const licenseNames =
        vendorConfig.licensePath === undefined
          ? ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license', 'license.md', 'license.txt']
          : [vendorConfig.licensePath]
      for (const licenseName of licenseNames) {
        const licensePath = join(vendorPath, licenseName)
        if (existsSync(licensePath)) {
          const licenseDest = join(outputPath, 'LICENSE.md')
          cpSync(licensePath, licenseDest)
          normalizeEol(licenseDest)
          break
        }
      }

      // Update SYNC.md (instead of GENERATION.md for vendored skills)
      const sha = getGitSha(vendorPath)
      const syncPath = join(outputPath, 'SYNC.md')
      const date = new Date().toISOString().split('T')[0]

      const syncContent = `# Sync Info

- **Source:** \`vendor/${vendorName}/${skillsBasePath}/${sourceSkillName}\`
- **Git SHA:** \`${sha}\`
- **Synced:** ${date}
`

      writeFileSync(syncPath, syncContent)

      spinner.stop(`Synced: ${sourceSkillName} → ${outputSkillName}`)
    }
  }

  p.log.success('All skills synced')
}

const MARKETPLACE_MANIFEST_REL = '.claude-plugin/marketplace.json'
const MARKETPLACE_MANIFEST = join(root, MARKETPLACE_MANIFEST_REL)

interface MarketplaceManifest {
  plugins?: { name?: string; skills?: string[] }[]
}

function isMarketplaceManifest(value: unknown): value is MarketplaceManifest {
  if (typeof value !== 'object' || value === null || !('plugins' in value)) return false
  const { plugins } = value
  if (plugins === undefined) return true
  if (!Array.isArray(plugins)) return false
  return plugins.every((plugin: unknown) => {
    if (typeof plugin !== 'object' || plugin === null) return false
    if ('name' in plugin && plugin.name !== undefined && typeof plugin.name !== 'string') return false
    if ('skills' in plugin && plugin.skills !== undefined) {
      const { skills } = plugin
      if (!Array.isArray(skills) || !skills.every((skill: unknown) => typeof skill === 'string')) {
        return false
      }
    }
    return true
  })
}

// The manifest drives the installer's grouping and fails silently by design: a path that
// no longer resolves drops its skill into the CLI's `Other` bucket without an error. Only
// the listed-to-missing direction is checkable - a skill absent from the manifest is a
// deliberate "install it per project" decision, not a defect.
function checkMarketplacePlugins(): string[] {
  if (!existsSync(MARKETPLACE_MANIFEST)) {
    return [`${MARKETPLACE_MANIFEST_REL} is missing, so the installer shows one flat list`]
  }

  let manifest: MarketplaceManifest
  try {
    const parsed: unknown = JSON.parse(readFileSync(MARKETPLACE_MANIFEST, 'utf8'))
    if (!isMarketplaceManifest(parsed)) {
      return [`${MARKETPLACE_MANIFEST_REL} has an invalid shape`]
    }
    manifest = parsed
  } catch (error) {
    return [`${MARKETPLACE_MANIFEST_REL} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`]
  }

  const problems: string[] = []
  for (const plugin of manifest.plugins ?? []) {
    for (const skillPath of plugin.skills ?? []) {
      // The CLI skips any path that does not start with './', quietly losing the grouping.
      if (!skillPath.startsWith('./')) {
        problems.push(`${plugin.name ?? '(unnamed plugin)'}: ${skillPath} must start with './'`)
        continue
      }
      if (!existsSync(join(root, skillPath, 'SKILL.md'))) {
        problems.push(`${plugin.name ?? '(unnamed plugin)'}: ${skillPath} has no SKILL.md`)
      }
    }
  }

  return problems
}

function checkUpdates() {
  const spinner = p.spinner()

  // Local and offline, so it runs before the fetch: a failed fetch must not hide it.
  const manifestProblems = checkMarketplacePlugins()
  if (manifestProblems.length > 0) {
    process.exitCode = 1
    p.log.error('Install grouping is broken:')
    for (const problem of manifestProblems) {
      p.log.message(`  - ${problem}`)
    }
  } else {
    p.log.success('Install grouping paths all resolve')
  }

  spinner.start('Fetching remote changes...')

  try {
    exec('git submodule foreach git fetch')
    spinner.stop('Fetched remote changes')
  } catch (error) {
    spinner.stop(`Failed to fetch: ${String(error)}`)
    return
  }

  const updates: { name: string; type: string; behind: number }[] = []

  const countBehind = (dir: string): number => {
    const upstream = getUpstreamRef(dir)
    if (upstream === null) {
      p.log.warn(`Could not resolve the upstream branch for ${dir}`)
      return 0
    }

    const behind = execSafe(`git rev-list HEAD..${upstream} --count`, dir)
    return behind === null ? 0 : Number.parseInt(behind)
  }

  // Check sources
  for (const name of Object.keys(submodules)) {
    const path = join(root, 'sources', name)
    if (!existsSync(path)) continue

    const count = countBehind(path)
    if (count > 0) {
      updates.push({ name, type: 'source', behind: count })
    }
  }

  // Check vendors
  for (const [name, config] of Object.entries(vendors)) {
    const vendorConfig = config as VendorConfig
    const path = join(root, 'vendor', name)
    if (!existsSync(path)) continue

    const count = countBehind(path)
    if (count > 0) {
      const skillNames = Object.values(vendorConfig.skills).join(', ')
      updates.push({ name: `${name} (${skillNames})`, type: 'vendor', behind: count })
    }
  }

  if (updates.length === 0) {
    p.log.success('All submodules are up to date')
  } else {
    p.log.info('Updates available:')
    for (const update of updates) {
      p.log.message(`  ${update.name} (${update.type}): ${update.behind} commits behind`)
    }
  }
}

function getExpectedSkillNames(): Set<string> {
  const expected = new Set<string>()

  // Skills from submodules (generated skills use same name as submodule key)
  for (const name of Object.keys(submodules)) {
    expected.add(name)
  }

  // Skills from vendors (use the output skill name)
  for (const config of Object.values(vendors)) {
    const vendorConfig = config as VendorConfig
    for (const outputName of Object.values(vendorConfig.skills)) {
      expected.add(outputName)
    }
  }

  // Manual skills
  for (const name of manual) {
    expected.add(name)
  }

  return expected
}

function getExistingSkillNames(): string[] {
  const skillsDir = join(root, 'skills')
  if (!existsSync(skillsDir)) return []

  // Skills live at skills/<category>/<skill>, so return that same shape. Listing the
  // top-level directories instead yields bare category names, which never match the
  // category/skill paths in meta.ts - every category then counts as "extra" and gets
  // removed wholesale, taking manual skills with it.
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((category) =>
      readdirSync(join(skillsDir, category.name), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => `${category.name}/${entry.name}`),
    )
}

async function cleanup(skipPrompt = false) {
  const spinner = p.spinner()
  let hasChanges = false

  // 1. Find and remove extra submodules
  const allProjects: Project[] = [
    ...Object.entries(submodules).map(([name, url]) => ({
      name,
      url,
      type: 'source' as const,
      path: `sources/${name}`,
    })),
    ...Object.entries(vendors).map(([name, config]) => ({
      name,
      url: (config as VendorConfig).source,
      type: 'vendor' as const,
      path: `vendor/${name}`,
    })),
  ]

  const existingSubmodulePaths = getExistingSubmodulePaths()
  const expectedSubmodulePaths = new Set(allProjects.map((project) => project.path))
  const extraSubmodules = existingSubmodulePaths.filter((path) => !expectedSubmodulePaths.has(path))

  if (extraSubmodules.length > 0) {
    p.log.warn(`Found ${extraSubmodules.length} submodule(s) not in meta.ts:`)
    for (const path of extraSubmodules) {
      p.log.message(`  - ${path}`)
    }

    const shouldRemove = skipPrompt
      ? true
      : await p.confirm({
          message: 'Remove these extra submodules?',
          initialValue: true,
        })

    if (p.isCancel(shouldRemove)) {
      p.cancel('Cancelled')
      return
    }

    if (shouldRemove) {
      hasChanges = true
      for (const submodulePath of extraSubmodules) {
        spinner.start(`Removing submodule: ${submodulePath}`)
        try {
          removeSubmodule(submodulePath)
          spinner.stop(`Removed: ${submodulePath}`)
        } catch (error) {
          spinner.stop(`Failed to remove ${submodulePath}: ${String(error)}`)
        }
      }
    }
  }

  // 2. Find and remove extra skills
  const existingSkills = getExistingSkillNames()
  const expectedSkills = getExpectedSkillNames()
  const extraSkills = existingSkills.filter((name) => !expectedSkills.has(name))

  if (extraSkills.length > 0) {
    p.log.warn(`Found ${extraSkills.length} skill(s) not in meta.ts:`)
    for (const name of extraSkills) {
      p.log.message(`  - skills/${name}`)
    }

    const shouldRemove = skipPrompt
      ? true
      : await p.confirm({
          message: 'Remove these extra skills?',
          initialValue: true,
        })

    if (p.isCancel(shouldRemove)) {
      p.cancel('Cancelled')
      return
    }

    if (shouldRemove) {
      hasChanges = true
      for (const skillName of extraSkills) {
        // Guard the blast radius: a bare name here is a category directory, and
        // removing it deletes every skill under it. Refuse loudly instead.
        if (!skillName.includes('/')) {
          spinner.stop(`Refusing to remove ${skillName}: not a category/skill path`)
          continue
        }

        spinner.start(`Removing skill: ${skillName}`)
        try {
          rmSync(join(root, 'skills', skillName), { recursive: true })
          spinner.stop(`Removed: skills/${skillName}`)
        } catch (error) {
          spinner.stop(`Failed to remove skills/${skillName}: ${String(error)}`)
        }
      }
    }
  }

  if (!hasChanges && extraSubmodules.length === 0 && extraSkills.length === 0) {
    p.log.success('Everything is clean, no unused submodules or skills found')
  } else if (hasChanges) {
    p.log.success('Cleanup completed')
  }
}

async function main() {
  const args = process.argv.slice(2)
  const skipPrompt = args.includes('-y') || args.includes('--yes')
  const command = args.find((arg) => !arg.startsWith('-'))

  // Handle subcommands directly
  if (command === 'init') {
    p.intro('Skills Manager - Init')
    await initSubmodules(skipPrompt)
    p.outro('Done')
    return
  }

  if (command === 'sync') {
    p.intro('Skills Manager - Sync')
    syncSubmodules()
    p.outro('Done')
    return
  }

  if (command === 'check') {
    p.intro('Skills Manager - Check')
    checkUpdates()
    p.outro('Done')
    return
  }

  if (command === 'cleanup') {
    p.intro('Skills Manager - Cleanup')
    await cleanup(skipPrompt)
    p.outro('Done')
    return
  }

  // No subcommand: show interactive menu (requires interaction)
  if (skipPrompt) {
    p.log.error('Command required when using -y flag')
    p.log.info('Available commands: init, sync, check, cleanup')
    process.exitCode = 1
    return
  }

  p.intro('Skills Manager')

  const action = await p.select({
    message: 'What would you like to do?',
    options: [
      { value: 'sync', label: 'Sync submodules', hint: 'Pull latest and sync Type 2 skills' },
      { value: 'init', label: 'Init submodules', hint: 'Add new submodules' },
      { value: 'check', label: 'Check updates', hint: 'See available updates' },
      { value: 'cleanup', label: 'Cleanup', hint: 'Remove unused submodules and skills' },
    ],
  })

  if (p.isCancel(action)) {
    p.cancel('Cancelled')
    return
  }

  switch (action) {
    case 'init': {
      await initSubmodules()
      break
    }
    case 'sync': {
      syncSubmodules()
      break
    }
    case 'check': {
      checkUpdates()
      break
    }
    case 'cleanup': {
      await cleanup()
      break
    }
  }

  p.outro('Done')
}

try {
  await main()
} catch (error) {
  console.error(error)
}
