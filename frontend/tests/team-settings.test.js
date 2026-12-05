import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { mountHook } from './helpers/pollingHookHarness.js';
import { registerToastHandler } from '@/utils/toast.js';
import {
    mapTeamSettings,
    teamUpdatePayload,
    unchangedTeamFields
} from '@/components/features/CTFGame/Team/model.js';

const helperURL = new URL('./helpers/pollingHookHarness.js', import.meta.url).href;
const teamURL = new URL('./helpers/teamSettingsHarness.js', import.meta.url).href;
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/Team\/useTeamSettings\.js$/.test(context.parentURL ?? '')) {
      if (['react', 'react-i18next', '@/utils/toast'].includes(specifier)) {
        return { url: helperURL, shortCircuit: true };
      }
      if (['@/api/game/team', '@/components/features/CTFGame/Team/loader'].includes(specifier)) {
        return { url: teamURL, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});
const { default: useTeamSettings } = await import('@/components/features/CTFGame/Team/useTeamSettings.js');
loader.deregister();

// The team toasts carry a title only, so this file collects them without the description contract.
const notices = [];
registerToastHandler((notice) => {
  notices.push(notice);
});

function withClipboard(writeText) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

test('maps the captain separately and preserves member IDs without mutating API data', () => {
  const info = Object.freeze({ name: 'Team', picture: '/team.png', description: 'Bio', captain_id: 2 });
  const members = Object.freeze([
    Object.freeze({ id: 1, name: 'Member', picture: '/member.png', email: 'member@example.com' }),
    Object.freeze({ id: 2, name: 'Captain', picture: '/captain.png', email: 'captain@example.com' }),
  ]);
  const result = mapTeamSettings(info, members, 'invite-code');
  assert.deepEqual(result, {
    name: 'Team', picture: '/team.png', description: 'Bio', captainId: 2, inviteCode: 'invite-code',
    leader: { name: 'Captain', picture: '/captain.png', email: 'captain@example.com' },
    members: [{ id: 1, name: 'Member', picture: '/member.png', email: 'member@example.com' }],
  });
  assert.equal(result instanceof Promise, false);
  assert.notEqual(result.members[0], members[0]);
});

test('a missing captain does not crash mapping or remove other members', () => {
  const result = mapTeamSettings({ captain_id: 5 }, [{ id: 1, name: 'Member' }], '');
  assert.deepEqual(result.leader, { name: '', picture: '', email: '' });
  assert.equal(result.members.length, 1);
  assert.equal(result.inviteCode, '');
});

test('an empty member list remains valid', () => {
  assert.deepEqual(mapTeamSettings({ captain_id: 5 }, [], undefined).members, []);
});

test('saving omits an unchanged captain and excludes display-only fields', () => {
  const description = 'x'.repeat(120);
  assert.deepEqual(teamUpdatePayload({ name: '', description, newLeader: 'Member', captainId: 2, inviteCode: 'secret' }), {
    name: '', description,
  });
});

test('leadership selection sends a numeric member ID instead of a username', () => {
  assert.deepEqual(teamUpdatePayload({ name: 'Team', description: '', newLeader: '12' }), {
    name: 'Team', description: '', captain_id: 12,
  });
  for (const newLeader of ['', 'Member', '0', '-1', '1.5']) {
    assert.equal('captain_id' in teamUpdatePayload({ name: 'Team', description: '', newLeader }), false);
  }
});

test('refresh applies untouched fields but preserves edits made during the request', () => {
  const data = Object.freeze({ name: 'Old name', description: 'Old bio', inviteCode: 'old-code', picture: '/new.png', members: [] });
  assert.deepEqual(unchangedTeamFields(data, {}, { name: 1, description: 1, inviteCode: 1 }), {
    picture: '/new.png', members: [],
  });
});

test('refresh accepts fields whose versions have not changed, including earlier local edits', () => {
  assert.deepEqual(unchangedTeamFields({ name: 'Server name', inviteCode: 'new-code' }, { name: 2 }, { name: 2 }), {
    name: 'Server name', inviteCode: 'new-code',
  });
});

test('the invite code is reported as copied only after the clipboard accepted it', async (t) => {
  const writes = [];
  let accept;
  withClipboard((value) => {
    writes.push(value);
    return new Promise((resolve) => {
      accept = resolve;
    });
  });
  notices.length = 0;
  const host = mountHook(() => useTeamSettings(7, () => {}));
  t.after(() => host.unmount());
  await host.flush();
  assert.equal(host.value.team.inviteCode, 'invite-code');

  const copied = host.value.onCopyCode();
  await host.flush();
  assert.deepEqual(writes, ['invite-code']);
  assert.deepEqual(notices, []);

  accept();
  await copied;
  assert.equal(notices.length, 1);
  assert.equal(notices[0].color, 'success');
  assert.equal(notices[0].title, 'game.team.toast.inviteCopied');
});

test('a rejected clipboard write reports a failure instead of a success', async (t) => {
  withClipboard(() => Promise.reject(new Error('denied')));
  notices.length = 0;
  const host = mountHook(() => useTeamSettings(7, () => {}));
  t.after(() => host.unmount());
  await host.flush();

  await host.value.onCopyCode();
  assert.equal(notices.length, 1);
  assert.equal(notices[0].color, 'danger');
  assert.equal(notices[0].title, 'game.team.toast.inviteCopyFailed');
  assert.equal(notices[0].description, 'denied');
});
