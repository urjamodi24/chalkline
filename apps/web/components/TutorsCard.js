'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, UserMinus, Users } from 'lucide-react';
import {
  getMyInvite,
  inviteUrl,
  listMyStudents,
  listMyTutors,
  renewInvite,
  unlink,
} from '@/lib/tutors';
import { updateProfile, useAuth } from '@/lib/auth';

function Person({ name, onRemove, removeLabel, testId }) {
  return (
    <li className="flex items-center justify-between gap-2 text-sm" data-testid={testId}>
      <span className="truncate text-stone-800">{name}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        title={removeLabel}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-red-600"
      >
        <UserMinus size={15} />
      </button>
    </li>
  );
}

/**
 * "Email me when students share journal entries", stored in profiles.journal_emails.
 * Shown only once migration 0010 has added the column. The sync server sends the emails.
 */
function EmailToggle() {
  const { profile } = useAuth();
  // What was just clicked, shown at once while it saves; null: as saved in the profile.
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  if (!profile || !('journal_emails' in profile)) return null;
  const change = async (e) => {
    const on = e.target.checked;
    setPending(on);
    setError('');
    const err = await updateProfile({ journal_emails: on });
    if (err) setError('Could not change this. Try again.');
    setPending(null);
  };
  return (
    <div className="mt-3">
      <label className="flex items-start gap-2 text-sm text-stone-700">
        <input
          type="checkbox"
          checked={pending ?? Boolean(profile.journal_emails)}
          onChange={change}
          disabled={pending !== null}
          data-testid="journal-emails"
          className="mt-0.5 h-4 w-4 accent-indigo-600"
        />
        <span>
          Email me when students share journal entries
          <span className="block text-xs text-stone-500">At most one email a day.</span>
        </span>
      </label>
      {error && (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Tutor links on the Progress page: a student's tutors, and a tutor's invite link and
 * students (lib/tutors.js, migration 0008).
 * @param {{ userId: string, onChange?: () => void }} props
 */
export default function TutorsCard({ userId, onChange }) {
  const [tutors, setTutors] = useState(null);
  const [students, setStudents] = useState(null);
  const [invite, setInvite] = useState(null); // { code, available } once asked for
  const [copied, setCopied] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listMyTutors(userId), listMyStudents(userId)]).then(([t, s]) => {
      if (cancelled) return;
      setTutors(t);
      setStudents(s);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, version]);

  if (!tutors) return null;
  if (!tutors.available) {
    return (
      <p className="text-sm text-stone-500" data-testid="tutors-unavailable">
        Tutor links are not switched on yet.
      </p>
    );
  }

  const removed = () => {
    setVersion((v) => v + 1);
    onChange?.();
  };
  const showInvite = async () => setInvite(await getMyInvite(userId));
  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link and send it to your students', url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <h3 className="mb-1 text-sm font-semibold text-stone-800">Your tutors</h3>
        {tutors.list.length === 0 ? (
          <p className="text-sm text-stone-500" data-testid="no-tutors">
            None yet. Ask your tutor for their invite link and open it, then you can share journal
            entries with them.
          </p>
        ) : (
          <ul className="grid gap-1">
            {tutors.list.map((t) => (
              <Person
                key={t.id}
                name={t.name}
                testId="my-tutor"
                removeLabel={`Stop sharing with ${t.name}`}
                onRemove={async () => {
                  if (
                    window.confirm(
                      `Remove ${t.name} as your tutor? They will no longer see the entries you shared with them.`,
                    )
                  ) {
                    await unlink(t.id, userId);
                    removed();
                  }
                }}
              />
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-stone-800">
          <Users size={15} /> Are you a tutor?
        </h3>
        {!invite ? (
          <>
            <p className="text-sm text-stone-500">
              Send students your invite link. Once they open it, they can share journal entries with
              you, and you will see a count of new ones next to Progress.
            </p>
            <button
              type="button"
              onClick={showInvite}
              data-testid="show-invite"
              className="mt-2 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Get my invite link
            </button>
          </>
        ) : !invite.code ? (
          <p className="text-sm text-red-600" role="alert">
            Your invite link could not be made. Try again later.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-1.5">
              <input
                readOnly
                value={inviteUrl(invite.code)}
                onFocus={(e) => e.target.select()}
                aria-label="Your invite link"
                data-testid="invite-link"
                className="min-w-0 flex-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 font-mono text-xs text-stone-700"
              />
              <button
                type="button"
                onClick={() => copy(inviteUrl(invite.code))}
                aria-label={copied ? 'Link copied' : 'Copy link'}
                className="grid h-8 w-8 place-items-center rounded-lg border border-stone-300 text-stone-600 hover:bg-stone-50"
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
              </button>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (
                  window.confirm(
                    'Make a new link? The old one stops working. Students who already joined stay.',
                  )
                ) {
                  const code = await renewInvite(userId);
                  if (code) setInvite({ code, available: true });
                }
              }}
              className="mt-1 flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800"
            >
              <RefreshCw size={12} /> New link
            </button>
          </>
        )}
        <EmailToggle />
        {students?.list.length > 0 && (
          <>
            <h3 className="mb-1 mt-4 text-sm font-semibold text-stone-800">
              Your students ({students.list.length})
            </h3>
            <ul className="grid gap-1">
              {students.list.map((s) => (
                <Person
                  key={s.id}
                  name={s.name}
                  testId="my-student"
                  removeLabel={`Remove ${s.name}`}
                  onRemove={async () => {
                    if (window.confirm(`Remove ${s.name} from your students?`)) {
                      await unlink(userId, s.id);
                      removed();
                    }
                  }}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
