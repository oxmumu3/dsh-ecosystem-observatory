import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { PROJECT_ROOT } from './lib/utils.mjs';

const execFileAsync = promisify(execFile);

async function runStep(label, script, ...args) {
  const start = Date.now();
  const env = { ...process.env };
  if (script !== 'scripts/batch.mjs') delete env.DEEPSEEK_API_KEY;
  else delete env.GITHUB_TOKEN;
  const { stdout, stderr } = await execFileAsync(process.execPath, [join(PROJECT_ROOT, script), ...args], {
    cwd: PROJECT_ROOT,
    env,
    maxBuffer: 10 * 1024 * 1024,
  });
  if (stderr.trim()) console.error(`[${label}] stderr:`, stderr.trim());
  console.log(`[${label}] ${Date.now() - start}ms -> ${stdout.trim()}`);
}

async function main() {
  const skipCollect = process.argv.includes('--skip-collect');
  const researchOnly = process.argv.includes('--research-only');
  if (!researchOnly) {
    if (!skipCollect) await runStep('collect', 'scripts/collect.mjs');
    await runStep('analyze', 'scripts/analyze.mjs');
    if (!skipCollect) await runStep('verify-packages', 'scripts/verify-packages.mjs');
  }
  if (!skipCollect) {
    await runStep('public-documents', 'scripts/track-docs.mjs');
    await runStep('flash', 'scripts/batch.mjs', 'flash');
    await runStep('pro', 'scripts/batch.mjs', 'pro');
    await runStep('evidence-audit', 'scripts/batch.mjs', 'audit');
    await runStep('feature-check', 'scripts/batch.mjs', 'facts');
  }
  await runStep('research', 'scripts/research.mjs');
  if (researchOnly) return;
  await runStep('report', 'scripts/render-report.mjs');
  await runStep('build', 'scripts/build-dashboard.mjs');
  await runStep('validate', 'scripts/validate.mjs');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
