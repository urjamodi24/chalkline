/**
 * Windows only: Smart App Control can block the native compilers that Next.js
 * ships (next-swc). Next falls back to a WebAssembly build of the same compiler
 * if it is installed, so install it here. It is slower but works everywhere.
 * On macOS, Linux, CI and Vercel this does nothing.
 */
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

if (process.platform === 'win32' && !existsSync('node_modules/@next/swc-wasm-nodejs')) {
  const { version } = JSON.parse(readFileSync('node_modules/next/package.json', 'utf8'));
  console.log(`Installing @next/swc-wasm-nodejs@${version} (Windows fallback compiler)`);
  execSync(`npm install --no-save --force --ignore-scripts @next/swc-wasm-nodejs@${version}`, {
    stdio: 'inherit',
  });
}
