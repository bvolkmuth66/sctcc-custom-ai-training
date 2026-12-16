#!/usr/bin/env node
/*
 * Regenerates the synthetic test records in tests/synthetic-fixtures/.
 * Every record is fictional: organization names start with "SYNTHETIC -"
 * and engagement IDs start with "TEST-".
 *
 *   node tests/tools/make-fixtures.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const F = require('../../apps/intake/intake-fields.js');

const OUT = path.join(__dirname, '..', 'synthetic-fixtures');
const FIXED = new Date('2026-12-16T15:00:00Z');

function write(name, obj) {
  const text = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) + '\n';
  fs.writeFileSync(path.join(OUT, name), text);
}

let n = 0;
function fixId(prefix) { n += 1; return prefix + '-fixture' + String(n).padStart(3, '0'); }

function base() {
  n = 0;
  const r = F.blankRecord(FIXED);
  r.client.intakeDate = '2026-12-15';
  F.allTopFields().forEach((f) => {
    if (f.type === 'repeat') { F.getPath(r, f.key).forEach((it) => { it.id = fixId(f.idPrefix); }); }
  });
  return r;
}

/* ---------- full, valid record ---------- */
function full() {
  const r = base();
  r.engagementId = 'TEST-2026-001';
  r.preparedBy = 'SYNTHETIC Intake Person';
  r.revision = 2;
  r.updatedAt = '2026-12-16T16:20:00.000Z';
  r.revisionHistory = [
    { revision: 1, savedAt: '2026-12-15T21:05:00.000Z', savedBy: 'SYNTHETIC Intake Person', note: 'First interview' },
    { revision: 2, savedAt: '2026-12-16T16:20:00.000Z', savedBy: 'SYNTHETIC Intake Person', note: 'Added logistics after follow-up call' }
  ];
  Object.assign(r.client, {
    organizationName: 'SYNTHETIC - Northstar Example Supply Co.',
    industryDescription: 'Fictional regional distributor of office and janitorial supplies, used only for testing.',
    primaryContact: { name: 'Pat Example', role: 'Operations Manager', email: 'pat.example@example.org', phone: '(320) 555-0100' },
    otherContacts: [
      { id: fixId('contact'), order: 1, name: 'Lee Sample', role: 'IT Lead', email: 'lee.sample@example.org', phone: '320-555-0101 ext 22', purpose: 'Licensing and account questions' }
    ],
    inquiryNotes: 'Contacted SCTCC after a chamber of commerce event.\nWants training before the spring busy season.'
  });
  Object.assign(r.audience, {
    participantCount: { raw: '18-22', kind: 'range', min: 18, max: 22 },
    roles: [
      { id: fixId('role'), order: 1, roleTeam: 'Customer service', approxCount: '10' },
      { id: fixId('role'), order: 2, roleTeam: 'Purchasing', approxCount: '6' }
    ],
    computerProficiency: 'mixed',
    aiFamiliarity: 'some-tried',
    experienceDifferences: 'A few staff use AI at home; most have not tried it.',
    accessibilityConsiderations: { value: '', state: 'unknown' },
    constraints: 'Customer service must keep phones covered; training in two groups.'
  });
  Object.assign(r.platform, {
    selected: 'microsoft-copilot', otherName: '', additionalPlatforms: '',
    edition: { value: '', state: 'unknown' },
    management: 'organization-managed', accountsProvisioned: 'partly',
    currentUsage: 'Managers have licenses; staff do not yet.',
    permittedFeatures: { value: 'Chat in Outlook and Word. No external web content.', state: 'answered' },
    integrations: { value: 'Microsoft 365', state: 'answered' },
    itRestrictions: { value: 'No customer account numbers in prompts.', state: 'answered' },
    sandboxAvailable: 'no',
    systemsAccess: ['email-calendar', 'documents-files', 'erp-finance'],
    systemsNotes: 'Outlook and SharePoint through Microsoft 365. Inventory system (ERP) is not connected; IT lead approves access.',
    licensingFollowUp: { flag: true, note: 'Confirm which license staff will receive before training.' }
  });
  r.processes = [
    { id: fixId('proc'), order: 1, name: 'Weekly reorder summary', roleTeam: 'Purchasing', frequency: 'weekly', frequencyNote: '',
      currentWorkflow: 'Export inventory report, review by hand, write an email to the purchasing lead.',
      inputs: 'Inventory spreadsheet export (description only).', outputs: 'Short summary email with items to reorder.',
      painPoints: 'Takes most of Monday morning.', aiOpportunities: 'Draft the summary from a sanitized table.',
      desiredOutcome: 'Summary drafted in under 30 minutes and checked by a person.', toolsDependencies: 'Excel, Outlook',
      systems: ['databases-reporting', 'erp-finance', 'email-calendar'],
      restrictions: ['human-review-required'], restrictionNotes: '', priority: 'high',
      baseline: { value: 'About 3 hours per week, estimated by the manager.', state: 'answered' } },
    { id: fixId('proc'), order: 2, name: 'Customer email replies', roleTeam: 'Customer service', frequency: 'daily', frequencyNote: '',
      currentWorkflow: 'Staff write replies from scratch.', inputs: 'Customer questions (no real emails).', outputs: 'Professional reply drafts.',
      painPoints: 'Inconsistent tone.', aiOpportunities: 'Draft and refine replies.', desiredOutcome: 'Consistent, professional replies.',
      toolsDependencies: 'Outlook', systems: ['email-calendar', 'customer-service'], restrictions: ['confidential-data', 'no-client-data-in-ai'], restrictionNotes: 'Remove customer names before using AI.',
      priority: 'medium', baseline: { value: '', state: 'unknown' } },
    { id: fixId('proc'), order: 3, name: '', roleTeam: '', frequency: '', frequencyNote: '', currentWorkflow: '', inputs: '', outputs: '',
      painPoints: '', aiOpportunities: '', desiredOutcome: '', toolsDependencies: '', systems: [], restrictions: [], restrictionNotes: '', priority: '',
      baseline: { value: '', state: '' } }
  ];
  Object.assign(r.objectives, {
    capabilitiesAfterTraining: 'Use Copilot to draft and check routine emails and summaries, and know what must not go into it.',
    priorityProcessIds: [r.processes[0].id, r.processes[1].id],
    priorityOther: '', expectedBenefits: 'Time saved on routine writing; more consistent tone.',
    successDescription: 'Staff use it weekly without IT tickets.', outOfScope: 'Programming and data analysis.'
  });
  Object.assign(r.logistics, {
    deliveryMode: 'in-person', location: { value: 'Client break room (fictional)', state: 'answered' },
    dateWindows: 'February, Tuesday or Thursday mornings.', cohorts: { value: 'Two groups of about 10', state: 'answered' },
    devices: { value: 'Company laptops', state: 'answered' }, network: { value: 'Guest Wi-Fi available', state: 'answered' },
    requiredAccounts: { value: '', state: 'unknown' }, scheduleConstraints: 'Not during month-end close.',
    accessibilityNeeds: { value: '', state: 'not-applicable' }, otherConsiderations: ''
  });
  Object.assign(r.considerations, {
    aiPolicyExists: 'in-development', aiPolicySummary: 'Draft policy bans customer data in public AI tools.',
    privacyConcerns: 'Customer names and pricing.', sampleData: 'synthetic-only',
    approvalsNeeded: { value: 'Owner signs off on the training plan.', state: 'answered' },
    specialRequirements: '', knownRisks: 'Licenses may not arrive in time.',
    openQuestions: [{ id: fixId('q'), order: 1, question: 'Which Copilot license will staff have?', owner: 'client', notes: 'IT lead to confirm.' }],
    otherNotes: ''
  });
  Object.assign(r.assessment, {
    successIndicators: ['independent-task-completion', 'responsible-use', 'measurable-efficiency'],
    successIndicatorOther: '',
    methods: ['practical-demonstration', 'self-assessment'],
    proficiencyStandard: 'undecided', proficiencyExpectations: '',
    documentation: ['attendance-record', 'certificate-participation', 'individual-results'], documentationOther: '',
    followUp: { types: ['supervisor-feedback'], timing: '60-days', timingOther: '', measures: 'Supervisor checklist of observed use.' },
    observableIndicators: [
      { id: fixId('ind'), order: 1, objective: 'Faster reorder summaries', behavior: 'Draft the weekly summary with Copilot and verify it', evidence: 'Before/after drafts', measurement: 'Time per summary against the 3-hour estimate' }
    ],
    howClientRecognizesSuccess: 'Purchasing finishes the summary before 10 a.m. Monday, and customer replies sound consistent.'
  });
  r.status = 'intake-complete';
  return r;
}

