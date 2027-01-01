import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const password = 'integration-test-only';
const adminEmail = 'workflow-admin@example.com';
const reportData = {
  title: 'Reading group',
  description: 'Organised a reading group in the library.',
  eventDate: new Date().toISOString().slice(0, 10),
};
let mongo, uploads, server, baseUrl, admin, User;

before(async () => {
  // Never connect to the configured application database or use the live uploads directory.
  mongo = await MongoMemoryServer.create();
  uploads = await mkdtemp(join(tmpdir(), 'area-connect-test-'));
  process.env.NODE_ENV = 'test';
  process.env.MONGO_URI = mongo.getUri('workflow');
  process.env.PRIMARY_ADMIN_EMAIL = adminEmail;
  process.env.INITIAL_ADMIN_PASSWORD = password;
  const { env } = await import('../src/config/env.js');
  env.uploadsDir = uploads;
  await mongoose.connect(env.mongoUri);
  const { runSeed } = await import('../src/seed.js');
  const { app } = await import('../src/app.js');
  ({ User } = await import('../src/models/User.js'));
  await runSeed();
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  admin = await api('/auth/login', { body: { email: adminEmail, password } });
  assert.equal(admin.user.role, 'admin');
  assert.equal(admin.user.needsProfile, false);
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  await mongo?.stop();
  if (uploads) await rm(uploads, { recursive: true, force: true });
});

