/**
 * Starts the sync server and the web app together, on any OS.
 * Stop both with Ctrl+C. If one of them stops, the other is stopped too.
 *
 * On Windows, killing the child only stops the shell (cmd.exe), not the node processes
 * under it, which then keep ports 1234 and 3000 busy. So there the whole process tree is
 * stopped with taskkill.
 */
import { spawn, spawnSync } from 'node:child_process';

const children = [];
let stopping = false;

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGINT');
    }
  }
  process.exit(code);
}

const run = (name, args) => {
  // One command string (not an argument list), which is how Node expects shell commands.
  const child = spawn(`npm run ${args.join(' ')}`, { stdio: 'inherit', shell: true });
  child.on('exit', (code) => {
    console.log(`${name} stopped (${code})`);
    stopAll(code ?? 0);
  });
  children.push(child);
  return child;
};

run('sync', ['dev:sync']);
run('web', ['dev:web']);
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