/* ---------- partial draft: only an engagement ID ---------- */
function partial() {
  const r = base();
  r.engagementId = 'TEST-2026-002';
  r.client.intakeDate = null;
  return r;
}

/* ---------- long text: every long field at the limit, 25 processes ---------- */
function longText() {
  const r = full();
  r.engagementId = 'TEST-2026-003';
  r.client.organizationName = 'SYNTHETIC - Long Text Test Organization';
  const para = 'SYNTHETIC long answer. This sentence repeats to test wrapping, pagination, and complete printing without truncation. ';
  const fill = (max) => { let s = ''; while (s.length < max) { s += para; } return s.slice(0, max - 4) + ' END'; };
  function fillDefs(fields, obj) {
    fields.forEach((f) => {
      if (f.type === 'longtext') { F.setPath(obj, f.key, fill(F.maxFor(f))); }
      if (f.type === 'stateful' && f.base === 'longtext') { F.setPath(obj, f.key, { value: fill(F.maxFor(f)), state: 'answered' }); }
    });
  }
  F.allTopFields().forEach((f) => { if (f.type !== 'repeat') { fillDefs([f], r); } });
  const procDef = F.fieldByKey('processes');
  r.processes = [];
  for (let i = 0; i < 25; i++) {
    const p = F.blankItem(procDef, i + 1);
    p.id = 'proc-long' + String(i + 1).padStart(3, '0');
    p.name = 'SYNTHETIC process ' + (i + 1);
    fillDefs(procDef.fields, p);
    r.processes.push(p);
  }
  r.objectives.priorityProcessIds = ['proc-long001'];
  r.assessment.proficiencyStandard = 'yes'; /* so every conditional long field is shown and printed */
  return r;
}

