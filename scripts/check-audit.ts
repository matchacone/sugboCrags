import { spawnSync } from 'node:child_process';

/**
 * High/critical transitive advisories that currently have no non-breaking upstream fix
 * and do not expose SugboCrags at runtime. Remove entries once upstream packages upgrade.
 */
const WAIVED_ADVISORIES: Record<string, string> = {
  'GHSA-42h4-gpjh-8xhf': 'domutils <=4.0.2 via react-native-svg -> css-select (^5.1.0); app renders static JSX SVGs only, never parses untrusted XML/HTML',
  'GHSA-67qx-9g9r-35qr': 'domutils <=4.0.2 via react-native-svg -> css-select (^5.1.0); RSS/Atom getFeed() is never used',
  'GHSA-wp8c-jm64-5g84': 'parse5 <=8.1.0 via jest-expo -> jest-environment-jsdom (test-only devDependency; fix requires breaking jest-expo downgrade)',
};

interface AuditViaObject {
  source?: number;
  name?: string;
  title?: string;
  url?: string;
  severity?: string;
}

interface AuditVulnerability {
  name?: string;
  severity?: string;
  via?: (string | AuditViaObject)[];
}

interface AuditReport {
  error?: { code?: string; summary?: string };
  vulnerabilities?: Record<string, AuditVulnerability>;
}

const result = spawnSync('npm', ['audit', '--json'], {
  encoding: 'utf8',
  maxBuffer: 20 * 1024 * 1024,
});

if (result.error) {
  console.error('Failed to execute npm audit:', result.error.message);
  process.exit(1);
}

let report: AuditReport;
try {
  report = JSON.parse(result.stdout || '{}') as AuditReport;
} catch (err) {
  console.error('Failed to parse npm audit --json output:', err);
  if (result.stderr) console.error(result.stderr);
  process.exit(1);
}

if (report.error) {
  console.error('npm audit returned an error:', report.error.summary ?? report.error.code ?? report.error);
  process.exit(1);
}

const unwaived: { pkg: string; id: string; severity: string; title: string }[] = [];
const matchedWaivers = new Set<string>();

for (const [pkg, vuln] of Object.entries(report.vulnerabilities ?? {})) {
  for (const entry of vuln.via ?? []) {
    if (typeof entry === 'string') continue;
    if (entry.severity !== 'high' && entry.severity !== 'critical') continue;
    const id = entry.url?.split('/').pop() ?? String(entry.source ?? entry.title ?? 'unknown');
    if (WAIVED_ADVISORIES[id]) {
      matchedWaivers.add(id);
    } else {
      unwaived.push({
        pkg,
        id,
        severity: entry.severity,
        title: entry.title ?? '(no title)',
      });
    }
  }
}

if (unwaived.length > 0) {
  console.error('Unwaived high/critical npm audit advisories found:');
  for (const item of unwaived) {
    console.error(`  - [${item.severity}] ${item.pkg}: ${item.id} — ${item.title}`);
  }
  process.exit(1);
}

console.log(
  `✓ Security audit passed (0 unwaived high/critical advisories; ${matchedWaivers.size} documented waiver(s) active).`,
);
