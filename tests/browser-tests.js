#!/usr/bin/env node
/*
 * Browser tests for the intake app, using Playwright with an installed
 * Chrome or Edge. Playwright is a test-only tool and is not part of the app.
 *
 *   npm install --no-save playwright      (once)
 *   node tests/browser-tests.js [path-to-chrome]
 *
 * Writes test PDFs to tests/output/ (ignored by git).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const assert = require('assert');
const { execFileSync } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(path.join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright'))); }

const ROOT = path.join(__dirname, '..');
const FIX = path.join(__dirname, 'synthetic-fixtures');
const OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });
const APP_FILE = 'file://' + path.join(ROOT, 'apps', 'intake', 'index.html');
const CHROME = process.argv[2] || ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find((p) => fs.existsSync(p));

let passed = 0, failed = 0;
const results = [];
async function test(id, name, fn) {
  try { await fn(); passed++; results.push([id, name, 'Pass', '']); console.log('  ok   ' + id + ' ' + name); }
  catch (e) { failed++; results.push([id, name, 'FAIL', e.message.split('\n')[0]]); console.log('  FAIL ' + id + ' ' + name + '\n       ' + e.message.split('\n').slice(0, 3).join('\n       ')); }
}

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const server = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME });
  const context = await browser.newContext({ acceptDownloads: true });
  const requests = [];
  const consoleMsgs = [];

  async function openApp(url) {
    const page = await context.newPage();
    page.on('request', (r) => requests.push(r.url()));
    page.on('console', (m) => consoleMsgs.push(m.type() + ': ' + m.text()));
    page.on('pageerror', (e) => consoleMsgs.push('pageerror: ' + e.message));
    await page.goto(url || APP_FILE);
    await page.waitForSelector('main h2');
    return page;
  }
  async function loadFixture(page, name) {
    await page.setInputFiles('#load-input', path.join(FIX, name));
    await page.waitForTimeout(250);
  }
  async function dialogText(page) {
    const d = page.locator('dialog[open]');
    return (await d.count()) ? d.innerText() : '';
  }
  async function closeDialog(page) {
    const d = page.locator('dialog[open]');
    if (await d.count()) { await d.locator('button').last().click(); }
  }
  async function saveDraft(page, note) {
    await page.click('#btn-save');
    if (note) { await page.fill('#save-note', note); }
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('dialog[open] button:has-text("Save draft")')]);
    const file = path.join(os.tmpdir(), 'intake-test-' + Date.now() + '.json');
    await dl.saveAs(file);
    return { name: dl.suggestedFilename(), file, json: JSON.parse(fs.readFileSync(file, 'utf8')) };
  }

  let page = await openApp();

  await test('T13a', 'Opens from a local folder with the security policy on', async () => {
    assert.ok(await page.evaluate(() => !!(window.SCTCC && window.SCTCC.intakeApp)), 'scripts did not run');
    assert.strictEqual(await page.locator('main h2').innerText(), 'Client Training Intake');
  });

  await test('T1', 'Intake Complete is blocked until every required item is filled', async () => {
    await page.click('text=Start a new intake');
    await page.fill('#f-client-organizationName', 'SYNTHETIC - Test Org');
    await page.click('button:has-text("Next")');
    const summary = await page.locator('#error-summary').innerText();
    assert.ok(/items to check/.test(summary), summary);
    assert.ok(/Engagement ID/.test(summary) && /email or phone/.test(summary), summary);
    assert.ok(await page.evaluate(() => document.activeElement.id === 'error-summary'), 'focus should move to summary');
    assert.strictEqual(await page.getAttribute('#f-engagementId', 'aria-invalid'), 'true');
    await page.click('#btn-new'); /* dirty: should ask */
    assert.ok(/Discard unsaved changes/.test(await dialogText(page)));
    await page.click('dialog[open] button:has-text("Keep working")');
    page.evaluate(() => window.SCTCC.intakeApp.go('review'));
    await page.waitForSelector('#status-intake-complete');
    assert.ok(await page.isDisabled('#status-intake-complete'));
    const todo = await page.locator('.todo-list li').count();
    assert.strictEqual(todo, 10, 'expected 10 missing items (organization name typed, intake date pre-filled), got ' + todo);
  });

  await test('T2', 'A draft with only the engagement ID saves and reloads', async () => {
    await page.evaluate(() => window.SCTCC.intakeApp.go('client'));
    await page.fill('#f-engagementId', 'TEST-2026-010');
    await page.fill('#f-client-organizationName', '');
    const saved = await saveDraft(page, 'only an ID');
    assert.strictEqual(saved.name.replace(/\d{4}-\d{2}-\d{2}/, 'DATE'), 'TEST-2026-010_Client_Intake_DATE.json');
    assert.strictEqual(saved.json.revision, 1);
    assert.strictEqual(saved.json.revisionHistory[0].note, 'only an ID');
    assert.ok(!(await page.evaluate(() => window.SCTCC.intakeApp.isDirty())));
    await page.setInputFiles('#load-input', saved.file);
    await page.waitForTimeout(200);
    assert.strictEqual(await page.evaluate(() => window.SCTCC.intakeApp.getRecord().engagementId), 'TEST-2026-010');
  });

  await test('T3', 'Unknown and Not applicable are stored and shown as follow-up items', async () => {
    await page.evaluate(() => window.SCTCC.intakeApp.go('audience'));
    await page.check('#f-audience-participantCount-unknown');
    await page.check('#f-audience-accessibilityConsiderations-not-applicable');
    assert.ok(await page.isDisabled('#f-audience-participantCount'));
    const rec = await page.evaluate(() => window.SCTCC.intakeApp.getRecord());
    assert.strictEqual(rec.audience.participantCount.kind, 'unknown');
    assert.strictEqual(rec.audience.accessibilityConsiderations.state, 'not-applicable');
    await page.evaluate(() => window.SCTCC.intakeApp.go('review'));
    const report = await page.locator('#report').innerText();
    assert.ok(/Section 2, Approximate number of participants: Unknown/.test(report), 'follow-up summary');
    assert.ok(/Unknown \u2014 follow up/.test(report));
  });

  await test('T4', 'Processes: add to 25, remove, reorder, save, reload keeps order and IDs', async () => {
    await page.evaluate(() => window.SCTCC.intakeApp.go('processes'));
    for (let i = 3; i < 25; i++) { await page.click('button:has-text("Add process")'); }
    assert.ok(await page.isDisabled('button:has-text("Add process")'), 'Add should stop at 25');
    for (let i = 0; i < 25; i++) { await page.fill('#f-processes-' + i + '-name', 'P' + (i + 1)); }
    page.once('dialog', () => {});
    await page.click('button[aria-label="Remove Process 2"]');
    await page.click('dialog[open] button:has-text("Remove")');
    await page.click('button[aria-label="Remove Process 2"]'); /* now P3 */
    await page.click('dialog[open] button:has-text("Remove")');
    await page.click('button[aria-label="Move Process 1 down"]');
    await page.click('button[aria-label="Move Process 23 up"]');
    const before = await page.evaluate(() => window.SCTCC.intakeApp.getRecord().processes.map((p) => [p.id, p.name, p.order]));
    assert.strictEqual(before.length, 23);
    assert.deepStrictEqual(before.slice(0, 2).map((x) => x[1]), ['P4', 'P1']);
    assert.deepStrictEqual(before.slice(-2).map((x) => x[1]), ['P25', 'P24']);
    const saved = await saveDraft(page);
    await page.setInputFiles('#load-input', saved.file);
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => window.SCTCC.intakeApp.getRecord().processes.map((p) => [p.id, p.name, p.order]));
    assert.deepStrictEqual(after, before);
  });

  await test('T5', 'Full record: load, save, reload gives identical JSON (except save metadata)', async () => {
    await loadFixture(page, 'intake-full-valid.json');
    const saved = await saveDraft(page);
    const orig = JSON.parse(fs.readFileSync(path.join(FIX, 'intake-full-valid.json'), 'utf8'));
    const strip = (r) => { const c = JSON.parse(JSON.stringify(r)); delete c.updatedAt; delete c.revision; delete c.revisionHistory; return c; };
    assert.deepStrictEqual(strip(saved.json), strip(orig));
    assert.strictEqual(saved.json.revision, orig.revision + 1);
    assert.strictEqual(saved.json.revisionHistory.length, orig.revisionHistory.length + 1);
    assert.ok(!(await page.isDisabled('#status-intake-complete')), 'complete record should allow Intake Complete');
  });

  await test('T6', 'Invalid files are rejected with a specific message; form is untouched', async () => {
    const before = await page.evaluate(() => JSON.stringify(window.SCTCC.intakeApp.getRecord()));
    const cases = [
      ['invalid-not-json.json', /not valid JSON/],
      ['invalid-wrong-record-type.json', /not a client intake record/],
      ['invalid-newer-major.json', /newer version of the app/],
      ['invalid-bad-enum.json', /priority: .Urgent. is not an allowed value/],
      ['invalid-over-limit.json', /limit is 200/],
      ['invalid-wrong-type.json', /processes: expected a list/]
    ];
    for (const [file, re] of cases) {
      await loadFixture(page, file);
      const t = await dialogText(page);
      assert.ok(/could not be loaded/.test(t) && re.test(t), file + ': ' + t);
      await closeDialog(page);
    }
    const big = path.join(os.tmpdir(), 'too-big.json');
    fs.writeFileSync(big, '{"x":"' + 'a'.repeat(3 * 1024 * 1024) + '"}');
    await page.setInputFiles('#load-input', big);
    await page.waitForTimeout(300);
    assert.ok(/limit is 2048 KB/.test(await dialogText(page)));
    await closeDialog(page);
    const txt = path.join(os.tmpdir(), 'draft.txt');
    fs.writeFileSync(txt, '{}');
    await page.setInputFiles('#load-input', txt);
    await page.waitForTimeout(200);
    assert.ok(/Choose a .json draft file/.test(await dialogText(page)));
    await closeDialog(page);
    assert.strictEqual(await page.evaluate(() => JSON.stringify(window.SCTCC.intakeApp.getRecord())), before);
  });

  await test('T6b', 'Unknown fields are dropped with a notice', async () => {
    await loadFixture(page, 'notice-unknown-fields.json');
    const t = await dialogText(page);
    assert.ok(/not recognized/.test(t) && /unexpectedTopLevel/.test(t), t);
    await closeDialog(page);
  });

  await test('T7', 'HTML and script in loaded text show as plain text and never run', async () => {
    await loadFixture(page, 'intake-hostile-content.json');
    await closeDialog(page);
    for (const s of ['client', 'processes', 'assessment']) {
      await page.evaluate((v) => window.SCTCC.intakeApp.go(v), s);
    }
    await page.evaluate(() => window.SCTCC.intakeApp.go('review'));
    assert.strictEqual(await page.evaluate(() => window.__pwned), undefined);
    assert.strictEqual(await page.locator('#report script, #report img, #report b').count(), 0);
    assert.ok((await page.locator('.r-org').innerText()).indexOf('<script>') !== -1);
  });

  await test('T9/T10', 'Long-text PDF: all text present, 25 processes, header and page numbers', async () => {
    await loadFixture(page, 'intake-long-text.json');
    await closeDialog(page);
    await page.evaluate(() => window.SCTCC.intakeApp.preparePrint());
    const pdf = path.join(OUT, 'TEST-2026-003_long-text.pdf');
    await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
    const text = execFileSync('pdftotext', ['-layout', pdf, '-'], { maxBuffer: 64 * 1024 * 1024 }).toString();
    const pages = +/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [pdf]).toString())[1];
    assert.ok(pages > 20, 'pages ' + pages);
    assert.ok(text.indexOf('Process 25 of 25: SYNTHETIC process 25') !== -1, 'process 25 missing');
    const ends = (text.match(/ END\b/g) || []).length;
    const rec = JSON.parse(fs.readFileSync(path.join(FIX, 'intake-long-text.json'), 'utf8'));
    const expected = (JSON.stringify(rec).match(/ END"/g) || []).length;
    assert.strictEqual(ends, expected, 'every long answer should print through its last word');
    assert.ok(new RegExp('Page 1 of ' + pages).test(text) && new RegExp('Page ' + pages + ' of ' + pages).test(text), 'page numbers');
    assert.ok((text.match(/Client Training Intake \u2014\s+INTERNAL/g) || []).length >= pages, 'INTERNAL header on every page');
    assert.ok((text.match(/Engagement ID: TEST-2026-003/g) || []).length >= pages, 'engagement ID on every page');
  });

  await test('T10b', 'Full-record PDF prints every section, follow-up summary, handoff lines', async () => {
    await loadFixture(page, 'intake-full-valid.json');
    await page.evaluate(() => window.SCTCC.intakeApp.preparePrint());
    const pdf = path.join(OUT, 'TEST-2026-001_full.pdf');
    await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
    const text = execFileSync('pdftotext', [pdf, '-']).toString();
    ['Follow-up summary', '1. Client information', '2. Training audience', '3. AI environment', '4. Business processes and use cases',
      '5. Training objectives', '6. Training logistics', '7. Additional considerations', '8. Training assessment and success measures',
      'Management handoff', 'Revision history', 'Individual assessment results requested', 'Status: Intake Complete', 'Not for distribution',
      'Systems the AI may need to', 'confirm data permissions with IT', 'Systems this process uses']
      .forEach((s) => assert.ok(text.indexOf(s) !== -1, 'missing: ' + s));
    assert.ok(!/Save Draft|\bEdit\b|Clear selection|Report preview|Questions to ask|Add to open questions|Need ideas/.test(text), 'buttons and guidance should not print');
  });

  await test('G1', 'Question panels start open, collapse, and add questions to section 7', async () => {
    await loadFixture(page, 'intake-partial-draft.json');
    await closeDialog(page);
    await page.evaluate(() => window.SCTCC.intakeApp.go('platform'));
    const toggle = page.locator('.guide-toggle');
    assert.strictEqual(await toggle.getAttribute('aria-expanded'), 'true');
    assert.ok(await page.isVisible('.guide-list'));
    const q = 'Which company systems should the AI be able to work with, such as email, files, your CRM, or databases?';
    await page.click('button[aria-label="Add to open questions: ' + q + '"]');
    assert.ok(await page.isDisabled('button[aria-label="Add to open questions: ' + q + '"]'));
    const qs = await page.evaluate(() => window.SCTCC.intakeApp.getRecord().considerations.openQuestions.map((x) => [x.question, x.owner]));
    assert.deepStrictEqual(qs, [[q, 'client']]);
    await toggle.click();
    assert.ok(!(await page.isVisible('.guide-list')));
    await page.evaluate(() => window.SCTCC.intakeApp.go('considerations'));
    assert.strictEqual(await page.inputValue('#f-considerations-openQuestions-0-question'), q);
    await page.evaluate(() => window.SCTCC.intakeApp.go('platform'));
    assert.strictEqual(await page.locator('.guide-toggle').getAttribute('aria-expanded'), 'false', 'collapsed state remembered');
  });

  await test('G2-G5', 'Ideas list, systems checklist with sensitive flag, terms, and examples', async () => {
    await page.evaluate(() => window.SCTCC.intakeApp.go('processes'));
    assert.ok(!(await page.isVisible('#ideas-body')));
    await page.click('text=Need ideas? Common uses by department');
    assert.ok((await page.locator('#ideas-body').innerText()).indexOf('Customer service') !== -1);
    await page.evaluate(() => window.SCTCC.intakeApp.go('platform'));
    await page.check('label:has-text("HR or payroll") >> xpath=preceding-sibling::input');
    assert.ok(/Confirm data permissions with IT/.test(await page.locator('[data-path="platform.systemsAccess"] .option-notes').innerText()));
    await page.check('label:has-text("None (chat only)") >> xpath=preceding-sibling::input');
    assert.deepStrictEqual(await page.evaluate(() => window.SCTCC.intakeApp.getRecord().platform.systemsAccess), ['none-chat-only']);
    await page.click('button[aria-label="Help: Connection details"]');
    assert.ok(/Example: Wants it to read SharePoint/.test(await page.locator('#f-platform-systemsNotes-help').innerText()));
    await page.click('#btn-terms');
    assert.ok(/Hallucination/.test(await dialogText(page)));
    await closeDialog(page);
  });

  await test('G6', 'A version 1.0.0 draft loads with an upgrade notice', async () => {
    await loadFixture(page, 'legacy-v1.0.0-full.json');
    assert.ok(/upgraded from schema 1.0.0 to 1.1.0/.test(await dialogText(page)));
    await closeDialog(page);
    assert.strictEqual(await page.evaluate(() => window.SCTCC.intakeApp.getRecord().schemaVersion), '1.1.0');
  });

  await test('T11', 'Unsaved-changes warning on leaving and before loading another draft', async () => {
    await page.evaluate(() => window.SCTCC.intakeApp.go('client'));
    await page.fill('#f-client-inquiryNotes', 'edited');
    assert.strictEqual(await page.locator('#save-state').innerText(), 'Unsaved changes');
    await page.click('#btn-load');
    assert.ok(/Discard unsaved changes/.test(await dialogText(page)));
    await page.click('dialog[open] button:has-text("Keep working")');
    let sawUnload = false;
    page.on('dialog', async (d) => { if (d.type() === 'beforeunload') { sawUnload = true; } await d.dismiss(); });
    await page.close({ runBeforeUnload: true });
    await new Promise((r) => setTimeout(r, 500));
    assert.ok(sawUnload, 'beforeunload prompt expected');
  });

  page = await openApp();

  await test('T12', 'No network requests, console output, or browser storage during a full session', async () => {
    const reqStart = requests.length;
    const consoleStart = consoleMsgs.length;
    await page.click('text=Start a new intake');
    await page.fill('#f-engagementId', 'TEST-2026-020');
    await loadFixture(page, 'intake-full-valid.json');
    await saveDraft(page);
    await page.evaluate(() => window.SCTCC.intakeApp.preparePrint());
    const newReqs = requests.slice(reqStart).filter((u) => !u.startsWith('blob:'));
    assert.deepStrictEqual(newReqs, []);
    assert.deepStrictEqual(consoleMsgs.slice(consoleStart), []);
    const storage = await page.evaluate(async () => ({
      local: localStorage.length, session: sessionStorage.length, cookie: document.cookie,
      idb: indexedDB.databases ? (await indexedDB.databases()).length : 0
    }));
    assert.deepStrictEqual(storage, { local: 0, session: 0, cookie: '', idb: 0 });
    const initial = requests.filter((u) => !u.startsWith('file://') && !u.startsWith('blob:'));
    assert.deepStrictEqual(initial, [], 'only local files may be requested');
  });

  await test('T13b', 'Works when served over HTTP (as on GitHub Pages)', async () => {
    const server = await serve();
    const p2 = await openApp('http://127.0.0.1:' + server.address().port + '/apps/intake/index.html');
    await p2.click('text=Start a new intake');
    await p2.setInputFiles('#load-input', path.join(FIX, 'intake-full-valid.json'));
    await p2.waitForTimeout(200);
    assert.strictEqual(await p2.evaluate(() => window.SCTCC.intakeApp.getRecord().engagementId), 'TEST-2026-001');
    await p2.close();
    server.close();
  });

  await test('T14', 'Every control has a label; keyboard can reach and use the form', async () => {
    for (const s of ['client', 'audience', 'platform', 'processes', 'objectives', 'logistics', 'considerations', 'assessment', 'review']) {
      await page.evaluate((v) => window.SCTCC.intakeApp.go(v), s);
      const unlabeled = await page.evaluate(() => Array.from(document.querySelectorAll('main input, main textarea, main button'))
        .filter((e) => e.offsetParent !== null)
        .filter((e) => !((e.labels && e.labels.length) || e.getAttribute('aria-label') || (e.tagName === 'BUTTON' && e.textContent.trim())))
        .map((e) => e.id || e.outerHTML.slice(0, 60)));
      assert.deepStrictEqual(unlabeled, [], s);
    }
    await page.evaluate(() => window.SCTCC.intakeApp.go('client'));
    await page.focus('#f-engagementId');
    await page.keyboard.press('Control+A');
    await page.keyboard.type('TEST-KEYS-1');
    await page.keyboard.press('Tab');
    assert.strictEqual(await page.evaluate(() => document.activeElement.id), 'f-client-organizationName');
    await page.evaluate(() => window.SCTCC.intakeApp.go('platform'));
    await page.focus('#f-platform-selected-0');
    await page.keyboard.press('ArrowDown');
    assert.strictEqual(await page.evaluate(() => window.SCTCC.intakeApp.getRecord().platform.selected), 'microsoft-copilot');
    await page.evaluate(() => window.SCTCC.intakeApp.go('assessment'));
    await page.focus('#f-assessment-methods-1');
    await page.keyboard.press('Space');
    await page.focus('#f-assessment-methods-0');
    await page.keyboard.press('Space');
    assert.deepStrictEqual(await page.evaluate(() => window.SCTCC.intakeApp.getRecord().assessment.methods), ['no-formal-assessment'], '"No formal assessment" clears others');
  });

  await test('T16', 'Usable at 320 px wide without sideways scrolling', async () => {
    await page.setViewportSize({ width: 320, height: 800 });
    for (const s of ['client', 'processes', 'assessment', 'review']) {
      await page.evaluate((v) => window.SCTCC.intakeApp.go(v), s);
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(w <= 320, s + ' scrollWidth ' + w);
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => window.SCTCC.intakeApp.go('processes'));
    await page.screenshot({ path: path.join(OUT, 'screen-processes.png'), fullPage: false });
    await page.evaluate(() => window.SCTCC.intakeApp.go('review'));
    await page.screenshot({ path: path.join(OUT, 'screen-review.png'), fullPage: false });
  });

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'browser-results.json'), JSON.stringify(results, null, 2));
  console.log('\n' + passed + ' passed, ' + failed + ' failed (Chrome: ' + CHROME + ')');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
