/**
 * Emails to tutors when students share journal entries with them (issue #6).
 *
 * Every 15 minutes the server asks the database which tutors have new shared entries
 * (`journal_email_digests`, migration 0010) and sends each of them one short email: who
 * shared, how many, and a link to Progress. The database makes sure a tutor gets at most one
 * a day, and nothing they have already seen on Progress.
 *
 * Sent from a Gmail account with an app password. Off unless these are set:
 *   GMAIL_USER          the Gmail address to send from
 *   GMAIL_APP_PASSWORD  an app password for it (Google Account → Security → App passwords)
 *   WEB_URL             the web app, for links, e.g. https://chalkline-three.vercel.app
 * and the sync server's own public address, for the unsubscribe link: PUBLIC_URL, or
 * RENDER_EXTERNAL_URL / RAILWAY_PUBLIC_DOMAIN, which Render and Railway set by themselves.
 *
 * On Render's free plan the server sleeps when nobody uses it, so the rounds are run by
 * GitHub Actions instead (send-journal-emails.js). The server runs them itself only if the
 * Gmail settings are given to it too; running both never sends twice (see sendJournalDigests).
 *
 * The email holds names and a count only, never what the student wrote.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const DIGEST_EVERY_MS = 15 * 60_000;
/** Gmail allows about 500 a day; this keeps one run well inside that. */
export const MAX_PER_RUN = 50;

const trimUrl = (u) => (u || '').trim().replace(/\/+$/, '');

/**
 * What is needed to send, and which settings are missing.
 * @returns {{ user: string, pass: string, webUrl: string, publicUrl: string, secret: string,
 *             missing: string[] }}
 */
export function emailSettings(env = process.env) {
  const settings = {
    user: (env.GMAIL_USER || '').trim(),
    // Google shows app passwords in groups of four with spaces; they work either way.
    pass: (env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, ''),
    webUrl: trimUrl(env.WEB_URL),
    publicUrl: trimUrl(
      env.PUBLIC_URL ||
        env.RENDER_EXTERNAL_URL ||
        (env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : ''),
    ),
    secret: env.SUPABASE_SECRET_KEY || '',
  };
  const missing = [];
  if (!settings.user) missing.push('GMAIL_USER');
  if (!settings.pass) missing.push('GMAIL_APP_PASSWORD');
  if (!settings.webUrl) missing.push('WEB_URL');
  if (!settings.publicUrl) missing.push('PUBLIC_URL');
  if (!settings.secret) missing.push('SUPABASE_SECRET_KEY');
  return { ...settings, missing };
}

/** A Gmail sender (nodemailer, loaded only when emails are on). */
export async function createMailer(settings) {
  const nodemailer = (await import('nodemailer')).default;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: settings.user, pass: settings.pass },
  });
}

// ---------- Unsubscribe links ----------

/** A token that proves an unsubscribe link was made by this server for this person. */
export function unsubscribeToken(secret, userId) {
  return createHmac('sha256', secret)
    .update(`journal-emails-off:${userId}`)
    .digest('base64url')
    .slice(0, 32);
}

export function checkUnsubscribeToken(secret, userId, token) {
  if (!secret || typeof userId !== 'string' || typeof token !== 'string') return false;
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return false;
  const want = Buffer.from(unsubscribeToken(secret, userId));
  const got = Buffer.from(token);
  return want.length === got.length && timingSafeEqual(want, got);
}

export function unsubscribeUrl(settings, userId) {
  const params = new URLSearchParams({ u: userId, t: unsubscribeToken(settings.secret, userId) });
  return `${settings.publicUrl}/api/emails/off?${params}`;
}

// ---------- The email ----------

const escapeHtml = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/** "Riya", "Riya and Sam", "Riya, Sam and Ali", "Riya, Sam and 3 others". */
export function namesList(names) {
  const list = [...new Set(names.map((n) => String(n).trim()).filter(Boolean))];
  if (!list.length) return 'A student';
  if (list.length === 1) return list[0];
  if (list.length <= 3) return `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
  const rest = list.length - 2;
  return `${list.slice(0, 2).join(', ')} and ${rest} others`;
}

/**
 * The digest email for one tutor.
 * @param {{ tutorName?: string, entries: number, students: string[], webUrl: string,
 *           unsubscribe: string }} d
 * @returns {{ subject: string, text: string, html: string }}
 */
export function digestEmail({ tutorName, entries, students, webUrl, unsubscribe }) {
  const who = namesList(students);
  const what = entries === 1 ? 'a journal entry' : `${entries} journal entries`;
  const subject = `${who} shared ${what} with you`;
  const hello = tutorName && tutorName.trim() ? `Hi ${tutorName.trim()},` : 'Hi,';
  const progress = `${webUrl}/dashboard`;
  const text = [
    hello,
    '',
    `${who} shared ${what} with you on Chalkline.`,
    '',
    `Read ${entries === 1 ? 'it' : 'them'} on Progress: ${progress}`,
    '',
    '—',
    'You get at most one of these a day.',
    `Stop these emails: ${unsubscribe}`,
  ].join('\n');
  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#faf7f2;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1917">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:28px">
<p style="margin:0 0 12px;font-size:16px">${escapeHtml(hello)}</p>
<p style="margin:0 0 20px;font-size:16px;line-height:1.5"><strong>${escapeHtml(who)}</strong> shared ${escapeHtml(what)} with you on Chalkline.</p>
<p style="margin:0 0 24px"><a href="${escapeHtml(progress)}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">Read ${entries === 1 ? 'it' : 'them'} on Progress</a></p>
<p style="margin:0;font-size:12px;color:#78716c;line-height:1.5">You get at most one of these a day. <a href="${escapeHtml(unsubscribe)}" style="color:#78716c">Stop these emails</a></p>
</div></body></html>`;
  return { subject, text, html };
}

