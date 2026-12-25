'use strict';

const fs = require('node:fs');
const path = require('node:path');

const KNOWN_KEYS = new Set([
  'name', 'description', 'license', 'compatibility', 'metadata',
  'allowed-tools', 'version', 'author', 'tags', 'homepage',
]);

const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Parse the small YAML subset used in SKILL.md frontmatter:
 * `key: value` lines, quoted values, inline `[a, b]` lists,
 * block lists (`- item`) and one level of indented `key: value` maps.
 * Returns { data, body, raw } or null when there is no frontmatter block.
 */
function parseFrontmatter(text) {
  const normalized = text.replace(/^\uFEFF/, '');
  if (!normalized.startsWith('---')) return null;
  const end = normalized.indexOf('\n---', 3);
  if (end === -1) return null;
  const raw = normalized.slice(3, end).replace(/^\r?\n/, '');
  const body = normalized.slice(end + 4).replace(/^\r?\n/, '');
  const data = {};
  let currentKey = null;
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const listItem = line.match(/^\s+-\s+(.*)$/);
    if (listItem && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = [];
      data[currentKey].push(unquote(listItem[1].trim()));
      continue;
    }
    const nested = line.match(/^\s{2,}([\w-]+):\s*(.*)$/);
    if (nested && currentKey && !Array.isArray(data[currentKey])) {
      if (typeof data[currentKey] !== 'object' || data[currentKey] === null) {
        data[currentKey] = {};
      }
      data[currentKey][nested[1]] = unquote(nested[2].trim());
      continue;
    }
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) {
      currentKey = kv[1];
      const value = kv[2].trim();
      data[currentKey] = value === '' ? '' : parseScalar(value);
    }
  }
  return { data, body, raw };
}

function unquote(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseScalar(value) {
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((item) => unquote(item.trim()));
  }
  return unquote(value);
}

/** Extract relative Markdown link / image targets from the body. */
function relativeLinks(body) {
  const links = [];
  const re = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;
  while ((match = re.exec(body)) !== null) {
    const target = match[1].trim();
    if (
      target.startsWith('http://') || target.startsWith('https://') ||
      target.startsWith('mailto:') || target.startsWith('#') ||
      target.startsWith('data:')
    ) continue;
    links.push(target.split('#')[0]);
  }
  return links.filter(Boolean);
}

function issue(level, rule, message) {
  return { level, rule, message };
}

/**
 * Lint one SKILL.md file.
 * options: { maxDescription = 1024, minDescription = 20, maxBodyLines = 500 }
 * Returns { file, issues: [{level: 'error'|'warning', rule, message}] }
 */
