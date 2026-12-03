export interface VendorSkillMeta {
  official?: boolean
  source: string
  skillsPath?: string // Optional custom path to skills directory (default: 'skills')
  licensePath?: string // Optional license file relative to the repo root (default: the first LICENSE* found at the root)
  include?: string[] // Optional glob whitelist of files to copy, relative to the skill directory (default: copy everything)
  skills: Record<string, string> // sourceSkillName -> outputSkillName
}

/**
 * Repositories to clone as submodules and generate skills from source
 */
export const submodules = {}

/**
 * Already generated skills, sync with their `skills/` directory
 */
export const vendors: Record<string, VendorSkillMeta> = {
  'mattapocock': {
    source: 'https://github.com/mattpocock/skills',
    skills: {
      // -- DISABLE MODEL INVOCATION --
      'engineering/ask-matt': 'starting/ask-matt',
      'engineering/setup-matt-pocock-skills': 'starting/setup-matt-pocock-skills',
      'engineering/wayfinder': 'shaping/wayfinder',
      'engineering/grill-with-docs': 'shaping/grill-with-docs',
      'productivity/grill-me': 'shaping/grill-me',
      'productivity/to-questionnaire': 'shaping/to-questionnaire',
      'productivity/teach': 'shaping/teach',
      'productivity/handoff': 'shaping/handoff',
      'productivity/wait-what': 'shaping/wait-what',
      'engineering/to-spec': 'building/to-spec',
      'engineering/to-tickets': 'building/to-tickets',
      'engineering/implement': 'building/implement',
      'engineering/implement-spec': 'building/implement-spec',
      'engineering/retro': 'maintaining/retro',
      'engineering/improve-codebase-architecture': 'maintaining/improve-codebase-architecture',
      'engineering/triage': 'maintaining/triage',
      // -- MODEL INVOCATION --
      'productivity/writing-for-agents': 'starting/writing-for-agents',
      'engineering/prototype': 'shaping/prototype',
      'engineering/research': 'shaping/research',
      'productivity/grilling': 'shaping/grilling',
      'engineering/domain-modeling': 'shaping/domain-modeling',
      'engineering/tdd': 'shaping/tdd',
      'engineering/code-review': 'building/code-review',
      'engineering/wizard': 'building/wizard',
      'engineering/pr': 'building/pr',
      'misc/migrate-to-shoehorn': 'building/migrate-to-shoehorn',
      'engineering/diagnosing-bugs': 'maintaining/diagnosing-bugs',
      'engineering/codebase-design': 'maintaining/codebase-design',
    },
  },
  'cursor-plugins': {
    source: 'https://github.com/cursor/plugins',
    skillsPath: 'pstack/skills',
    licensePath: 'pstack/LICENSE',
    skills: {
      // -- DISABLE MODEL INVOCATION --
      unslop: 'shaping/unslop',
    },
  },
  'web-design-guidelines': {
    source: 'https://github.com/vercel-labs/agent-skills',
    skills: {
      // -- MODEL INVOCATION --
      'web-design-guidelines': 'maintaining/web-design-guidelines',
    },
  },
  'modern-web-guidance': {
    source: 'https://github.com/GoogleChrome/modern-web-guidance',
    include: ['SKILL.md'],
    skills: {
      // -- MODEL INVOCATION --
      'modern-web-guidance': 'building/modern-web-guidance',
    },
  },
  'agent-browser': {
    source: 'https://github.com/vercel-labs/agent-browser',
    skills: {
      // -- MODEL INVOCATION --
      'agent-browser': 'toolchain/agent-browser',
    },
  },
  'agent-desktop': {
    source: 'https://github.com/vercel-labs/agent-desktop',
    skills: {
      // -- MODEL INVOCATION --
      'agent-desktop': 'toolchain/agent-desktop',
    },
  },
}

/**
 * Hand-written skills with Lumirelle's preferences/tastes/recommendations
 */
export const manual = [
  // -- DISABLE MODEL INVOCATION --
  'maintaining/justbump',
  // -- MODEL INVOCATION --
  'toolchain/mise',
]