async function api(path, { as, body, method = body ? 'POST' : 'GET', status = 200 } = {}) {
  const multipart = body instanceof FormData;
  const response = await fetch(baseUrl + '/api' + path, {
    method,
    headers: {
      ...(as && { Authorization: 'Bearer ' + as.token }),
      ...(body && !multipart && { 'Content-Type': 'application/json' }),
    },
    body: multipart ? body : JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, method + ' ' + path + ' (' + response.status + ') ' + (data.error || ''));
  return data;
}

function signup(name, extra = {}, status = 201) {
  const email = name.replaceAll(' ', '.').toLowerCase() + '@example.com';
  return api('/auth/register', { body: { name, email, password, phone: '+91 98765 01234', ...extra }, status });
}

const submit = (as, body = reportData) => api('/area/reports', { as, body, status: 201 }).then(data => data.report);
const review = (report, body, status = 200) => api('/admin/reports/' + report._id + '/review', { as: admin, body, status });
const leaderboard = () => api('/public/members/leaderboard').then(data => data.leaderboard);

test('personal signup, committee signup, restricted profile edits and legacy onboarding', async () => {
  await signup('Invalid', { phone: '' }, 400);
  await signup('Invalid', { phone: 'abc123' }, 400);
  await signup('Invalid', { role: 'admin' }, 400);
  await signup('Invalid', { email: adminEmail }, 409);
  const coordinator = await signup('Coordinator', { role: 'area', createCommittee: true, newCommitteeName: 'Library' });
  assert.equal(coordinator.user.area.name, 'Library');
  await signup('Invalid', { areaId: coordinator.user.areaId }, 403);
  const directory = JSON.stringify(await api('/public/areas'));
  assert.ok(!directory.includes(coordinator.user.email) && !directory.includes(coordinator.user.phone));

  const member = await signup('New Member');
  assert.equal(member.user.role, 'member');
  assert.equal(member.user.areaId, null);
  assert.equal(member.user.needsProfile, false);
  const patch = (body, status = 200) => api('/auth/profile', { as: member, method: 'PATCH', body, status });
  await patch({ role: 'admin' }, 400);
  await patch({ email: adminEmail }, 400);
  await patch({ areaId: coordinator.user.areaId }, 400);
  await patch({ name: 'Updated Member', designation: 'Volunteer' });
  const { user } = await api('/auth/me', { as: member });
  assert.equal(user.name, 'Updated Member');
  assert.equal(user.designation, 'Volunteer');
  assert.ok(!('passwordHash' in user));

  // Older accounts were allowed to register without a phone number.
  await User.updateOne({ _id: member.user.id }, { phone: '' });
  const legacy = await api('/auth/login', { body: { email: user.email, password } });
  assert.equal(legacy.user.needsProfile, true);
  const blocked = await api('/area/reports', { as: legacy, status: 403 });
  assert.equal(blocked.code, 'PROFILE_INCOMPLETE');
  const completed = await api('/auth/profile', { as: legacy, method: 'PATCH', body: { phone: '9876543210' } });
  assert.equal(completed.user.needsProfile, false);
  await api('/area/reports', { as: legacy });
});

test('individual evidence stays private before and after approval, with a revision round trip', async () => {
  const author = await signup('Report Author');
  const other = await signup('Other Member');
  const form = new FormData();
  for (const [key, value] of Object.entries(reportData)) form.set(key, value);
  // A one-pixel PNG and a small PDF exercise both image and document evidence.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a5kAAAAASUVORK5CYII=', 'base64');
  form.append('evidence', new Blob([png], { type: 'image/png' }), 'photo.png');
  form.append('evidence', new Blob(['%PDF-1.4\n%%EOF'], { type: 'application/pdf' }), 'brief.pdf');
  const report = await submit(author, form);
  assert.equal(report.status, 'submitted');
  assert.deepEqual(report.evidence.map(e => e.mediaType), ['image', 'pdf']);
  const path = '/area/reports/' + report._id;
  const reviewPath = '/admin/reports/' + report._id + '/review';
  await api(path, { as: other, status: 404 });
  await api(path, { as: other, method: 'PUT', body: reportData, status: 404 });
  await api(reviewPath, { as: author, body: { decision: 'approve', mark: 100 }, status: 403 });
  const { reports } = await api('/admin/reports?status=submitted', { as: admin });
  assert.equal(reports.find(r => r._id === report._id).submittedBy.name, author.user.name);
  const { notifications } = await api('/admin/notifications', { as: admin });
  assert.ok(notifications.some(n => n.type === 'submitted' && n.link.endsWith(report._id)));

  async function checkEvidence() {
    const url = baseUrl + report.evidence[0].url;
    for (const session of [null, other, author, admin]) {
      const headers = session ? { Cookie: 'ac_token=' + session.token } : {};
      const response = await fetch(url, { headers });
      const bytes = Buffer.from(await response.arrayBuffer());
      if (session === author || session === admin) {
        assert.equal(response.status, 200);
        assert.deepEqual(bytes, png);
      } else {
        assert.equal(response.status, 404);
      }
    }
  }
  await checkEvidence();
  await review(report, { decision: 'revision', feedback: 'Confirm venue' });
  const updated = await api(path, { as: author, method: 'PUT', body: { ...reportData, venue: 'Town library' } });
  assert.equal(updated.report.status, 'submitted');
  assert.equal(updated.report.evidence.length, 2);
  await review(report, { decision: 'approve', expectedUpdatedAt: report.updatedAt }, 409);
  await review(report, { decision: 'approve' });
  assert.ok(!(await leaderboard()).some(row => row.name === author.user.name));
  await checkEvidence();
  assert.ok(!(await api('/public/works')).works.some(work => work._id === report._id));
  assert.ok(!(await api('/area/notifications', { as: other })).notifications.some(n => n.link.endsWith(report._id)));
});

test('the podium ranks approved marks per person and reflects score changes and rejection', async () => {
  const members = await Promise.all(['First', 'Second', 'Third', 'Fourth'].map(name => signup(name)));
  const reports = [];
  for (const [index, member] of members.entries()) {
    reports.push(await submit(member));
    await review(reports[index], { decision: 'approve', mark: [70, 80, 60, 0][index] });
  }
  const extra = await submit(members[0], { ...reportData, title: 'Second session' });
  await review(extra, { decision: 'approve', mark: 22.5 });
  const rows = await leaderboard();
  assert.deepEqual(rows, [
    { rank: 1, name: 'First', score: 92.5, markedReports: 2 },
    { rank: 2, name: 'Second', score: 80, markedReports: 1 },
    { rank: 3, name: 'Third', score: 60, markedReports: 1 },
    { rank: 4, name: 'Fourth', score: 0, markedReports: 1 },
  ]);
  const overview = await api('/public/overview');
  assert.deepEqual(overview.topMembers, rows.slice(0, 3));
  assert.deepEqual(overview.monthlyMembers, rows.slice(0, 3));
  await review(extra, { decision: 'approve', mark: 2 });
  assert.equal((await leaderboard())[1].score, 72);
  assert.equal((await api('/area/dashboard', { as: members[0] })).summary.currentRank, 2);
  assert.equal((await api('/area/scores', { as: members[0] })).entries.length, 2);
  await review(reports[1], { decision: 'reject', reason: 'Duplicate' }, 409);
  await review(reports[1], { decision: 'reject', reason: 'Duplicate', replaceScores: true });
  assert.deepEqual((await leaderboard()).map(row => row.name), ['First', 'Third', 'Fourth']);
  assert.equal((await api('/area/scores', { as: members[1] })).entries.length, 0);
});

test('personal, committee and global notifications have independent read receipts', async () => {
  const recipient = await signup('Private Recipient');
  const other = await signup('Other Recipient');
  const committee = await signup('Team Recipient', { role: 'area', createCommittee: true, newCommitteeName: 'Training' });
  const send = (title, target, status = 201) => api('/admin/notifications/send', {
    as: admin, body: { title, message: 'Upcoming event details.', ...target }, status,
  });
  await send('Ambiguous', { recipientId: other.user.id, areaId: committee.user.areaId }, 400);
  const { notification: direct } = await send('Direct', { recipientId: recipient.user.id });
  await send('Committee', { areaId: committee.user.areaId });
  const { notification: broadcast } = await send('Broadcast', { recipientRole: 'all' });
  const feed = as => api('/area/notifications', { as });
  const titles = async as => (await feed(as)).notifications.map(n => n.title);
  assert.deepEqual(await titles(recipient), ['Broadcast', 'Direct']);
  assert.deepEqual(await titles(other), ['Broadcast']);
  assert.deepEqual(await titles(committee), ['Broadcast', 'Committee']);
  await api('/area/notifications/' + direct._id + '/read', { as: other, method: 'POST', status: 404 });
  await api('/area/notifications/' + broadcast._id + '/read', { as: recipient, method: 'POST' });
  const { notifications, unreadCount } = await feed(recipient);
  assert.equal(unreadCount, 1);
  assert.equal(notifications[0].isRead, true);
  assert.ok(!('readBy' in notifications[0]));
  await api('/area/notifications/read-all', { as: recipient, method: 'POST' });
  assert.equal((await feed(recipient)).unreadCount, 0);
  assert.equal((await feed(other)).unreadCount, 1);
});

test('committee members keep separate reports, feedback and personal marks', async () => {
  const coordinator = await signup('Library Lead', { role: 'area', createCommittee: true, newCommitteeName: 'Study Circle' });
  const email = 'participant@example.com';
  const areaId = coordinator.user.areaId;
  await api('/admin/users', {
    as: admin, status: 201,
    body: { email, password, name: 'Participant', phone: '9876512340', role: 'member', areaId },
  });
  const member = await api('/auth/login', { body: { email, password } });
  const report = await submit(member, { ...reportData, submittedBy: coordinator.user.id });
  assert.equal(report.submittedBy, member.user.id);
  assert.equal(report.areaId, areaId);
  const path = '/area/reports/' + report._id;
  await api(path, { as: coordinator, status: 404 });
  await api(path, { as: coordinator, method: 'PUT', body: reportData, status: 404 });
  const queue = await api('/admin/reports?view=queue', { as: admin });
  assert.equal(queue.reports.find(r => r._id === report._id).submittedBy.name, 'Participant');
  await review(report, { decision: 'approve', mark: 10, feedback: 'Private feedback' });
  const feed = await api('/area/notifications', { as: coordinator });
  assert.ok(!feed.notifications.some(n => n.link.endsWith(report._id)));
  assert.equal((await api('/area/scores', { as: coordinator })).entries.length, 0);
  assert.equal((await api('/area/scores', { as: member })).entries[0].pointsAwarded, 10);
  const published = (await api('/public/works?areaId=' + areaId)).works[0];
  assert.equal(published._id, report._id);
  assert.ok(!('adminFeedback' in published) && !('submittedBy' in published));
});

test('reverse proxy headers, CORS origin checks, and cross-site session cookies work cleanly', async () => {
  const crossRes = await fetch(baseUrl + '/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:5173',
      'X-Forwarded-For': '203.0.113.5',
      'X-Forwarded-Proto': 'https',
    },
    body: JSON.stringify({ email: adminEmail, password }),
  });
  assert.equal(crossRes.status, 200);
  assert.equal(crossRes.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal(crossRes.headers.get('access-control-allow-credentials'), 'true');
  const crossCookie = crossRes.headers.get('set-cookie') || '';
  assert.match(crossCookie, /SameSite=None/i);
  assert.match(crossCookie, /Secure/i);

  const sameRes = await fetch(baseUrl + '/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': '203.0.113.5',
      'X-Forwarded-Proto': 'https',
    },
    body: JSON.stringify({ email: adminEmail, password }),
  });
  assert.equal(sameRes.status, 200);
  const sameCookie = sameRes.headers.get('set-cookie') || '';
  assert.match(sameCookie, /SameSite=Lax/i);
  assert.match(sameCookie, /Secure/i);

  const blockedRes = await fetch(baseUrl + '/api/public/site-config', {
    headers: { Origin: 'https://untrusted.example' },
  });
  assert.equal(blockedRes.status, 200);
  assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
});
