import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { PROJECT_ROOT } from './lib/utils.mjs';

const execFileAsync = promisify(execFile);

async function runStep(label, script) {
  const start = Date.now();
  const { stdout, stderr } = await execFileAsync(process.execPath, [join(PROJECT_ROOT, script)], {
    cwd: PROJECT_ROOT,
    env: process.env,
    maxBuffer: 10 * 1024 * 1024,
  });
  if (stderr.trim()) console.error(`[${label}] stderr:`, stderr.trim());
  console.log(`[${label}] ${Date.now() - start}ms -> ${stdout.trim()}`);
}

async function main() {
  const skipCollect = process.argv.includes('--skip-collect');
  if (!skipCollect) await runStep('collect', 'scripts/collect.mjs');
  await runStep('analyze', 'scripts/analyze.mjs');
  await runStep('report', 'scripts/render-report.mjs');
  await runStep('build', 'scripts/build-dashboard.mjs');
  await runStep('validate', 'scripts/validate.mjs');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
