/**
 * Sends one round of tutor emails and exits (see emails.js). Run every 15 minutes by
 * GitHub Actions (.github/workflows/journal-emails.yml), so emails go out even while the
 * sync server on Render's free plan is asleep.
 *
 *   node src/send-journal-emails.js
 *
 * Needs SUPABASE_URL, SUPABASE_SECRET_KEY, GMAIL_USER, GMAIL_APP_PASSWORD, WEB_URL and
 * PUBLIC_URL (the sync server's address, for the unsubscribe link). If any is missing it says
 * which and stops without failing, so a copy of the repository without them stays quiet.
 */
import { adminClient } from './supabase.js';
import { createMailer, emailSettings, sendJournalDigests } from './emails.js';

const settings = emailSettings();
const db = adminClient();
const missing = db ? settings.missing : ['SUPABASE_URL', ...settings.missing];
if (missing.length) {
  console.log(`Journal emails off: set ${[...new Set(missing)].join(', ')}`);
  process.exit(0);
}

const mailer = await createMailer(settings);
try {
  const { sent, failed, off } = await sendJournalDigests({
    db,
    send: (m) => mailer.sendMail(m),
    settings,
  });
  if (off) console.log(`Journal emails waiting: ${off}`);
  else console.log(`Journal emails: ${sent} sent, ${failed} failed`);
  // A failed send (for example a wrong app password) makes the run fail, so it shows in
  // GitHub, which emails the repository owner.
  process.exitCode = failed ? 1 : 0;
} catch (err) {
  console.error('journal emails', err.message);
  process.exitCode = 1;
} finally {
  mailer.close();
}
