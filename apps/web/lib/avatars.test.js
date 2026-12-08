import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILTIN_AVATARS,
  builtinAvatar,
  builtinId,
  mediaPrefix,
  safeAvatar,
  safeGuestAvatar,
} from './avatars.js';

const PREFIX = mediaPrefix('https://abc.supabase.co/');
const UID = '0b6f3c1e-8a7d-4f63-9d2e-5c1b2a3d4e5f';

describe('avatars', () => {
  it('every drawn avatar has a unique id', () => {
    const ids = BUILTIN_AVATARS.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('recognises drawn avatars', () => {
    assert.equal(builtinId(builtinAvatar('fox')), 'fox');
    assert.equal(builtinId('builtin:dragon'), null);
    assert.equal(builtinId('fox'), null);
    assert.equal(builtinId(null), null);
  });

  it('builds the media prefix without a double slash', () => {
    assert.equal(PREFIX, 'https://abc.supabase.co/storage/v1/object/public/media/');
    assert.equal(mediaPrefix(''), null);
  });

  it('accepts drawn avatars and photos from our own bucket', () => {
    assert.equal(safeAvatar('builtin:owl', PREFIX), 'builtin:owl');
    const photo = `${PREFIX}${UID}/avatar-abc123.webp`;
    assert.equal(safeAvatar(photo, PREFIX), photo);
  });

  it('refuses anything else', () => {
    for (const bad of [
      '',
      null,
      42,
      'builtin:nope',
      'https://evil.example/x.webp',
      `${PREFIX}${UID}/../x.webp`,
      `${PREFIX}${UID}/a.webp?track=1`,
      `${PREFIX}${UID}/a.svg`,
      `javascript:alert(1)`,
      `${PREFIX}${UID}/${'a'.repeat(600)}.webp`,
    ]) {
      assert.equal(safeAvatar(bad, PREFIX), null, String(bad));
    }
    // With no Supabase configured, only drawn avatars work.
    assert.equal(safeAvatar(`${PREFIX}${UID}/a.webp`, null), null);
  });

  it('guests only get drawn avatars', () => {
    assert.equal(safeGuestAvatar('builtin:cat'), 'builtin:cat');
    assert.equal(safeGuestAvatar(`${PREFIX}${UID}/a.webp`), null);
  });
});
