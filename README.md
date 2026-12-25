<div align="center">

# skill-lint

**面向 Agent Skill 的 `SKILL.md` 静态检查工具**

基于 JavaScript 与 Node.js 构建 · 零依赖 · 一条命令查完格式、触发说明、失效链接与占位符

[![CI](https://github.com/xiohoa/skill-lint/actions/workflows/ci.yml/badge.svg)](https://github.com/xiohoa/skill-lint/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/Node-%3E%3D18-339933?style=flat-square)
![Dependencies](https://img.shields.io/badge/Dependencies-0-orange?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

</div>

---

## 简介

**skill-lint** 是一款运行在本机的 Agent Skill 检查工具。它直接读取技能目录中的 `SKILL.md`，解析文件顶部的 YAML frontmatter 与正文，逐项核对技能名称、触发说明、字段拼写、相对链接和正文结构，并以明确的错误（error）与警告（warning）给出定位结果。

技能写错往往不会当场报错，只会**悄悄失效**：`name` 里混入大写字母或下划线，加载器可能直接忽略；`description` 只写「做什么」、没写「什么时候用」，Agent 不知道何时该选它；字段名拼错会被静默丢弃；正文引用的文件不存在，指令就是死的。skill-lint 把这些问题在发布前一次查出来。

**无需安装依赖、无需构建、无需联网、无需配置文件**，克隆下来用 Node 直接运行；给一个目录即可递归检查整个技能库。

---

## 核心功能

| 模块 | 能力说明 |
| --- | --- |
| **名称检查** | 校验 `name` 是否存在、是否为小写字母/数字/单个连字符格式（无首尾或连续连字符）、是否超过 64 字符，并提示 `name` 与所在文件夹名不一致的情况 |
| **触发说明检查** | 校验 `description` 是否存在、是否超过长度上限（默认 1024 字符，可用参数调整），并对过短、未写明「何时使用」的说明给出警告——触发措辞决定技能会不会被加载 |
| **字段拼写检查** | 识别 frontmatter 中不认识的字段名（如 `descriptoin:`），这类拼写错误通常会被加载器静默忽略 |
| **失效链接检查** | 提取正文中的相对链接与图片引用，逐一确认目标文件在技能目录旁真实存在；`http(s)://`、`mailto:`、锚点与 `data:` 链接自动跳过 |
| **正文结构检查** | 正文为空直接报错；正文超过 500 行、没有 Markdown 标题、残留 `TODO` / `TBD` / `FIXME` / `XXX` 占位符时给出警告 |
| **批量递归检查** | 路径可传 `SKILL.md` 文件或目录，目录自动递归查找全部 `SKILL.md`（跳过 `node_modules` 与 `.git*`），可一次检查整个技能库 |
| **CI 友好输出** | 支持文本与 JSON 两种输出格式，退出码明确（`0` 干净 / `1` 查到错误 / `2` 用法错误），`--strict` 下警告也算失败，可直接接入 GitHub Actions 或 pre-commit |

---

## 与手动检查 / 其他方式的差异

检查一个技能写得对不对，常见方式有三类：**专用静态检查（skill-lint）**、**人工逐文件翻看** 与 **装到 Agent 里试触发**。三者在覆盖范围、反馈速度与可自动化程度上存在本质区别：

| 对比维度 | skill-lint（专用静态检查） | 人工逐文件翻看 | 装到 Agent 里试触发 |
| --- | --- | --- | --- |
| **检查方式** | 解析 frontmatter 与正文，按固定规则逐项核对并定位到具体规则 | 靠人眼核对字段、链接与措辞 | 真实对话中观察技能是否被加载、是否按预期执行 |
| **前置依赖** | 仅需 Node.js ≥ 18，**零依赖、不用 `npm install`** | 无工具依赖，但需要熟悉技能格式规范 | 需要可用的 Agent 环境与模型调用 |
| **批量能力** | **一个目录递归查全部技能**，结果汇总错误/警告总数 | 技能越多越慢，容易漏看 | 一次只能试一个技能、一个场景 |
| **反馈确定性** | 同一输入永远同一结果，错误/警告分级明确 | 因人而异，拼写类问题最容易漏 | 受模型与上下文影响，不触发不等于写错，触发了也不等于没问题 |
| **CI / 自动化** | **JSON 输出 + 明确退出码**，可卡住提交与流水线 | 无法自动化 | 难以稳定接入流水线 |
| **主要局限** | 只查格式与结构，**不判断指令内容写得好不好**，也不替代真实试用 | 慢且不可复现 | 慢、费额度，且静默失效时最难定位原因 |

> 三者并不冲突：先用 skill-lint 把格式问题清零，再装到 Agent 里试触发验证效果，是最稳妥的顺序。

---

## 环境兼容性

| 环境 | 支持状态 | 说明 |
| --- | --- | --- |
| **Node.js ≥ 18** | 支持 | `package.json` 中 `engines` 明确要求 `>=18`，仅使用 Node 内置模块（`node:fs` / `node:path` / `node:test`） |
| **Node.js < 18** | 不支持 | 未做兼容承诺，请先升级 Node |
| **macOS / Linux / Windows** | 支持 | 纯 Node 脚本，无平台相关代码；路径按操作系统习惯传参即可 |
| **联网** | 不需要 | 检查过程完全在本机完成，不发起任何网络请求 |

---

## 获取与使用方式

- **直接克隆运行（推荐）**：零依赖，不用安装任何包。

  ```bash
  git clone https://github.com/xiohoa/skill-lint.git
  cd skill-lint
  ```

- **当作全局命令**：在仓库目录执行 `npm link` 后，任意目录可直接运行 `skill-lint`。
- **在 CI 中临时调用**：`npx --yes github:xiohoa/skill-lint <路径> --strict`（见下方「在 CI 里用」）。

1. 先检查自带的错误示例，看看它能查出什么：

   ```bash
   node bin/skill-lint.js examples/bad-skill
   ```

   实际输出：

   ```console
   examples/bad-skill/SKILL.md
     error [name/format] `name` "Bad_Skill" must be lowercase letters, digits and single hyphens (no leading, trailing or consecutive hyphens).
     error [description/missing] Frontmatter is missing a `description`. Agents use it to decide when to load the skill.
     warn  [frontmatter/unknown-key] Unknown frontmatter key `descriptoin` — typo, or a field your loader will ignore?
     warn  [body/placeholder] Body still contains TODO/TBD/FIXME placeholders.
     error [links/broken] Relative link "references/guide.md" does not exist next to the skill.

   1 skill(s) checked, 3 error(s), 2 warning(s).
   ```

2. 再检查自带的正确示例，确认干净时长什么样：

   ```bash
   node bin/skill-lint.js examples/good-skill
   ```

   ```console
   ok    examples/good-skill/SKILL.md

   1 skill(s) checked, 0 error(s), 0 warning(s).
   ```

3. 检查你自己的技能：路径可以是 `SKILL.md` 文件，也可以是目录（递归查找）；不给路径时检查当前目录。

   ```bash
   node bin/skill-lint.js path/to/my-skill
   node bin/skill-lint.js ~/.claude/skills        # 整个技能库
   ```

4. 按需加参数：

   | 参数 | 说明 | 默认值 |
   | --- | --- | --- |
   | `--format <text\|json>` | 输出格式：`text` 给人看，`json` 给脚本 / CI 用 | `text` |
   | `--strict` | 警告（warning）也算失败 | 关 |
   | `--max-description <n>` | `description` 长度上限（字符数） | `1024` |
   | `-h, --help` | 显示帮助 | — |
   | `-v, --version` | 显示版本号 | — |

   退出码：`0` = 没问题，`1` = 查到错误（或 `--strict` 下查到警告），`2` = 命令用法错误。

> 检查结果只说明格式与结构是否合规；技能指令本身写得好不好，仍建议装到 Agent 里真实试一次。

---

## 检查规则一览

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

---

## 在 CI 里用

在你的技能仓库的 GitHub Actions 里加一步，提交时自动检查：

```yaml
- uses: actions/checkout@v4
- uses: actions/setup-node@v4
  with:
    node-version: 22
- run: npx --yes github:xiohoa/skill-lint skills/ --strict
```

---

## 从源码构建 / 测试

项目为纯 JavaScript（CommonJS）实现，**无需构建步骤、无需安装依赖**，克隆即可运行与测试。

### 环境要求

- Node.js ≥ 18
- Git（克隆仓库用）

### 1. 克隆源码

```bash
git clone https://github.com/xiohoa/skill-lint.git
cd skill-lint
```

### 2. 运行测试

```bash
npm test                  # 全部单元测试（node:test，10 个用例，零依赖）
npm run lint:examples     # 用工具检查自带的正确示例
```

### 3. 项目结构

代码不多，一眼能看完：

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

---

## 常见问题

**1. 检查通过了，为什么技能还是不触发？**

skill-lint 只查格式与结构：名称、触发说明、字段、链接、正文。格式没问题但仍不触发，通常是 `description` 的触发措辞与你的实际说法对不上，或加载器有自己的额外要求。建议把 `description` 写成「做什么 + 什么时候用（Use when …）」，再装到 Agent 里真实试一次。

**2. warning 不改行不行？**

默认可以：只有 error 会让退出码变成 `1`。但 warning 往往是隐患（如没写触发时机、字段名可疑）。在 CI 里加 `--strict` 后，warning 也会算失败，适合对技能库要求严格的场景。

**3. 它会联网检查链接吗？**

不会。相对链接只核对本机文件是否存在；`http(s)://` 等外部链接直接跳过，检查过程不发起任何网络请求。

**4. `description` 上限和我的加载器不一致怎么办？**

用 `--max-description <n>` 按你的加载器要求调整（默认 1024 字符）。参数写错（如非正数）会以退出码 `2` 报错，不会误报技能问题。

**5. 能检查一整个技能库吗？**

能。把技能库根目录传进去即可递归查找全部 `SKILL.md`（自动跳过 `node_modules` 与 `.git*`），最后汇总检查了几个技能、多少错误、多少警告。接脚本时加 `--format json`。

**6. 需要 `npm install` 吗？**

不需要。项目零依赖，只用 Node 内置模块，克隆下来 `node bin/skill-lint.js <路径>` 直接跑。

---

## 贡献

欢迎提 Issue 和 Pull Request！

- 发现 bug 或想要新规则：开一个 Issue，说清你的 `SKILL.md` 长什么样、期望查出什么
- 改代码前先跑 `npm test` 确认全绿，改完再跑一遍
- 新增规则请同时在 `test/lint.test.js` 里加测试用例

---

## 免责声明与许可证

skill-lint 是静态检查工具，检查结果仅供参考：**通过检查不代表技能一定会被某个 Agent 加载或正确执行**，不同加载器的格式要求可能不同，请以你所用工具的官方文档为准。因使用本工具产生的任何后果由使用者自行承担。

本项目基于 [MIT](LICENSE) 许可证开源 © xiohoa，可自由使用、修改与分发，保留版权声明即可。
