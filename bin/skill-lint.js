#!/usr/bin/env node
'use strict';

const { lintPaths } = require('../src/lint');

const HELP = `skill-lint — check Agent Skill (SKILL.md) files before you ship them

Usage:
  skill-lint [paths...] [options]

Paths may be SKILL.md files or directories (searched recursively).
Defaults to the current directory.

Options:
  --format <text|json>   Output format (default: text)
  --strict               Treat warnings as failures too
  --max-description <n>  Description length limit (default: 1024)
  -h, --help             Show this help
  -v, --version          Show version

Exit code: 0 = clean, 1 = errors found (or warnings with --strict), 2 = bad usage.
`;

function parseArgs(argv) {
  const options = { paths: [], format: 'text', strict: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') options.help = true;
    else if (arg === '-v' || arg === '--version') options.version = true;
    else if (arg === '--strict') options.strict = true;
    else if (arg === '--format') options.format = argv[++i];
    else if (arg.startsWith('--format=')) options.format = arg.slice(9);
    else if (arg === '--max-description') options.maxDescription = Number(argv[++i]);
    else if (arg.startsWith('--max-description=')) {
      options.maxDescription = Number(arg.slice(18));
    } else if (arg.startsWith('-')) options.unknown = arg;
    else options.paths.push(arg);
  }
  return options;
}

function main(argv) {
  const options = parseArgs(argv);
  if (options.help) { process.stdout.write(HELP); return 0; }
  if (options.version) {
    process.stdout.write(`${require('../package.json').version}\n`);
    return 0;
  }
  if (options.unknown) {
    process.stderr.write(`Unknown option: ${options.unknown}\n\n${HELP}`);
    return 2;
  }
  if (!['text', 'json'].includes(options.format)) {
    process.stderr.write(`--format must be "text" or "json", got "${options.format}".\n`);
    return 2;
  }
  if (options.maxDescription !== undefined &&
      (!Number.isFinite(options.maxDescription) || options.maxDescription <= 0)) {
    process.stderr.write('--max-description must be a positive number.\n');
    return 2;
  }

  const paths = options.paths.length ? options.paths : ['.'];
  const report = lintPaths(paths, { maxDescription: options.maxDescription });

  if (options.format === 'json') {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    for (const result of report.results) {
      if (result.issues.length === 0) {
        process.stdout.write(`ok    ${result.file}\n`);
        continue;
      }
      process.stdout.write(`${result.file}\n`);
      for (const item of result.issues) {
        const mark = item.level === 'error' ? 'error' : 'warn ';
        process.stdout.write(`  ${mark} [${item.rule}] ${item.message}\n`);
      }
    }
    process.stdout.write(
      `\n${report.filesChecked} skill(s) checked, ` +
      `${report.errors} error(s), ${report.warnings} warning(s).\n`);
  }

  if (report.errors > 0) return 1;
  if (options.strict && report.warnings > 0) return 1;
  return 0;
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { main, parseArgs };