// ---------- Sending ----------

const MISSING_FUNCTION = new Set(['PGRST202', '42883']);
const MISSING_COLUMN = new Set(['PGRST204', '42703']);

/**
 * One round: finds the tutors due an email and sends them.
 * Each tutor is marked as emailed before sending, so a crash mid-run never sends twice;
 * if sending fails, the mark is put back so they are tried again next round.
 * @param {{ db: object, send: (message: object) => Promise<unknown>, settings: object,
 *           log?: Pick<Console, 'warn' | 'log'> }} o
 * @returns {Promise<{ sent: number, failed: number, off?: string }>}
 */
export async function sendJournalDigests({ db, send, settings, log = console }) {
  const { data, error } = await db.rpc('journal_email_digests');
  if (error) {
    if (MISSING_FUNCTION.has(error.code) || MISSING_COLUMN.has(error.code))
      return { sent: 0, failed: 0, off: 'run supabase/migrations/0010_journal_emails.sql' };
    throw new Error(`journal email digests: ${error.message}`);
  }
  let sent = 0;
  let failed = 0;
  for (const row of (data || []).slice(0, MAX_PER_RUN)) {
    // Mark first, and only if nobody else did since the list was made.
    let mark = db.from('profiles').update({ journal_emailed_at: row.upto }).eq('id', row.tutor_id);
    mark = row.emailed_at
      ? mark.eq('journal_emailed_at', row.emailed_at)
      : mark.is('journal_emailed_at', null);
    const marked = await mark.select('id');
    if (marked.error) throw new Error(`journal email mark: ${marked.error.message}`);
    if (!marked.data?.length) continue;

    const undo = () =>
      db.from('profiles').update({ journal_emailed_at: row.emailed_at }).eq('id', row.tutor_id);
    const { data: who, error: userError } = await db.auth.admin.getUserById(row.tutor_id);
    const to = who?.user?.email;
    if (userError || !to) {
      // No address to send to: leave the mark, so they are not looked up every round.
      continue;
    }
    const unsubscribe = unsubscribeUrl(settings, row.tutor_id);
    const email = digestEmail({
      tutorName: row.tutor_name,
      entries: Number(row.entries),
      students: row.students || [],
      webUrl: settings.webUrl,
      unsubscribe,
    });
    try {
      await send({
        from: { name: 'Chalkline', address: settings.user },
        to,
        subject: email.subject,
        text: email.text,
        html: email.html,
        headers: {
          'List-Unsubscribe': `<${unsubscribe}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      });
      sent += 1;
    } catch (err) {
      failed += 1;
      log.warn('journal email not sent', err.code || err.message);
      await undo();
    }
  }
  return { sent, failed };
}

/** Turns journal emails off for one person (the unsubscribe link). */
export async function turnOffJournalEmails(db, userId) {
  const { error } = await db.from('profiles').update({ journal_emails: false }).eq('id', userId);
  if (error) throw new Error(`journal emails off: ${error.message}`);
}

/** The small pages the unsubscribe link shows. */
export function unsubscribePage({ done, action, webUrl, error }) {
  const body = error
    ? `<p>${escapeHtml(error)}</p>`
    : done
      ? `<p>You won't get emails about shared journal entries any more.</p>
<p style="color:#78716c;font-size:14px">To turn them back on, open Progress on Chalkline.</p>`
      : `<p>Stop emails when students share journal entries with you?</p>
<form method="post" action="${escapeHtml(action)}"><button type="submit" style="background:#4f46e5;color:#fff;border:0;font:inherit;font-weight:600;padding:12px 20px;border-radius:10px;cursor:pointer">Stop these emails</button></form>`;
  const home = webUrl
    ? `<p style="margin-top:24px"><a href="${escapeHtml(webUrl)}/dashboard" style="color:#4f46e5">Go to Chalkline</a></p>`
    : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chalkline emails</title></head>
<body style="margin:0;padding:24px;background:#faf7f2;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1917">
<main style="max-width:420px;margin:40px auto;background:#fff;border-radius:16px;padding:28px;line-height:1.5">
<h1 style="margin:0 0 12px;font-size:20px">Chalkline emails</h1>${body}${home}</main></body></html>`;
}
