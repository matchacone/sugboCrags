import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readStdin() {
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function safeGit(cmd, cwd) {
  try {
    return execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function listFiles(rootDir, subDir, maxDepth = 4) {
  const start = path.join(rootDir, subDir);
  if (!fs.existsSync(start)) return [];
  const results = [];

  function walk(dir, depth) {
    if (depth > maxDepth) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else {
        results.push(path.relative(rootDir, full));
      }
    }
  }

  walk(start, 0);
  return results;
}

function extractOpenTodos(todoPath, maxItems = 35) {
  if (!fs.existsSync(todoPath)) return '';
  const lines = fs.readFileSync(todoPath, 'utf8').split(/\r?\n/);
  let currentHeading = '';
  let lastPrintedHeading = '';
  const out = [];
  let count = 0;

  for (const line of lines) {
    if (/^#{2,3}\s+/.test(line)) {
      currentHeading = line.trim();
      continue;
    }
    if (/^\s*-\s+\[\s\]\s+/.test(line)) {
      if (count >= maxItems) {
        count++;
        continue;
      }
      if (currentHeading && currentHeading !== lastPrintedHeading) {
        out.push(currentHeading);
        lastPrintedHeading = currentHeading;
      }
      out.push(line.trim());
      count++;
    }
  }

  if (count > maxItems) {
    out.push(`... (+${count - maxItems} more open items in tasks/todo.md)`);
  }
  return out.join('\n');
}

function main() {
  const input = readStdin();
  const repoRoot =
    input.cwd && fs.existsSync(input.cwd)
      ? input.cwd
      : path.resolve(__dirname, '..');

  const branch = safeGit('git rev-parse --abbrev-ref HEAD', repoRoot);
  const status = safeGit('git status --short', repoRoot);
  const recentCommits = safeGit('git log -n 5 --oneline', repoRoot);
  const appFiles = listFiles(repoRoot, 'app');
  const srcFiles = listFiles(repoRoot, 'src');
  const openTodos = extractOpenTodos(path.join(repoRoot, 'tasks', 'todo.md'));

  const sections = ['[Auto-injected SessionStart repo context]'];

  if (branch) {
    sections.push(`## Git State\nBranch: ${branch}\nStatus:\n${status || '(clean)'}`);
  }
  if (recentCommits) {
    sections.push(`## Recent Commits\n${recentCommits}`);
  }
  if (appFiles.length || srcFiles.length) {
    sections.push(
      `## Codebase Layout (app/ & src/)\n${[...appFiles, ...srcFiles].join('\n')}`
    );
  }
  if (openTodos) {
    sections.push(`## Open Tasks (from tasks/todo.md)\n${openTodos}`);
  }

  const payload = {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: sections.join('\n\n'),
        },
      },
    ],
  };

  process.stdout.write(JSON.stringify(payload));
}

try {
  main();
} catch {
  process.stdout.write('{}');
}
