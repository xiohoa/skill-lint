# skill-lint

Lint [Agent Skill](https://agentskills.io) `SKILL.md` files before you ship them — frontmatter, naming, description triggers and broken links. Zero dependencies, Node ≥ 18.

> 中文简介：一个检查 Agent Skill（`SKILL.md`）的小工具。技能写错了往往不会报错，只会「不被触发」——`name` 格式不对、`description` 没写什么时候用、引用的文件不存在，都会让技能悄悄失效。`skill-lint` 把这些问题在提交前找出来。

## Why

A broken skill rarely crashes. It just never gets loaded:

- `name` with uppercase letters or underscores → loader rejects or ignores it
- `description` that says what it does but never **when** to use it → the agent never picks it
- a typo'd frontmatter key (`descriptoin:`) → silently dropped
- links to `references/...` files that don't exist → dead instructions
- TODO placeholders left in the body

skill-lint checks all of these in one pass, over a single skill or a whole collection.

## Install

```bash
git clone https://github.com/xiohoa/skill-lint.git
cd skill-lint
node bin/skill-lint.js --help
```

No `npm install` needed — there are no dependencies. Or link it as a command:

```bash
npm link   # then just run: skill-lint <paths>
```

## Usage

```bash
# Check one skill
skill-lint path/to/my-skill

# Check a whole collection (searched recursively for SKILL.md)
skill-lint ~/.claude/skills

# Machine-readable output for scripts / CI
skill-lint ~/.claude/skills --format json

# Fail on warnings too
skill-lint path/to/my-skill --strict
```

Exit codes: `0` clean, `1` errors found (or warnings with `--strict`), `2` bad usage — so it drops straight into CI or a pre-commit hook.

### Demo

```console
$ skill-lint examples/bad-skill
examples/bad-skill/SKILL.md
  error [name/format] `name` "Bad_Skill" must be lowercase letters, digits and single hyphens (no leading, trailing or consecutive hyphens).
  error [description/missing] Frontmatter is missing a `description`. Agents use it to decide when to load the skill.
  warn  [frontmatter/unknown-key] Unknown frontmatter key `descriptoin` — typo, or a field your loader will ignore?
  warn  [body/placeholder] Body still contains TODO/TBD/FIXME placeholders.
  error [links/broken] Relative link "references/guide.md" does not exist next to the skill.

1 skill(s) checked, 3 error(s), 2 warning(s).
```

```console
$ skill-lint examples/good-skill
ok    examples/good-skill/SKILL.md

1 skill(s) checked, 0 error(s), 0 warning(s).
```

## Rules

| Rule | Level | What it catches |
| --- | --- | --- |
| `frontmatter/missing` | error | No `---` YAML block at the top |
| `name/missing` / `name/format` / `name/too-long` | error | Missing name, or not lowercase-hyphen format, or over 64 chars |
| `name/folder-mismatch` | warning | `name` differs from its folder name |
| `description/missing` / `description/too-long` | error | Missing description, or over the limit (default 1024, `--max-description`) |
| `description/too-short` / `description/no-trigger` | warning | Description too vague, or never says when to use the skill |
| `frontmatter/unknown-key` | warning | Unrecognized key — usually a typo |
| `body/empty` | error | No instructions in the body |
| `body/too-long` / `body/no-headings` / `body/placeholder` | warning | Over 500 lines (split into referenced files), no headings, TODO/TBD left behind |
| `links/broken` | error | Relative Markdown link/image target that doesn't exist |
| `path/missing` / `path/no-skills` | error | Given path doesn't exist, or contains no `SKILL.md` |

## Use in CI

```yaml
- uses: actions/checkout@v4
- uses: actions/setup-node@v4
  with:
    node-version: 22
- run: npx --yes github:xiohoa/skill-lint skills/ --strict
```

## Development

```bash
npm test                    # node:test suite, no dependencies
npm run lint:examples       # lint the bundled good example
```

## License

[MIT](LICENSE)
