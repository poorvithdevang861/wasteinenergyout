import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const envFile = path.join(rootDir, '.env');
const envExample = path.join(rootDir, '.env.example');

if (!fs.existsSync(envFile) && fs.existsSync(envExample)) {
  fs.copyFileSync(envExample, envFile);
  console.log('[dev] Created .env from .env.example');
}

if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envFile);
}

function runSyncOrExit(cmd, args, label) {
  console.log(`[dev] ${label}...`);
  const res = spawnSync(cmd, args, { cwd: rootDir, stdio: 'inherit', env: process.env });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

runSyncOrExit('npm', ['--workspace=@biosetu/shared', 'run', 'build'], 'Building @biosetu/shared');
runSyncOrExit('npm', ['--workspace=@biosetu/api', 'run', 'db:seed'], 'Ensuring database migrations and Pune/PCMC seed');

function prefixPipe(stream, tag, out) {
  let buf = '';
  stream.on('data', (chunk) => {
    buf += chunk.toString();
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      out.write(`[${tag}] ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buf) out.write(`[${tag}] ${buf}\n`);
  });
}

const apiProc = spawn('npm', ['--workspace=@biosetu/api', 'run', 'start:dev'], {
  cwd: rootDir,
  env: process.env,
  stdio: ['ignore', 'pipe', 'pipe'],
});
const webProc = spawn('npm', ['--workspace=@biosetu/web', 'run', 'dev'], {
  cwd: rootDir,
  env: process.env,
  stdio: ['ignore', 'pipe', 'pipe'],
});

prefixPipe(apiProc.stdout, 'api', process.stdout);
prefixPipe(apiProc.stderr, 'api', process.stderr);
prefixPipe(webProc.stdout, 'web', process.stdout);
prefixPipe(webProc.stderr, 'web', process.stderr);

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  apiProc.kill('SIGTERM');
  webProc.kill('SIGTERM');
  setTimeout(() => process.exit(code), 300);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

apiProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev] API process exited with code ${code ?? 0}`);
    shutdown(code ?? 1);
  }
});
webProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev] Web process exited with code ${code ?? 0}`);
    shutdown(code ?? 1);
  }
});
