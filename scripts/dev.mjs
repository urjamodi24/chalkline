/**
 * Starts the sync server and the web app together, on any OS.
 * Stop both with Ctrl+C.
 */
import { spawn } from 'node:child_process';

const run = (name, args) => {
  // One command string (not an argument list), which is how Node expects shell commands.
  const child = spawn(`npm run ${args.join(' ')}`, { stdio: 'inherit', shell: true });
  child.on('exit', (code) => {
    console.log(`${name} stopped (${code})`);
    process.exit(code ?? 0);
  });
  return child;
};

const children = [run('sync', ['dev:sync']), run('web', ['dev:web'])];
process.on('SIGINT', () => children.forEach((c) => c.kill('SIGINT')));
