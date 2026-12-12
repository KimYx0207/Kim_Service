import os from 'node:os';
import path from 'node:path';

// A null project agent directory means the client reads roles as skill bundles.
const TARGETS = {
  claude: { home: '.claude', skills: '.claude', agents: '.claude', env: ['CLAUDE_CONFIG_DIR', 'CLAUDE_HOME'] },
  codex: { home: '.codex', skills: '.agents', agents: '.codex', env: ['CODEX_HOME'] },
  cursor: { home: '.cursor', skills: '.cursor', agents: '.cursor', env: ['CURSOR_HOME'] },
  antigravity: { home: '.gemini/config', skills: '.agents', agents: null, env: ['ANTIGRAVITY_HOME'] },
  gemini: { home: '.gemini', skills: '.agents', agents: '.gemini', env: ['GEMINI_HOME'] },
  openclaw: { home: '.openclaw', skills: 'openclaw', agents: null, env: ['OPENCLAW_HOME'] }
};

export const SUPPORTED_TARGETS = Object.freeze(Object.keys(TARGETS));
export const DEFAULT_TARGET = 'claude';

export function resolveTargetPaths({ target, scope, projectDir, env = process.env, userHome = os.homedir() }) {
  if (!SUPPORTED_TARGETS.includes(target)) {
    throw new Error('Unsupported --target "' + target + '". Choose one of: ' + SUPPORTED_TARGETS.join(', '));
  }
  if (!['global', 'project'].includes(scope)) throw new Error('Unsupported --scope: ' + scope + '. Choose project or global.');
  const spec = TARGETS[target];
  const global = scope === 'global';
  let root = path.resolve(projectDir);
  if (global) {
    const override = env['META_KIM_' + target.toUpperCase() + '_HOME']?.trim();
    const geminiHome = target === 'gemini' && env.GEMINI_CLI_HOME?.trim();
    root = path.resolve(override || (geminiHome && path.join(geminiHome, '.gemini')) ||
      spec.env.map(key => env[key]?.trim()).find(Boolean) || path.join(userHome, spec.home));
  }
  const agentRoot = global ? root : path.join(root, spec.agents ?? spec.skills);
  return {
    root,
    skillsDir: path.join(global ? root : path.join(root, spec.skills), 'skills'),
    agentsDir: spec.agents && path.join(agentRoot, 'agents'),
    bundleDir: path.join(agentRoot, 'kim-service'),
    agentFormat: !spec.agents ? 'skill-bundle' : target === 'codex' ? 'codex-toml' : 'markdown'
  };
}
