# skill-lint

**检查 Agent Skill（`SKILL.md`）写得对不对的小工具 —— 在发布前把格式错误找出来。**

Lint your Agent Skill (`SKILL.md`) files before you ship them — frontmatter, naming, description triggers and broken links.

[![CI](https://github.com/xiohoa/skill-lint/actions/workflows/ci.yml/badge.svg)](https://github.com/xiohoa/skill-lint/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![Dependencies](https://img.shields.io/badge/dependencies-0-orange)

语言 / Language：JavaScript（Node.js ≥ 18），零依赖，不用 `npm install`。

---

## 这是什么？解决什么问题？

现在很多 AI 工具（Claude Code 等）支持 **Agent Skill**：一个文件夹里放一个 `SKILL.md`，AI 会根据里面的 `name` 和 `description` 决定什么时候加载这个技能。

问题是：技能写错了**往往不会报错，只会悄悄失效**——AI 永远不会触发它，你还以为是 AI 不聪明。常见坑：

- `name` 里有大写字母或下划线（`Bad_Skill`）→ 加载器直接忽略
- `description` 只写了「做什么」，没写「什么时候用」→ AI 不知道何时该选它
- frontmatter 字段名拼错（`descriptoin:`）→ 被静默丢弃
- 正文里引用的文件不存在（`references/guide.md`）→ 指令是死的
- 正文里留着 TODO 占位符没删

`skill-lint` 就是在你发布技能之前，一次把这些问题全部查出来。可以查单个技能，也可以递归查一整个技能库。

## 特性

- ✅ **零依赖**：克隆下来就能跑，不用装任何包
- 🔍 **查得全**：命名格式、description 触发词、frontmatter 拼写、失效链接、TODO 占位，一次查完
- 📂 **批量检查**：给一个目录，自动递归找里面所有 `SKILL.md`
- 🤖 **适合 CI**：支持 JSON 输出和明确的退出码（0 干净 / 1 有错 / 2 用法错误），可直接接进 GitHub Actions 或 pre-commit
- 🧪 **带测试和示例**：10 个单元测试，另附一个写对的和一个写错的示例技能

## 快速开始

```bash
# 1. 克隆仓库
git clone https://github.com/xiohoa/skill-lint.git
cd skill-lint

# 2. 检查自带的错误示例（看看它能查出什么）
node bin/skill-lint.js examples/bad-skill

# 3. 检查自带的正确示例
node bin/skill-lint.js examples/good-skill

# 4. 检查你自己的技能（换成你的路径）
node bin/skill-lint.js path/to/my-skill
```

错误示例的实际输出：

```console
$ node bin/skill-lint.js examples/bad-skill
examples/bad-skill/SKILL.md
  error [name/format] `name` "Bad_Skill" must be lowercase letters, digits and single hyphens (no leading, trailing or consecutive hyphens).
  error [description/missing] Frontmatter is missing a `description`. Agents use it to decide when to load the skill.
  warn  [frontmatter/unknown-key] Unknown frontmatter key `descriptoin` — typo, or a field your loader will ignore?
  warn  [body/placeholder] Body still contains TODO/TBD/FIXME placeholders.
  error [links/broken] Relative link "references/guide.md" does not exist next to the skill.

1 skill(s) checked, 3 error(s), 2 warning(s).
```

正确示例的实际输出：

```console
$ node bin/skill-lint.js examples/good-skill
ok    examples/good-skill/SKILL.md

1 skill(s) checked, 0 error(s), 0 warning(s).
```

想把它当全局命令用：

```bash
npm link          # 之后任意目录直接运行
skill-lint ~/.claude/skills
```

## 用法

```bash
skill-lint [路径...] [选项]
```

路径可以是 `SKILL.md` 文件，也可以是目录（递归查找）。不给路径时检查当前目录。

| 参数 | 说明 | 默认值 |
| --- | --- | --- |
| `--format <text\|json>` | 输出格式：`text` 给人看，`json` 给脚本/CI 用 | `text` |
| `--strict` | 警告（warning）也算失败 | 关 |
| `--max-description <n>` | `description` 长度上限（字符数） | `1024` |
| `-h, --help` | 显示帮助 | — |
| `-v, --version` | 显示版本号 | — |

常用场景：

```bash
# 检查单个技能
skill-lint path/to/my-skill

# 检查整个技能库
skill-lint ~/.claude/skills

# 输出 JSON（接脚本或 CI）
skill-lint ~/.claude/skills --format json

# 严格模式：有警告也报错
skill-lint path/to/my-skill --strict
```

退出码：`0` = 没问题，`1` = 查到错误（或 `--strict` 下查到警告），`2` = 命令用法错误。

## 检查规则

| 规则 | 级别 | 查什么 |
| --- | --- | --- |
| `frontmatter/missing` | error | 文件顶部没有 `---` YAML 块 |
| `name/missing` / `name/format` / `name/too-long` | error | 没写 name、不是小写连字符格式、或超过 64 字符 |
| `name/folder-mismatch` | warning | `name` 和所在文件夹名不一致 |
| `description/missing` / `description/too-long` | error | 没写 description、或超过长度上限 |
| `description/too-short` / `description/no-trigger` | warning | description 太含糊、或没写什么时候用这个技能 |
| `frontmatter/unknown-key` | warning | 不认识的字段名——多半是拼写错误 |
| `body/empty` | error | 正文是空的，没有指令 |
| `body/too-long` / `body/no-headings` / `body/placeholder` | warning | 正文超过 500 行（建议拆到引用文件）、没有标题、留着 TODO/TBD |
| `links/broken` | error | 正文里的相对链接/图片指向不存在的文件 |
| `path/missing` / `path/no-skills` | error | 给的路径不存在、或里面没有 `SKILL.md` |

## 项目结构

代码都在下面几个文件里，不多，一眼能看完：

```text
skill-lint/
├── bin/
│   └── skill-lint.js      # 命令行入口：解析参数、打印结果、设置退出码
├── src/
│   └── lint.js            # 核心检查逻辑：全部规则都在这里
├── test/
│   └── lint.test.js       # 单元测试（node:test，10 个用例）
├── examples/
│   ├── good-skill/        # 写对的示例技能
│   │   └── SKILL.md
│   └── bad-skill/         # 写错的示例技能（演示各种报错）
│       └── SKILL.md
├── .github/workflows/
│   └── ci.yml             # GitHub Actions：push/PR 时自动跑测试
├── package.json           # 包信息：命令名、脚本、Node 版本要求
├── LICENSE                # MIT 许可证
└── README.md              # 你正在看的这个文件
```

## 在 CI 里用

在你的技能仓库的 GitHub Actions 里加一步，提交时自动检查：

```yaml
- uses: actions/checkout@v4
- uses: actions/setup-node@v4
  with:
    node-version: 22
- run: npx --yes github:xiohoa/skill-lint skills/ --strict
```

## 开发与测试

```bash
npm test                  # 跑全部单元测试（node:test，零依赖）
npm run lint:examples     # 用工具检查自带的正确示例
```

环境要求：Node.js ≥ 18。不需要安装任何依赖。

## 贡献

欢迎提 Issue 和 Pull Request！

- 发现 bug 或想要新规则：开一个 Issue，说清你的 `SKILL.md` 长什么样、期望查出什么
- 改代码前先跑 `npm test` 确认全绿，改完再跑一遍
- 新增规则请同时在 `test/lint.test.js` 里加测试用例

## 许可证

[MIT](LICENSE) © xiohoa