function lintSkillFile(file, options = {}) {
  const maxDescription = options.maxDescription ?? 1024;
  const minDescription = options.minDescription ?? 20;
  const maxBodyLines = options.maxBodyLines ?? 500;
  const issues = [];
  const text = fs.readFileSync(file, 'utf8');
  const parsed = parseFrontmatter(text);

  if (!parsed) {
    issues.push(issue('error', 'frontmatter/missing',
      'No YAML frontmatter block (--- ... ---) at the top of the file.'));
    return { file, issues };
  }

  const { data, body } = parsed;
  const folderName = path.basename(path.dirname(path.resolve(file)));

  // --- name ---
  if (!data.name || typeof data.name !== 'string') {
    issues.push(issue('error', 'name/missing',
      'Frontmatter is missing a `name`.'));
  } else {
    if (data.name.length > 64) {
      issues.push(issue('error', 'name/too-long',
        `\`name\` is ${data.name.length} characters; the limit is 64.`));
    }
    if (!NAME_RE.test(data.name)) {
      issues.push(issue('error', 'name/format',
        `\`name\` "${data.name}" must be lowercase letters, digits and single hyphens (no leading, trailing or consecutive hyphens).`));
    } else if (folderName !== '.' && data.name !== folderName) {
      issues.push(issue('warning', 'name/folder-mismatch',
        `\`name\` "${data.name}" does not match its folder "${folderName}"; most loaders expect them to match.`));
    }
  }

  // --- description ---
  if (!data.description || typeof data.description !== 'string') {
    issues.push(issue('error', 'description/missing',
      'Frontmatter is missing a `description`. Agents use it to decide when to load the skill.'));
  } else {
    const description = data.description.trim();
    if (description.length > maxDescription) {
      issues.push(issue('error', 'description/too-long',
        `\`description\` is ${description.length} characters; the limit is ${maxDescription}.`));
    }
    if (description.length < minDescription) {
      issues.push(issue('warning', 'description/too-short',
        `\`description\` is only ${description.length} characters; say what the skill does and when to use it.`));
    }
    if (!/\b(when|use|using|whenever)\b/i.test(description) &&
        !/(当|用于|使用时|需要)/.test(description)) {
      issues.push(issue('warning', 'description/no-trigger',
        '`description` never says when to use the skill (try "Use when ..."). Trigger wording is what gets a skill loaded.'));
    }
  }

  // --- unknown keys (usually typos) ---
  for (const key of Object.keys(data)) {
    if (!KNOWN_KEYS.has(key)) {
      issues.push(issue('warning', 'frontmatter/unknown-key',
        `Unknown frontmatter key \`${key}\` — typo, or a field your loader will ignore?`));
    }
  }

  // --- body ---
  const bodyText = body.trim();
  if (!bodyText) {
    issues.push(issue('error', 'body/empty',
      'The skill body is empty; there are no instructions to load.'));
  } else {
    const lines = body.split(/\r?\n/).length;
    if (lines > maxBodyLines) {
      issues.push(issue('warning', 'body/too-long',
        `Body is ${lines} lines (over ${maxBodyLines}). Move detail into referenced files and link to them (progressive disclosure).`));
    }
    if (!/^#{1,6}\s/m.test(body)) {
      issues.push(issue('warning', 'body/no-headings',
        'Body has no Markdown headings; structure helps the agent scan the instructions.'));
    }
    if (/\b(TODO|TBD|FIXME|XXX)\b/.test(body)) {
      issues.push(issue('warning', 'body/placeholder',
        'Body still contains TODO/TBD/FIXME placeholders.'));
    }
  }

  // --- broken relative links ---
  const baseDir = path.dirname(path.resolve(file));
  for (const link of relativeLinks(body)) {
    const target = path.resolve(baseDir, decodeURIComponent(link));
    if (!fs.existsSync(target)) {
      issues.push(issue('error', 'links/broken',
        `Relative link "${link}" does not exist next to the skill.`));
    }
  }

  return { file, issues };
}

/** Find SKILL.md files under the given paths (files or directories). */
function collectSkillFiles(inputs) {
  const found = [];
  const missing = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.git')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === 'SKILL.md') found.push(full);
    }
  };
  for (const input of inputs) {
    if (!fs.existsSync(input)) { missing.push(input); continue; }
    const stat = fs.statSync(input);
    if (stat.isDirectory()) walk(input);
    else found.push(input);
  }
  return { files: [...new Set(found)].sort(), missing };
}

function lintPaths(inputs, options = {}) {
  const { files, missing } = collectSkillFiles(inputs);
  const results = files.map((file) => lintSkillFile(file, options));
  for (const input of missing) {
    results.push({
      file: input,
      issues: [issue('error', 'path/missing', `Path does not exist: ${input}`)],
    });
  }
  if (files.length === 0 && missing.length === 0) {
    results.push({
      file: inputs.join(', '),
      issues: [issue('error', 'path/no-skills', 'No SKILL.md files found under the given path(s).')],
    });
  }
  const errors = results.reduce(
    (sum, r) => sum + r.issues.filter((i) => i.level === 'error').length, 0);
  const warnings = results.reduce(
    (sum, r) => sum + r.issues.filter((i) => i.level === 'warning').length, 0);
  return { results, errors, warnings, filesChecked: files.length };
}

module.exports = { parseFrontmatter, relativeLinks, lintSkillFile, collectSkillFiles, lintPaths };
