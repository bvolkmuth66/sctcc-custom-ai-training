#!/usr/bin/env node
/*
 * Unit tests for the intake record: validation, import, migration, schema.
 * No dependencies.  Run:  node tests/unit-tests.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const F = require('../apps/intake/intake-fields.js');
const V = require('../shared/utilities/validate.js');
const M = require('../shared/utilities/migrate.js');

const FIX = path.join(__dirname, 'synthetic-fixtures');
const load = (n) => JSON.parse(fs.readFileSync(path.join(FIX, n), 'utf8'));
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
function importFile(n) {
  const raw = load(n);
  const mig = M.migrate(raw, F.SCHEMA_VERSION);
  if (mig.error) { return { errors: [mig.error], record: null, dropped: [], notices: [] }; }
  return V.importRecord(mig.record, F);
}

console.log('Format checks');
test('engagement ID allows other numbering systems, rejects spaces', () => {
  const def = F.fieldByKey('engagementId');
  assert.strictEqual(V.formatError(def, 'AI-2026-001'), '');
  assert.strictEqual(V.formatError(def, 'CE_24-0193'), '');
  assert.ok(V.formatError(def, 'AI 2026'));
  assert.ok(V.formatError(def, 'ab'));
  assert.ok(V.engagementIdWarning('CE_24-0193'));
  assert.strictEqual(V.engagementIdWarning('AI-2026-001'), '');
});
test('email and phone formats', () => {
  assert.strictEqual(V.formatError({ type: 'email' }, 'a@b.org'), '');
  assert.ok(V.formatError({ type: 'email' }, 'a@b'));
  assert.strictEqual(V.formatError({ type: 'tel' }, '(320) 555-0100'), '');
  assert.strictEqual(V.formatError({ type: 'tel' }, '320-555-0101 ext 22'), '');
  assert.ok(V.formatError({ type: 'tel' }, 'call me'));
});
test('participant count parsing', () => {
  assert.deepStrictEqual(V.parseCount('12', false), { raw: '12', kind: 'exact', min: 12, max: 12 });
  assert.deepStrictEqual(V.parseCount('10-15', false), { raw: '10-15', kind: 'range', min: 10, max: 15 });
  assert.strictEqual(V.parseCount('15-10', false).kind, '');
  assert.strictEqual(V.parseCount('0', false).kind, '');
  assert.strictEqual(V.parseCount('10001', false).kind, '');
  assert.strictEqual(V.parseCount('', true).kind, 'unknown');
});
test('dates: real dates only, intake date not in the future', () => {
  const def = F.fieldByKey('client.intakeDate');
  assert.ok(V.formatError(def, '2026-02-30', { today: '2026-12-16' }));
  assert.ok(V.formatError(def, '2026-12-17', { today: '2026-12-16' }));
  assert.strictEqual(V.formatError(def, '2026-12-16', { today: '2026-12-16' }), '');
});

console.log('Required items');
test('blank record fails every required check except the defaulted intake date', () => {
  const r = F.blankRecord();
  const failing = F.requiredChecks().filter((c) => !c.test(r)).map((c) => c.id);
  assert.strictEqual(F.requiredChecks().length, 13, 'expected 12 required items + the conditional "other platform" name');
  assert.ok(failing.indexOf('client.intakeDate') === -1);
  assert.strictEqual(failing.length, 11);
});
test('each required item, removed alone, is reported', () => {
  const full = importFile('intake-full-valid.json').record;
  assert.ok(F.requiredChecks().every((c) => c.test(full)), 'full fixture should be complete');
  const breakers = {
    engagementId: (r) => { r.engagementId = ''; },
    'client.organizationName': (r) => { r.client.organizationName = ' '; },
    'client.primaryContact.name': (r) => { r.client.primaryContact.name = ''; },
    'contact-method': (r) => { r.client.primaryContact.email = ''; r.client.primaryContact.phone = ''; },
    preparedBy: (r) => { r.preparedBy = ''; },
    'client.intakeDate': (r) => { r.client.intakeDate = null; },
    'audience.participantCount': (r) => { r.audience.participantCount = V.parseCount('', false); },
    'platform.selected': (r) => { r.platform.selected = ''; },
    'platform.otherName': (r) => { r.platform.selected = 'other'; r.platform.otherName = ''; },
    'process-named': (r) => { r.processes.forEach((p) => { p.name = ''; }); },
    'objectives.capabilitiesAfterTraining': (r) => { r.objectives.capabilitiesAfterTraining = ''; },
    'assessment.successIndicators': (r) => { r.assessment.successIndicators = []; },
    'assessment.howClientRecognizesSuccess': (r) => { r.assessment.howClientRecognizesSuccess = ''; }
  };
  F.requiredChecks().forEach((c) => {
    const r = JSON.parse(JSON.stringify(full));
    assert.ok(breakers[c.id], 'no breaker for ' + c.id);
    breakers[c.id](r);
    const failing = F.requiredChecks().filter((x) => !x.test(r)).map((x) => x.id);
    assert.deepStrictEqual(failing, [c.id], c.id);
  });
});
test('Unknown counts as an answer for participant count', () => {
  const r = importFile('intake-full-valid.json').record;
  r.audience.participantCount = V.parseCount('', true);
  assert.ok(F.requiredChecks().every((c) => c.test(r)));
});

console.log('Import');
test('full fixture imports with no errors and round-trips exactly', () => {
  const raw = load('intake-full-valid.json');
  const res = V.importRecord(M.migrate(raw, F.SCHEMA_VERSION).record, F);
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.dropped, []);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(res.record)), raw);
});
test('partial draft imports; missing fields get empty defaults', () => {
  const res = importFile('intake-partial-draft.json');
  assert.deepStrictEqual(res.errors, []);
  assert.strictEqual(res.record.engagementId, 'TEST-2026-002');
  assert.strictEqual(res.record.processes.length, 3);
});
test('a file with only the envelope still loads', () => {
  const res = V.importRecord({ schemaVersion: '1.0.0', recordType: 'client-intake', engagementId: 'TEST-9' }, F);
  assert.deepStrictEqual(res.errors, []);
  assert.strictEqual(res.record.processes.length, 3, 'minimum process entries restored');
  assert.strictEqual(res.record.client.intakeDate, null, 'no invented intake date');
});
test('long-text fixture (25 processes, every long field at 5,000 characters) imports', () => {
  const res = importFile('intake-long-text.json');
  assert.deepStrictEqual(res.errors, []);
  assert.strictEqual(res.record.processes.length, 25);
  assert.strictEqual(res.record.processes[24].currentWorkflow.length, 5000);
});
test('hostile content imports as plain text (rendering is checked in the browser tests)', () => {
  const res = importFile('intake-hostile-content.json');
  assert.deepStrictEqual(res.errors, []);
  assert.ok(res.record.client.organizationName.indexOf('<script>') !== -1);
});
test('unknown fields are dropped and listed', () => {
  const res = importFile('notice-unknown-fields.json');
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.dropped.sort(), ['client.favoriteColor', 'unexpectedTopLevel']);
  assert.strictEqual(res.record.unexpectedTopLevel, undefined);
});
test('invalid files are rejected with a specific message', () => {
  assert.throws(() => JSON.parse(fs.readFileSync(path.join(FIX, 'invalid-not-json.json'), 'utf8')));
  const cases = {
    'invalid-wrong-record-type.json': /not a client intake record/,
    'invalid-newer-major.json': /newer version of the app/,
    'invalid-bad-enum.json': /processes\[1\]\.priority: .Urgent. is not an allowed value/,
    'invalid-over-limit.json': /client\.organizationName: text is 262 characters; the limit is 200/,
    'invalid-wrong-type.json': /processes: expected a list/
  };
  Object.keys(cases).forEach((n) => {
    const res = importFile(n);
    assert.strictEqual(res.record, null, n + ' should be rejected');
    assert.ok(res.errors.some((e) => cases[n].test(e)), n + ': ' + res.errors.join(' | '));
  });
});
test('prototype pollution keys are ignored', () => {
  const raw = JSON.parse('{"schemaVersion":"1.0.0","recordType":"client-intake","__proto__":{"polluted":true},"client":{"__proto__":{"polluted":true}}}');
  const res = V.importRecord(raw, F);
  assert.strictEqual(({}).polluted, undefined);
  assert.strictEqual(res.record.polluted, undefined);
});
test('duplicate entry IDs are replaced and stale priority references removed', () => {
  const raw = load('intake-full-valid.json');
  raw.processes[1].id = raw.processes[0].id;
  raw.objectives.priorityProcessIds.push('proc-doesnotexist');
  const res = V.importRecord(raw, F);
  assert.deepStrictEqual(res.errors, []);
  assert.notStrictEqual(res.record.processes[0].id, res.record.processes[1].id);
  assert.ok(res.record.objectives.priorityProcessIds.indexOf('proc-doesnotexist') === -1);
  assert.ok(res.notices.length >= 2);
});
test('count min/max are recomputed from the typed text, not trusted', () => {
  const raw = load('intake-full-valid.json');
  raw.audience.participantCount = { raw: '12', kind: 'exact', min: 999999, max: -4 };
  const res = V.importRecord(raw, F);
  assert.deepStrictEqual(res.record.audience.participantCount, { raw: '12', kind: 'exact', min: 12, max: 12 });
});

console.log('Migration');
test('older minor version is upgraded step by step', () => {
  const registry = { '1.0': (r) => { r.addedIn11 = true; return r; } };
  const res = M.migrate({ schemaVersion: '1.0.0', recordType: 'client-intake' }, '1.1.0', registry);
  assert.strictEqual(res.error, null);
  assert.strictEqual(res.record.schemaVersion, '1.1.0');
  assert.strictEqual(res.record.addedIn11, true);
  assert.ok(/upgraded/.test(res.notices[0]));
});
test('real 1.0.0 -> 1.1.0 migration: legacy fixture loads with empty systems fields', () => {
  const raw = load('legacy-v1.0.0-full.json');
  assert.strictEqual(raw.schemaVersion, '1.0.0');
  const mig = M.migrate(raw, F.SCHEMA_VERSION);
  assert.strictEqual(mig.error, null);
  assert.ok(/upgraded from schema 1.0.0 to 1.1.0/.test(mig.notices[0]));
  const res = V.importRecord(mig.record, F);
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.dropped, []);
  assert.deepStrictEqual(res.record.platform.systemsAccess, []);
  assert.strictEqual(res.record.platform.systemsNotes, '');
  assert.ok(res.record.processes.every((p) => Array.isArray(p.systems) && p.systems.length === 0));
  assert.strictEqual(res.record.client.organizationName, raw.client.organizationName, 'existing answers kept');
  assert.strictEqual(raw.schemaVersion, '1.0.0', 'input object not modified');
});
test('guidance file: every section has questions; examples point at real fields', () => {
  const G = require('../apps/intake/intake-guidance.js');
  F.SECTIONS.forEach((s) => assert.ok((G.QUESTIONS[s.id] || []).length >= 4, s.id));
  Object.keys(G.EXAMPLES).forEach((k) => {
    const parts = k.split('.');
    const top = F.fieldByKey(k) || (F.fieldByKey(parts[0]) && F.fieldByKey(parts[0]).fields.find((f) => f.key === parts[1]));
    assert.ok(top, 'example for unknown field ' + k);
  });
  G.QUESTIONS.processes.concat(G.QUESTIONS.platform).forEach((q) => assert.ok(q.length <= F.LIMITS.text, 'question too long for open questions: ' + q));
});
test('missing migration step is an error', () => {
  const res = M.migrate({ schemaVersion: '1.0.0' }, '1.2.0', { '1.0': (r) => r });
  assert.ok(/No upgrade/.test(res.error));
});
test('newer minor loads with a notice; older major and missing version are rejected', () => {
  assert.ok(/newer version/.test(M.migrate({ schemaVersion: '1.4.0' }, '1.0.0').notices[0]));
  assert.ok(M.migrate({ schemaVersion: '0.9.0' }, '1.0.0').error);
  assert.ok(M.migrate({}, '1.0.0').error);
});

console.log('Schema file');
test('shared/schemas/client-intake.schema.json is up to date', () => {
  const gen = require('./tools/generate-schema.js');
  const onDisk = fs.readFileSync(path.join(__dirname, '..', 'shared', 'schemas', 'client-intake.schema.json'), 'utf8');
  assert.strictEqual(onDisk, JSON.stringify(gen.build(), null, 2) + '\n', 'run: node tests/tools/generate-schema.js');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