/* ---------- hostile content: HTML and script in every text field ---------- */
function hostile() {
  const r = full();
  r.engagementId = 'TEST-2026-004';
  const bad = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script><b>bold?</b>';
  function walk(obj) {
    Object.keys(obj).forEach((k) => {
      if (k === 'id' || k === 'schemaVersion' || k === 'recordType' || k === 'classification' || k === 'status' || k === 'engagementId') { return; }
      const v = obj[k];
      if (typeof v === 'string' && v && !/^\d{4}-\d{2}-\d{2}/.test(v) && !/^[a-z0-9-]+$/.test(v)) { obj[k] = (bad + ' ' + v).slice(0, k === 'phone' ? 40 : 200); }
      else if (v && typeof v === 'object') { walk(v); }
    });
  }
  walk(r);
  r.client.organizationName = 'SYNTHETIC - ' + bad;
  r.status = 'draft';
  return r;
}

const fullRec = full();
write('intake-full-valid.json', fullRec);
write('intake-partial-draft.json', partial());
write('intake-long-text.json', longText());
write('intake-hostile-content.json', hostile());

/* ---------- invalid files (each must be rejected) ---------- */
write('invalid-not-json.json', '{ "schemaVersion": "1.0.0", "recordType": "client-intake", oops }\n');
write('invalid-wrong-record-type.json', Object.assign({}, fullRec, { recordType: 'course-proposal' }));
write('invalid-newer-major.json', Object.assign({}, fullRec, { schemaVersion: '2.0.0' }));
const badEnum = JSON.parse(JSON.stringify(fullRec));
badEnum.processes[1].priority = 'Urgent';
write('invalid-bad-enum.json', badEnum);
const overLimit = JSON.parse(JSON.stringify(fullRec));
overLimit.client.organizationName = 'SYNTHETIC - ' + 'x'.repeat(250);
write('invalid-over-limit.json', overLimit);
const wrongType = JSON.parse(JSON.stringify(fullRec));
wrongType.processes = 'not a list';
write('invalid-wrong-type.json', wrongType);

/* ---------- loads with notices ---------- */
const extra = JSON.parse(JSON.stringify(fullRec));
extra.engagementId = 'TEST-2026-005';
extra.unexpectedTopLevel = 'should be dropped';
extra.client.favoriteColor = 'should be dropped';
write('notice-unknown-fields.json', extra);

console.log('Fixtures written to ' + OUT);
