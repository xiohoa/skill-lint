'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { parseFrontmatter, lintPaths } = require('../src/lint');
const { main } = require('../bin/skill-lint');

function makeSkill(t, folder, content, extraFiles = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-lint-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), content);
  for (const [name, body] of Object.entries(extraFiles)) {
    const target = path.join(dir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, body);
  }
  return dir;
}

const GOOD = `---
name: good-skill
description: Format release notes from a changelog. Use when the user asks for release notes or a version summary.
license: MIT
---

# Good Skill

## Steps

1. Read the changelog.
2. Group entries by type. See [the template](references/template.md).
`;

test('a well-formed skill passes with no issues', (t) => {
  const dir = makeSkill(t, 'good-skill', GOOD, { 'references/template.md': '# Template\n' });
  const report = lintPaths([dir]);
  assert.equal(report.filesChecked, 1);
  assert.equal(report.errors, 0);
  assert.equal(report.warnings, 0);
});

test('missing frontmatter is an error', (t) => {
  const dir = makeSkill(t, 'plain', '# Just a heading\n\nNo frontmatter here.\n');
  const report = lintPaths([dir]);
  assert.equal(report.errors, 1);
  assert.equal(report.results[0].issues[0].rule, 'frontmatter/missing');
});

test('bad name format and missing description are errors', (t) => {
  const dir = makeSkill(t, 'Bad_Name', '---\nname: Bad_Name\n---\n\n# Body\n\nText.\n');
  const rules = lintPaths([dir]).results[0].issues.map((i) => i.rule);
  assert.ok(rules.includes('name/format'));
  assert.ok(rules.includes('description/missing'));
});

test('name/folder mismatch and no trigger wording are warnings', (t) => {
  const content = `---
name: other-name
description: Formats release notes from a changelog file into grouped sections.
---

# Skill

Do the thing.
`;
  const dir = makeSkill(t, 'my-skill', content);
  const report = lintPaths([dir]);
  const rules = report.results[0].issues.map((i) => i.rule);
  assert.equal(report.errors, 0);
  assert.ok(rules.includes('name/folder-mismatch'));
  assert.ok(rules.includes('description/no-trigger'));
});

test('broken relative links are errors, external links are ignored', (t) => {
  const content = GOOD.replace('references/template.md', 'references/missing.md')
    + '\nDocs: [site](https://example.com) and [anchor](#steps).\n';
  const dir = makeSkill(t, 'good-skill', content);
  const report = lintPaths([dir]);
  assert.equal(report.errors, 1);
  assert.equal(report.results[0].issues[0].rule, 'links/broken');
});

test('over-long description, placeholders and unknown keys are flagged', (t) => {
  const content = `---
name: long-skill
description: Use when ${'x'.repeat(1100)}
descriptoin: typo key
---

# Skill

TODO: write the steps.
`;
  const dir = makeSkill(t, 'long-skill', content);
  const rules = lintPaths([dir]).results[0].issues.map((i) => i.rule);
  assert.ok(rules.includes('description/too-long'));
  assert.ok(rules.includes('frontmatter/unknown-key'));
  assert.ok(rules.includes('body/placeholder'));
});

test('empty body is an error', (t) => {
  const dir = makeSkill(t, 'empty-skill',
    '---\nname: empty-skill\ndescription: Use when testing empty bodies in skill files.\n---\n');
  const rules = lintPaths([dir]).results[0].issues.map((i) => i.rule);
  assert.ok(rules.includes('body/empty'));
});

test('missing path and empty directory are errors', (t) => {
  const missing = lintPaths(['/definitely/not/here']);
  assert.equal(missing.results[0].issues[0].rule, 'path/missing');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-lint-empty-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const empty = lintPaths([root]);
  assert.equal(empty.results[0].issues[0].rule, 'path/no-skills');
});

test('frontmatter parser handles quotes, lists and nested maps', () => {
  const parsed = parseFrontmatter(`---
name: "quoted-name"
description: 'Single quoted description, use when testing.'
tags: [one, two]
metadata:
  version: "1.0"
  author: someone
allowed-tools:
  - Read
  - Grep
---

# Body
`);
  assert.equal(parsed.data.name, 'quoted-name');
  assert.deepEqual(parsed.data.tags, ['one', 'two']);
  assert.equal(parsed.data.metadata.version, '1.0');
  assert.deepEqual(parsed.data['allowed-tools'], ['Read', 'Grep']);
  assert.match(parsed.body, /# Body/);
});

test('CLI exit codes: 0 clean, 1 errors, 1 warnings under --strict, 2 bad usage', (t) => {
  const good = makeSkill(t, 'good-skill', GOOD, { 'references/template.md': '# T\n' });
  const warnOnly = makeSkill(t, 'my-skill', `---
name: other-name
description: Formats release notes from a changelog file into grouped sections.
---

# Skill

Do the thing.
`);
  const bad = makeSkill(t, 'plain', '# No frontmatter\n');
  const quiet = () => {};
  const originalWrite = process.stdout.write;
  process.stdout.write = quiet;
  try {
    assert.equal(main([good]), 0);
    assert.equal(main([warnOnly]), 0);
    assert.equal(main([warnOnly, '--strict']), 1);
    assert.equal(main([bad]), 1);
    assert.equal(main(['--nope']), 2);
    assert.equal(main(['--format', 'yaml']), 2);
  } finally {
    process.stdout.write = originalWrite;
  }
});
