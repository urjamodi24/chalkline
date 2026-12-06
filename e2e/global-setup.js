/**
 * Opens each page once before the tests start, so the dev server has compiled them and the
 * first test of each kind is not timed out by a slow first compile.
 */
export default async function globalSetup(config) {
  const base = config.projects[0].use.baseURL;
  const paths = ['/', '/boards', '/b/warmup', '/decks', '/d/warmup', '/d/warmup/study'];
  paths.push('/d/warmup/games', '/quizzes', '/q/warmup', '/q/warmup/take', '/q/warmup/live');
  paths.push('/q/warmup/host', '/q/warmup/results');
  paths.push('/dashboard', '/login', '/templates', '/templates/biology-cell');
  for (const path of paths) {
    try {
      await fetch(`${base}${path}`, { signal: AbortSignal.timeout(180_000) });
    } catch (err) {
      console.warn(`warm-up: ${path} failed (${err.message})`);
    }
  }
}
