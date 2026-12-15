// Groups a Playwright JSON report by cause: node scripts/failures.mjs report.json
import { readFileSync } from 'node:fs';
const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const causes = new Map();
const walk = (suite) => {
  for (const spec of suite.specs ?? []) for (const test of spec.tests) for (const result of test.results) for (const error of result.errors ?? []) {
    // eslint-disable-next-line no-control-regex
    const text = error.message.replace(/\x1b\[[0-9;]*m/g, '');
    const rows = text.split('\n').filter((line) => /^\+ +"/.test(line));
    for (const row of rows.length ? rows : [text.slice(0, 600)]) {
      const key = row.replace(/react-aria\d+/g, 'ra');
      causes.set(key, [...(causes.get(key) ?? []), `${test.projectName} ${spec.title} (${text.split('\n')[0]})`]);
    }
  }
  (suite.suites ?? []).forEach(walk);
};
report.suites.forEach(walk);
console.log(report.stats);
for (const [cause, where] of causes) console.log(`\n${where.length}× ${cause.slice(0, 900)}\n   ${[...new Set(where)].slice(0, 5).join('\n   ')}`);
