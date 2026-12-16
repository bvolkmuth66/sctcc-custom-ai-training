/*
 * Client Training Intake application.
 *
 * The record lives in memory only. Save Draft downloads it as JSON; Load Draft
 * reads a JSON file the user picks; Print uses the browser's print dialog.
 * Nothing is stored in the browser and nothing is sent over the network.
 */
(function () {
  'use strict';

  var S = window.SCTCC;
  var F = S.intakeFields;
  var V = S.validate;
  var IO = S.fileIO;
  var M = S.migrate;
  var el = S.dom.el;
  var clear = S.dom.clear;
  var G = S.intakeGuidance || { QUESTIONS: {}, IDEAS: [], TERMS: [], EXAMPLES: {} };

  var state = {
    record: F.blankRecord(),
    dirty: false,
    everSaved: false,
    view: 'start',          /* 'start' | section id | 'review' */
    touched: {},            /* path -> true once the user has left the field */
    checked: {},            /* section id -> true once checked by Next or Review */
    conditionals: [],       /* { node, def, item } for fields with showIf */
    wrappers: {},           /* path -> field wrapper in the current view */
    guideClosed: {}         /* section id -> true when its question panel is collapsed */
  };

  var main, nav, live, saveState;

  /* ---------- small utilities ---------- */

  function today() { return F.localDate(new Date()); }

  function domId(path) { return 'f-' + String(path).replace(/[^A-Za-z0-9]/g, '-'); }

  function announce(msg) {
    live.textContent = '';
    setTimeout(function () { live.textContent = msg; }, 60);
  }

  function sectionById(id) {
    for (var i = 0; i < F.SECTIONS.length; i++) { if (F.SECTIONS[i].id === id) { return F.SECTIONS[i]; } }
    return null;
  }

  function sectionIndex(id) {
    for (var i = 0; i < F.SECTIONS.length; i++) { if (F.SECTIONS[i].id === id) { return i; } }
    return -1;
  }

  function baseFileName() {
    var id = IO.safeFilePart(state.record.engagementId, 'NO-ID');
    return id + '_Client_Intake_' + today();
  }

  function statusLabel(v) {
    var o = F.STATUS_OPTIONS.filter(function (x) { return x.value === v; })[0];
    return o ? o.label : v;
  }

  /* ---------- dirty tracking ---------- */

  function markDirty() {
    state.dirty = true;
    renderSaveState();
    var complete = allRequiredMet() && allProblems().length === 0;
    if (state.record.status === 'intake-complete' && !complete) {
      state.record.status = 'draft';
      announce('Status changed to Draft because the intake is no longer complete.');
    }
  }

  function renderSaveState() {
    if (!saveState) { return; }
    saveState.classList.toggle('is-dirty', state.dirty);
    if (state.dirty) {
      saveState.textContent = 'Unsaved changes';
    } else if (state.everSaved) {
      saveState.textContent = 'Saved to your computer (revision ' + state.record.revision + ')';
    } else {
      saveState.textContent = 'Not saved yet';
    }
  }

  window.addEventListener('beforeunload', function (e) {
    if (state.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  /* ---------- problems (required + format) ---------- */

  function requiredChecksFor(sectionId) {
    return F.requiredChecks().filter(function (c) { return !sectionId || c.section === sectionId; });
  }

  function allRequiredMet() {
    return F.requiredChecks().every(function (c) { return c.test(state.record); });
  }

  function formatProblemsForFields(fields, basePath, item, out) {
    fields.forEach(function (def) {
      if (def.type === 'note') { return; }
      var path = basePath ? basePath + '.' + def.key : def.key;
      if (!F.isShown(def, state.record, item)) { return; }
      var value = F.getPath(state.record, path);
      if (def.type === 'repeat') {
        (value || []).forEach(function (it, i) {
          formatProblemsForFields(def.fields, path + '.' + i, it, out);
        });
        return;
      }
      var msg = V.formatError(def, value, { today: today() });
      if (msg) { out.push({ path: path, label: labelForPath(path, def), message: msg }); }
    });
  }

  function labelForPath(path, def) {
    var m = /^(.*)\.(\d+)\.[^.]+$/.exec(path);
    if (m) {
      var parent = F.fieldByKey(m[1]);
      if (parent) { return parent.itemLabel + ' ' + (+m[2] + 1) + ': ' + def.label; }
    }
    return def.label;
  }

  /* Problems for one section (or all when sectionId is null). */
  function sectionProblems(sectionId) {
    var out = [];
    requiredChecksFor(sectionId).forEach(function (c) {
      if (!c.test(state.record)) {
        out.push({ path: c.focus, label: c.label, message: requiredMessage(c), required: true, section: c.section });
      }
    });
    var sections = !sectionId ? F.SECTIONS : (sectionById(sectionId) ? [sectionById(sectionId)] : []);
    sections.forEach(function (s) {
      var fmt = [];
      formatProblemsForFields(s.fields, '', null, fmt);
      fmt.forEach(function (p) { p.section = s.id; out.push(p); });
    });
    if (!sectionId || sectionId === 'review') {
      var hf = [];
      formatProblemsForFields(F.HANDOFF_FIELDS, '', null, hf);
      hf.forEach(function (p) { p.section = 'review'; out.push(p); });
    }
    return out;
  }

  function allProblems() { return sectionProblems(null); }

  function requiredMessage(c) {
    if (c.id === 'contact-method') { return 'Enter an email address or phone number for the primary contact.'; }
    if (c.id === 'process-named') { return 'Name at least one business process.'; }
    if (c.id === 'assessment.successIndicators') { return 'Choose at least one indicator of success.'; }
    return c.label + ' is required to mark the intake complete.';
  }

  function sectionHasContent(section) {
    return section.fields.some(function (def) {
      if (def.type === 'note') { return false; }
      var v = F.getPath(state.record, def.key);
      if (def.type === 'repeat') { return (v || []).some(function (it) { return F.itemHasContent(def, it); }); }
      if (def.defaultToday) { return false; }
      return F.isFilled(def, v);
    });
  }

  function sectionStatus(section) {
    if (!sectionHasContent(section)) {
      return state.checked[section.id] && sectionProblems(section.id).length ? 'issues' : 'not-started';
    }
    var problems = sectionProblems(section.id);
    if (problems.length) { return state.checked[section.id] ? 'issues' : 'in-progress'; }
    return 'complete';
  }

  var STATUS_TEXT = { 'not-started': 'Not started', 'in-progress': 'In progress', complete: 'Complete', issues: 'Has issues' };

  /* ---------- error display ---------- */

  function refreshErrors() {
    var sectionId = state.view;
    if (sectionId === 'start') { renderNav(); return; }
    var problems = sectionProblems(sectionId === 'review' ? 'review' : sectionId);
    var byPath = {};
    problems.forEach(function (p) { if (!byPath[p.path]) { byPath[p.path] = p; } });
    Object.keys(state.wrappers).forEach(function (path) {
      var w = state.wrappers[path];
      var p = byPath[path];
      var show = p && (state.touched[path] || state.checked[sectionId]);
      var errNode = w.querySelector(':scope > .field-error');
      if (!errNode) { return; }
      errNode.textContent = show ? p.message : '';
      errNode.hidden = !show;
      w.classList.toggle('has-error', !!show);
      (w._controls || []).forEach(function (c) {
        if (show) { c.setAttribute('aria-invalid', 'true'); } else { c.removeAttribute('aria-invalid'); }
      });
    });
    renderNav();
  }

  function touch(path) {
    state.touched[path] = true;
    refreshErrors();
  }

  function updateConditionals() {
    state.conditionals.forEach(function (c) {
      c.node.hidden = !F.isShown(c.def, state.record, c.item);
    });
  }

  function changed(path) {
    markDirty();
    updateConditionals();
    refreshErrors();
  }

  /* ---------- field rendering ---------- */

  function requiredMarker(def) {
    if (!def.required && !def.requiredWhenShown && !def.requiredGroup) { return null; }
    var text = def.requiredGroup ? 'Required: email or phone' : 'Required';
    return el('span', { className: 'req' }, [el('span', { attrs: { 'aria-hidden': 'true' }, text: '* ' }), text]);
  }

  function exampleFor(path) {
    var key = String(path || '').replace(/\.\d+\./g, '.');
    return Object.prototype.hasOwnProperty.call(G.EXAMPLES, key) ? G.EXAMPLES[key] : '';
  }

  function helpParts(def, id, path) {
    var example = exampleFor(path);
    if (!def.help && !example) { return { button: null, panel: null }; }
    var panel = el('div', { className: 'help', id: id + '-help', hidden: true }, [
      def.help ? el('p', { text: def.help }) : null,
      example ? el('p', { className: 'example' }, [el('strong', { text: 'Example: ' }), example]) : null
    ]);
    var button = el('button', {
      type: 'button', className: 'help-toggle',
      attrs: { 'aria-expanded': 'false', 'aria-controls': id + '-help', 'aria-label': (def.help ? 'Help' : 'Example') + ': ' + (def.label || '') }
    }, [el('span', { attrs: { 'aria-hidden': 'true' }, text: 'i' })]);
    button.addEventListener('click', function () {
      var open = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', open ? 'false' : 'true');
      panel.hidden = open;
    });
    return { button: button, panel: panel };
  }

  function counterFor(input, max, id) {
    var counter = el('p', { className: 'counter', id: id + '-count', hidden: true });
    function update() {
      var n = input.value.length;
      counter.hidden = n < max * 0.8;
      counter.textContent = n + ' of ' + max + ' characters';
      counter.classList.toggle('at-limit', n >= max);
    }
    input.addEventListener('input', update);
    update();
    return counter;
  }

  function describedBy(id, extra) {
    var ids = [id + '-error'];
    if (extra) { ids = ids.concat(extra); }
    return ids.join(' ');
  }

  function textControl(def, path, id, type) {
    var max = F.maxFor(def);
    var value = F.getPath(state.record, path);
    var input;
    if (type === 'longtext') {
      input = el('textarea', { id: id, rows: 4, maxLength: max });
    } else {
      var htmlType = { email: 'email', tel: 'tel', date: 'date' }[type] || 'text';
      input = el('input', { id: id, type: htmlType, maxLength: type === 'date' ? undefined : max, autocomplete: 'off' });
      if (type === 'date') { input.max = def.notFuture ? today() : '9999-12-31'; }
    }
    if (def.placeholder) { input.placeholder = def.placeholder; }
    input.value = value === null || value === undefined ? '' : value;
    return input;
  }

  function renderField(def, path, item) {
    var id = domId(path);
    var wrapper = el('div', { className: 'field field-' + def.type, attrs: { 'data-path': path } });
    if (typeof def.showIf === 'function') {
      state.conditionals.push({ node: wrapper, def: def, item: item });
      wrapper.hidden = !F.isShown(def, state.record, item);
    }

    if (def.type === 'note') {
      wrapper.appendChild(el('p', { className: 'note', text: def.text }));
      return wrapper;
    }
    if (def.type === 'repeat') { return renderRepeat(def, path, wrapper); }

    var help = helpParts(def, id, path);
    var error = el('p', { className: 'field-error', id: id + '-error', hidden: true });
    var helpIds = help.panel ? [id + '-help'] : [];
    state.wrappers[path] = wrapper;
    wrapper._controls = [];

    if (['text', 'longtext', 'email', 'tel', 'date', 'engagementId'].indexOf(def.type) !== -1) {
      var input = textControl(def, path, id, def.type);
      var extra = helpIds.slice();
      var counter = null;
      if (def.type !== 'date') { counter = counterFor(input, F.maxFor(def), id); extra.push(id + '-count'); }
      var warning = null;
      if (def.type === 'engagementId') {
        warning = el('p', { className: 'warning-text', id: id + '-warn' });
        extra.push(id + '-warn');
      }
      input.setAttribute('aria-describedby', describedBy(id, extra));
      if (def.required) { input.setAttribute('aria-required', 'true'); }
      var updateWarning = function () {
        if (!warning) { return; }
        var w = V.engagementIdWarning(input.value);
        warning.textContent = w;
        warning.hidden = !w;
      };
      input.addEventListener('input', function () {
        var v = def.type === 'date' ? (input.value || null) : input.value;
        F.setPath(state.record, path, v);
        updateWarning();
        changed(path);
      });
      input.addEventListener('blur', function () { touch(path); });
      updateWarning();
      wrapper._controls.push(input);
      wrapper.appendChild(el('div', { className: 'label-row' }, [
        el('label', { htmlFor: id, text: def.label }), requiredMarker(def), help.button
      ]));
      S.dom.append(wrapper, [help.panel, input, counter, warning, error]);
      return wrapper;
    }

    if (def.type === 'choice' || def.type === 'multi' || def.type === 'processRefs') {
      return renderOptions(def, path, id, wrapper, help, error, helpIds);
    }
    if (def.type === 'stateful') { return renderStateful(def, path, id, wrapper, help, error, helpIds); }
    if (def.type === 'count') { return renderCount(def, path, id, wrapper, help, error, helpIds); }
    if (def.type === 'flagnote') { return renderFlagNote(def, path, id, wrapper, help, error, helpIds); }
    throw new Error('Unknown field type ' + def.type);
  }

  function renderOptions(def, path, id, wrapper, help, error, helpIds) {
    var isMulti = def.type !== 'choice';
    var fieldset = el('fieldset', { attrs: { 'aria-describedby': describedBy(id, helpIds) } });
    fieldset.appendChild(el('legend', {}, [el('span', { className: 'legend-text', text: def.label }), requiredMarker(def), help.button]));
    S.dom.append(fieldset, help.panel);
    var options = def.options;
    if (def.type === 'processRefs') {
      options = state.record.processes.filter(function (p) { return p.name && p.name.trim(); })
        .map(function (p) { return { value: p.id, label: p.name }; });
      if (!options.length) {
        fieldset.appendChild(el('p', { className: 'hint', text: 'Name processes in section 4 first; they will appear here.' }));
      }
    }
    var notes = el('div', { className: 'option-notes', attrs: { 'aria-live': 'polite' } });
    var inputs = [];
    var list = el('div', { className: 'options' });
    function currentValues() { return F.getPath(state.record, path) || (isMulti ? [] : ''); }
    function renderNotes() {
      clear(notes);
      if (!def.optionNotes) { return; }
      var vals = currentValues();
      var shown = {};
      Object.keys(def.optionNotes).forEach(function (k) {
        var text = def.optionNotes[k];
        if (vals.indexOf(k) !== -1 && !shown[text]) {
          shown[text] = true;
          notes.appendChild(el('p', { className: 'flag-note', text: text }));
        }
      });
    }
    options.forEach(function (o, i) {
      var oid = id + '-' + i;
      var input = el('input', { id: oid, type: isMulti ? 'checkbox' : 'radio', name: id, value: o.value });
      var vals = currentValues();
      input.checked = isMulti ? vals.indexOf(o.value) !== -1 : vals === o.value;
      var hintId = o.hint ? oid + '-hint' : null;
      if (hintId) { input.setAttribute('aria-describedby', hintId); }
      input.addEventListener('change', function () {
        if (isMulti) {
          var cur = currentValues().slice();
          var exclusive = def.exclusive || [];
          if (input.checked) {
            if (exclusive.indexOf(o.value) !== -1) { cur = []; }
            else { cur = cur.filter(function (v) { return exclusive.indexOf(v) === -1; }); }
            cur.push(o.value);
          } else {
            cur = cur.filter(function (v) { return v !== o.value; });
          }
          /* keep option order stable */
          cur = options.map(function (x) { return x.value; }).filter(function (v) { return cur.indexOf(v) !== -1; });
          F.setPath(state.record, path, cur);
          inputs.forEach(function (inp) { inp.checked = cur.indexOf(inp.value) !== -1; });
        } else if (input.checked) {
          F.setPath(state.record, path, o.value);
        }
        renderNotes();
        changed(path);
      });
      input.addEventListener('blur', function () { touch(path); });
      inputs.push(input);
      list.appendChild(el('div', { className: 'option' }, [
        input,
        el('label', { htmlFor: oid }, [o.label, o.hint ? el('span', { className: 'option-hint', id: hintId, text: o.hint }) : null])
      ]));
    });
    fieldset.appendChild(list);
    if (!isMulti) {
      var clearBtn = el('button', { type: 'button', className: 'link-button', text: 'Clear selection' });
      clearBtn.addEventListener('click', function () {
        F.setPath(state.record, path, '');
        inputs.forEach(function (inp) { inp.checked = false; });
        changed(path);
      });
      fieldset.appendChild(clearBtn);
    }
    fieldset.appendChild(notes);
    renderNotes();
    fieldset.appendChild(error);
    wrapper._controls = inputs;
    wrapper.appendChild(fieldset);
    return wrapper;
  }

  function stateBoxes(states, labelText, id, getState, setState, afterChange) {
    var group = el('div', { className: 'state-boxes', attrs: { role: 'group', 'aria-label': labelText + ': answer status' } });
    var boxes = [];
    states.forEach(function (st) {
      var bid = id + '-' + st;
      var box = el('input', { id: bid, type: 'checkbox', value: st });
      box.checked = getState() === st;
      box.addEventListener('change', function () {
        setState(box.checked ? st : null);
        boxes.forEach(function (b) { b.checked = getState() === b.value; });
        afterChange();
      });
      boxes.push(box);
      group.appendChild(el('span', { className: 'option inline' }, [box, el('label', { htmlFor: bid, text: F.STATE_LABELS[st] })]));
    });
    return { group: group, boxes: boxes };
  }

  function renderStateful(def, path, id, wrapper, help, error, helpIds) {
    var v = F.getPath(state.record, path);
    var input = textControl({ placeholder: def.placeholder, max: F.maxFor(def) }, path + '.value', id, def.base);
    input.maxLength = F.maxFor(def);
    input.value = v.value || '';
    var counter = counterFor(input, F.maxFor(def), id);
    input.setAttribute('aria-describedby', describedBy(id, helpIds.concat([id + '-count'])));
    function syncDisabled() {
      var st = F.getPath(state.record, path).state;
      input.disabled = st === 'unknown' || st === 'not-applicable' || st === 'undecided';
    }
    input.addEventListener('input', function () {
      var cur = F.getPath(state.record, path);
      cur.value = input.value;
      cur.state = input.value.trim() ? 'answered' : '';
      changed(path);
    });
    input.addEventListener('blur', function () { touch(path); });
    var boxes = stateBoxes(def.states, def.label, id, function () { return F.getPath(state.record, path).state; }, function (st) {
      var cur = F.getPath(state.record, path);
      cur.state = st || (cur.value.trim() ? 'answered' : '');
    }, function () { syncDisabled(); changed(path); });
    syncDisabled();
    wrapper._controls = [input];
    wrapper.appendChild(el('div', { className: 'label-row' }, [el('label', { htmlFor: id, text: def.label }), requiredMarker(def), help.button]));
    S.dom.append(wrapper, [help.panel, input, boxes.group, counter, error]);
    return wrapper;
  }

  function renderCount(def, path, id, wrapper, help, error, helpIds) {
    var v = F.getPath(state.record, path);
    var input = el('input', { id: id, type: 'text', maxLength: F.LIMITS.countRaw, autocomplete: 'off', inputMode: 'numeric', placeholder: 'e.g. 12 or 10-15' });
    input.value = v.raw || '';
    input.setAttribute('aria-describedby', describedBy(id, helpIds));
    if (def.required) { input.setAttribute('aria-required', 'true'); }
    function apply() {
      var cur = F.getPath(state.record, path);
      F.setPath(state.record, path, V.parseCount(input.value, cur.kind === 'unknown'));
      input.disabled = F.getPath(state.record, path).kind === 'unknown';
    }
    input.addEventListener('input', function () {
      F.setPath(state.record, path, V.parseCount(input.value, false));
      changed(path);
    });
    input.addEventListener('blur', function () { touch(path); });
    var boxes = stateBoxes(['unknown'], def.label, id, function () { return F.getPath(state.record, path).kind === 'unknown' ? 'unknown' : null; }, function (st) {
      F.setPath(state.record, path, V.parseCount(input.value, st === 'unknown'));
    }, function () { apply(); changed(path); });
    input.disabled = v.kind === 'unknown';
    wrapper._controls = [input];
    wrapper.appendChild(el('div', { className: 'label-row' }, [el('label', { htmlFor: id, text: def.label }), requiredMarker(def), help.button]));
    S.dom.append(wrapper, [help.panel, input, boxes.group, error]);
    return wrapper;
  }

  function renderFlagNote(def, path, id, wrapper, help, error, helpIds) {
    var v = F.getPath(state.record, path);
    var box = el('input', { id: id + '-flag', type: 'checkbox' });
    box.checked = !!v.flag;
    var note = el('textarea', { id: id, rows: 2, maxLength: F.LIMITS.longtext });
    note.value = v.note || '';
    note.setAttribute('aria-describedby', describedBy(id, helpIds));
    box.addEventListener('change', function () { F.getPath(state.record, path).flag = box.checked; changed(path); });
    note.addEventListener('input', function () { F.getPath(state.record, path).note = note.value; changed(path); });
    var fieldset = el('fieldset', {}, [
      el('legend', {}, [el('span', { className: 'legend-text', text: def.label }), help.button]),
      help.panel,
      el('div', { className: 'option' }, [box, el('label', { htmlFor: id + '-flag', text: def.flagLabel })]),
      el('label', { htmlFor: id, className: 'sub-label', text: def.noteLabel }),
      note,
      error
    ]);
    wrapper._controls = [box, note];
    wrapper.appendChild(fieldset);
    return wrapper;
  }

  function renderRepeat(def, path, wrapper) {
    var id = domId(path);
    var items = F.getPath(state.record, path);
    var help = helpParts(def, id, path);
    var fieldset = el('fieldset', { className: 'repeat' });
    fieldset.appendChild(el('legend', {}, [el('span', { className: 'legend-text', text: def.label }), help.button]));
    S.dom.append(fieldset, help.panel);
    if (!items.length) {
      fieldset.appendChild(el('p', { className: 'hint', text: 'No entries yet.' }));
    }
    items.forEach(function (item, i) {
      var ip = path + '.' + i;
      var title = def.itemLabel + ' ' + (i + 1);
      var card = el('fieldset', { className: 'repeat-item', id: domId(ip) + '-card' });
      card.appendChild(el('legend', { text: title }));
      var tools = el('div', { className: 'item-tools' });
      var up = el('button', { type: 'button', className: 'small', text: 'Move up', disabled: i === 0, attrs: { 'aria-label': 'Move ' + title + ' up' } });
      var down = el('button', { type: 'button', className: 'small', text: 'Move down', disabled: i === items.length - 1, attrs: { 'aria-label': 'Move ' + title + ' down' } });
      var remove = el('button', { type: 'button', className: 'small danger', text: 'Remove', disabled: items.length <= (def.min || 0), attrs: { 'aria-label': 'Remove ' + title } });
      up.addEventListener('click', function () { moveItem(def, path, i, -1); });
      down.addEventListener('click', function () { moveItem(def, path, i, 1); });
      remove.addEventListener('click', function () { removeItem(def, path, i); });
      S.dom.append(tools, [up, down, remove]);
      card.appendChild(tools);
      def.fields.forEach(function (sub) { card.appendChild(renderField(sub, ip + '.' + sub.key, item)); });
      fieldset.appendChild(card);
    });
    var add = el('button', { type: 'button', className: 'secondary', text: def.addLabel, disabled: items.length >= def.max });
    add.addEventListener('click', function () {
      var list = F.getPath(state.record, path);
      if (list.length >= def.max) { return; }
      list.push(F.blankItem(def, list.length + 1));
      markDirty();
      rerender(function () {
        var first = document.getElementById(domId(path + '.' + (list.length - 1) + '.' + def.fields[0].key));
        if (first) { first.focus(); }
      });
      announce(def.itemLabel + ' ' + list.length + ' added.');
    });
    fieldset.appendChild(el('div', { className: 'repeat-actions' }, [
      add, el('span', { className: 'hint', text: items.length + ' of up to ' + def.max })
    ]));
    wrapper.appendChild(fieldset);
    return wrapper;
  }

  function renumber(list) { list.forEach(function (it, i) { it.order = i + 1; }); }

  function moveItem(def, path, i, delta) {
    var list = F.getPath(state.record, path);
    var j = i + delta;
    if (j < 0 || j >= list.length) { return; }
    var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    renumber(list);
    markDirty();
    rerender(function () {
      var btn = document.querySelector('#' + domId(path + '.' + j) + '-card .item-tools button:' + (delta < 0 ? 'first-child' : 'nth-child(2)'));
      if (btn && btn.disabled) { btn = document.querySelector('#' + domId(path + '.' + j) + '-card .item-tools button:not([disabled])'); }
      if (btn) { btn.focus(); }
    });
    announce(def.itemLabel + ' moved to position ' + (j + 1) + '.');
  }

  function removeItem(def, path, i) {
    var list = F.getPath(state.record, path);
    var item = list[i];
    var doRemove = function () {
      list.splice(i, 1);
      renumber(list);
      if (path === 'processes') {
        state.record.objectives.priorityProcessIds = state.record.objectives.priorityProcessIds.filter(function (pid) { return pid !== item.id; });
      }
      markDirty();
      rerender(function () {
        var target = document.querySelector('[data-path="' + path + '"] .repeat-actions button');
        if (target) { target.focus(); }
      });
      announce(def.itemLabel + ' ' + (i + 1) + ' removed.');
    };
    if (!F.itemHasContent(def, item)) { doRemove(); return; }
    showDialog({
      title: 'Remove ' + def.itemLabel.toLowerCase() + ' ' + (i + 1) + '?',
      body: [el('p', { text: 'Everything typed in this entry will be removed. This cannot be undone unless you reload a saved draft.' })],
      buttons: [{ label: 'Remove', value: 'ok', danger: true }, { label: 'Cancel', value: 'cancel' }]
    }).then(function (v) { if (v === 'ok') { doRemove(); } });
  }

  /* ---------- views ---------- */

  function resetViewState() {
    state.conditionals = [];
    state.wrappers = {};
  }

  function rerender(after) {
    var y = window.scrollY;
    renderView(false);
    window.scrollTo(0, y);
    if (after) { after(); }
  }

  function go(view) {
    state.view = view;
    renderView(true);
    window.scrollTo(0, 0);
  }

  function renderView(focusHeading) {
    resetViewState();
    clear(main);
    if (state.view === 'start') { renderStart(); }
    else if (state.view === 'review') { renderReview(); }
    else { renderSection(sectionById(state.view)); }
    renderNav();
    refreshErrors();
    if (focusHeading) {
      var h = main.querySelector('h2');
      if (h) { h.focus(); }
    }
  }

  function renderNav() {
    clear(nav);
    var showNav = state.view !== 'start';
    nav.hidden = !showNav;
    if (!showNav) { return; }
    var list = el('ol', { className: 'steps' });
    F.SECTIONS.forEach(function (s) {
      var st = sectionStatus(s);
      var current = state.view === s.id;
      var btn = el('button', { type: 'button', className: 'step status-' + st, attrs: { 'aria-current': current ? 'step' : null } }, [
        el('span', { className: 'step-num', text: String(s.number) }),
        el('span', { className: 'step-title', text: s.title }),
        el('span', { className: 'step-status', text: STATUS_TEXT[st] })
      ]);
      btn.addEventListener('click', function () { go(s.id); });
      list.appendChild(el('li', {}, [btn]));
    });
    var reviewBtn = el('button', { type: 'button', className: 'step step-review', attrs: { 'aria-current': state.view === 'review' ? 'step' : null } }, [
      el('span', { className: 'step-num', text: '✓' }),
      el('span', { className: 'step-title', text: 'Review and finish' })
    ]);
    reviewBtn.addEventListener('click', function () { go('review'); });
    list.appendChild(el('li', {}, [reviewBtn]));
    nav.appendChild(el('h2', { className: 'visually-hidden', text: 'Sections' }));
    nav.appendChild(list);
  }

  function renderStart() {
    var newBtn = el('button', { type: 'button', className: 'primary', text: 'Start a new intake' });
    newBtn.addEventListener('click', function () { go('client'); });
    var loadBtn = el('button', { type: 'button', className: 'secondary', text: 'Load a saved draft (.json)' });
    loadBtn.addEventListener('click', startLoad);
    main.appendChild(el('section', { className: 'panel start' }, [
      el('h2', { tabIndex: -1, text: 'Client Training Intake' }),
      el('p', { text: 'Use this form while interviewing a client about customized workplace AI training. It records what the client needs; it does not design the course or set course hours.' }),
      el('div', { className: 'notice' }, [
        el('h3', { text: 'Your data stays on this computer' }),
        el('ul', {}, [
          el('li', { text: 'Nothing you type is sent anywhere. There is no server and no automatic saving.' }),
          el('li', { text: 'Use Save Draft often. It downloads a .json file, which is the editable record. Load it later to keep working.' }),
          el('li', { text: 'Print / Save as PDF creates an internal report for management and the assigned instructor.' }),
          el('li', { text: 'Store intake files in an SCTCC-approved location. Never put real client files in GitHub.' }),
          el('li', { text: 'Do not enter passwords, credentials, confidential client data, or personal details about individual employees.' })
        ])
      ]),
      el('div', { className: 'actions' }, [newBtn, loadBtn])
    ]));
  }

  function renderSection(section) {
    var wrap = el('section', { className: 'panel section', attrs: { 'aria-labelledby': 'section-title' } });
    wrap.appendChild(el('p', { className: 'eyebrow', text: 'Section ' + section.number + ' of ' + F.SECTIONS.length }));
    wrap.appendChild(el('h2', { id: 'section-title', tabIndex: -1, text: section.title }));
    wrap.appendChild(el('p', { className: 'intro', text: section.intro }));
    if (section.keyQuestion) {
      wrap.appendChild(el('div', { className: 'key-question' }, [
        el('p', { className: 'kq-label', text: 'Ask the client:' }),
        el('p', { className: 'kq-text', text: '“' + section.keyQuestion + '”' })
      ]));
    }
    var guide = renderGuide(section);
    if (guide) { wrap.appendChild(guide); }
    if (section.id === 'processes' && G.IDEAS.length) { wrap.appendChild(renderIdeas()); }
    if (section.warning) {
      wrap.appendChild(el('p', { className: 'banner-warning', attrs: { role: 'note' }, text: section.warning }));
    }
    var summary = el('div', { className: 'error-summary', id: 'error-summary', tabIndex: -1, hidden: true });
    wrap.appendChild(summary);
    section.fields.forEach(function (def) { wrap.appendChild(renderField(def, def.key, null)); });

    var idx = sectionIndex(section.id);
    var back = el('button', { type: 'button', className: 'secondary', text: idx === 0 ? 'Back to start' : 'Back' });
    back.addEventListener('click', function () { go(idx === 0 ? 'start' : F.SECTIONS[idx - 1].id); });
    var nextLabel = idx === F.SECTIONS.length - 1 ? 'Next: Review' : 'Next';
    var next = el('button', { type: 'button', className: 'primary', text: nextLabel });
    var nextView = idx === F.SECTIONS.length - 1 ? 'review' : F.SECTIONS[idx + 1].id;
    next.addEventListener('click', function () {
      state.checked[section.id] = true;
      var problems = sectionProblems(section.id);
      refreshErrors();
      if (!problems.length) { go(nextView); return; }
      showErrorSummary(summary, problems, nextView);
    });
    wrap.appendChild(el('div', { className: 'actions section-actions' }, [back, next]));
    main.appendChild(wrap);
  }

  /* ---------- interview guidance ---------- */

  function hasOpenQuestion(text) {
    return state.record.considerations.openQuestions.some(function (q) { return q.question.trim() === text; });
  }

  function addOpenQuestion(text, button) {
    var list = state.record.considerations.openQuestions;
    var def = F.fieldByKey('considerations.openQuestions');
    if (hasOpenQuestion(text)) { announce('That question is already in the open questions.'); return; }
    if (list.length >= def.max) { announce('The open questions list is full (' + def.max + ').'); return; }
    var item = F.blankItem(def, list.length + 1);
    item.question = text.slice(0, F.LIMITS.text);
    item.owner = 'client';
    list.push(item);
    markDirty();
    renderNav();
    button.disabled = true;
    button.textContent = 'Added to open questions';
    announce('Added to open questions in section 7.');
  }

  function renderGuide(section) {
    var questions = G.QUESTIONS[section.id] || [];
    if (!questions.length) { return null; }
    var bodyId = 'guide-' + section.id;
    var open = !state.guideClosed[section.id];
    var toggle = el('button', { type: 'button', className: 'guide-toggle', attrs: { 'aria-expanded': open ? 'true' : 'false', 'aria-controls': bodyId } },
      [open ? 'Hide questions' : 'Show questions']);
    var list = el('ol', { className: 'guide-list' });
    questions.forEach(function (q) {
      var add = el('button', { type: 'button', className: 'small', text: hasOpenQuestion(q) ? 'Added to open questions' : 'Add to open questions',
        disabled: hasOpenQuestion(q), attrs: { 'aria-label': 'Add to open questions: ' + q } });
      add.addEventListener('click', function () { addOpenQuestion(q, add); });
      list.appendChild(el('li', {}, [el('span', { className: 'guide-q', text: q }), add]));
    });
    var body = el('div', { id: bodyId, hidden: !open }, [
      el('p', { className: 'hint', text: 'Suggested questions. Use your own words. If the client cannot answer yet, add the question to the open questions list.' }),
      list
    ]);
    toggle.addEventListener('click', function () {
      var nowOpen = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      toggle.textContent = nowOpen ? 'Hide questions' : 'Show questions';
      body.hidden = !nowOpen;
      state.guideClosed[section.id] = !nowOpen;
    });
    return el('section', { className: 'guide no-print', attrs: { 'aria-label': 'Questions to ask' } }, [
      el('div', { className: 'guide-head' }, [el('h3', { text: 'Questions to ask' }), toggle]),
      body
    ]);
  }

  function renderIdeas() {
    var bodyId = 'ideas-body';
    var toggle = el('button', { type: 'button', className: 'guide-toggle', attrs: { 'aria-expanded': 'false', 'aria-controls': bodyId } }, ['Need ideas? Common uses by department']);
    var table = el('table', { className: 'r-table' }, [
      el('thead', {}, [el('tr', {}, [el('th', { attrs: { scope: 'col' }, text: 'Area' }), el('th', { attrs: { scope: 'col' }, text: 'Common AI uses' })])]),
      el('tbody', {}, G.IDEAS.map(function (i) { return el('tr', {}, [el('td', { text: i.area }), el('td', { text: i.uses })]); }))
    ]);
    var body = el('div', { id: bodyId, hidden: true }, [
      el('p', { className: 'hint', text: 'Use these to help the client think of their own tasks. Nothing here is filled in automatically.' }),
      el('div', { className: 'table-wrap' }, [table])
    ]);
    toggle.addEventListener('click', function () {
      var nowOpen = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      body.hidden = !nowOpen;
    });
    return el('div', { className: 'ideas no-print' }, [toggle, body]);
  }

  function showTerms() {
    var dl = el('dl', { className: 'terms' });
    G.TERMS.forEach(function (t) {
      dl.appendChild(el('dt', { text: t.term }));
      dl.appendChild(el('dd', { text: t.def }));
    });
    showDialog({ title: 'Plain-language terms', body: [dl], buttons: [{ label: 'Close', value: 'ok' }] });
  }

  function focusField(path) {
    var w = document.querySelector('[data-path="' + path + '"]');
    if (!w) { return; }
    var target = w.querySelector('input:not([disabled]), textarea:not([disabled]), select');
    if (target) { target.focus(); }
  }

  function showErrorSummary(summary, problems, nextView) {
    clear(summary);
    summary.appendChild(el('h3', { text: problems.length === 1 ? 'There is 1 item to check in this section' : 'There are ' + problems.length + ' items to check in this section' }));
    summary.appendChild(el('p', { text: 'You can fix these now or continue and come back later. A draft can always be saved.' }));
    var list = el('ul');
    problems.forEach(function (p) {
      var link = el('button', { type: 'button', className: 'link-button', text: p.label + ': ' + p.message });
      link.addEventListener('click', function () { focusField(p.path); });
      list.appendChild(el('li', {}, [link]));
    });
    summary.appendChild(list);
    var cont = el('button', { type: 'button', className: 'secondary', text: 'Continue anyway' });
    cont.addEventListener('click', function () { go(nextView); });
    summary.appendChild(cont);
    summary.hidden = false;
    summary.focus();
  }

  /* ---------- review ---------- */

  function renderReview() {
    F.SECTIONS.forEach(function (s) { state.checked[s.id] = true; });
    var rec = state.record;
    var problems = allProblems();
    var complete = allRequiredMet() && problems.length === 0;

    var wrap = el('section', { className: 'panel review' });
    wrap.appendChild(el('h2', { tabIndex: -1, text: 'Review and finish' }));
    wrap.appendChild(el('p', { className: 'intro', text: 'Check the answers below, set the status, then save the draft and print the internal PDF.' }));

    /* Items to address, with links back to each section */
    var todo = el('div', { className: 'panel-inner' });
    todo.appendChild(el('h3', { text: 'Items to address before Intake Complete' }));
    if (!problems.length) {
      todo.appendChild(el('p', { className: 'ok-text', text: 'All required items are filled in and no fields have problems.' }));
    } else {
      var ul = el('ul', { className: 'todo-list' });
      problems.forEach(function (p) {
        var section = sectionById(p.section);
        var link = el('button', { type: 'button', className: 'link-button', text: (section ? 'Section ' + section.number + ', ' : '') + p.label + ': ' + p.message });
        link.addEventListener('click', function () {
          if (p.section === 'review') { focusField(p.path); return; }
          go(p.section);
          focusField(p.path);
        });
        ul.appendChild(el('li', {}, [link]));
      });
      todo.appendChild(ul);
    }
    wrap.appendChild(todo);

    /* Status */
    var statusSet = el('fieldset', { className: 'status-set' });
    statusSet.appendChild(el('legend', {}, [el('span', { className: 'legend-text', text: 'Record status' })]));
    var statusInputs = el('div', { className: 'options' });
    F.STATUS_OPTIONS.forEach(function (o) {
      var sid = 'status-' + o.value;
      var input = el('input', { id: sid, type: 'radio', name: 'status', value: o.value });
      input.checked = rec.status === o.value;
      var blocked = o.value === 'intake-complete' && !complete;
      input.disabled = blocked;
      if (blocked) { input.setAttribute('aria-describedby', 'status-blocked'); }
      input.addEventListener('change', function () {
        if (input.checked) {
          rec.status = o.value;
          markDirty();
          announce('Status set to ' + o.label + '.');
          rerender(function () { var r = document.getElementById(sid); if (r) { r.focus(); } });
        }
      });
      statusInputs.appendChild(el('div', { className: 'option' }, [input, el('label', { htmlFor: sid, text: o.label })]));
    });
    statusSet.appendChild(statusInputs);
    if (!complete) {
      statusSet.appendChild(el('p', { className: 'hint', id: 'status-blocked', text: 'Intake Complete is available once every item above is resolved.' }));
    }
    statusSet.appendChild(el('p', { className: 'hint', text: 'Status records where the intake stands. It is not management review or approval.' }));
    wrap.appendChild(statusSet);

    /* Management handoff */
    var handoff = el('fieldset', { className: 'handoff' });
    handoff.appendChild(el('legend', {}, [el('span', { className: 'legend-text', text: 'Management handoff (optional)' })]));
    handoff.appendChild(el('p', { className: 'hint', text: 'A manager can fill these in later by loading the saved draft. Empty fields print as blank lines.' }));
    F.HANDOFF_FIELDS.forEach(function (def) { handoff.appendChild(renderField(def, def.key, null)); });
    wrap.appendChild(handoff);

    var save = el('button', { type: 'button', className: 'primary', text: 'Save Draft (.json)' });
    save.addEventListener('click', startSave);
    var print = el('button', { type: 'button', className: 'secondary', text: 'Print / Save as PDF' });
    print.addEventListener('click', startPrint);
    wrap.appendChild(el('div', { className: 'actions' }, [save, print]));

    wrap.appendChild(el('h2', { className: 'preview-heading', text: 'Report preview' }));
    wrap.appendChild(el('p', { className: 'hint', text: 'This is what the PDF will contain.' }));
    main.appendChild(wrap);
    main.appendChild(renderReport(rec, true));
  }

  /* ---------- report (screen preview and PDF) ---------- */

  function valueText(def, v, rec) {
    var NP = { text: 'Not provided', cls: 'muted' };
    switch (def.type) {
      case 'choice':
        if (!v) { return NP; }
        if (v === 'unknown') { return { text: 'Unknown — follow up', cls: 'flag' }; }
        if (v === 'undecided') { return { text: 'Undecided — follow up', cls: 'flag' }; }
        return { text: F.optionLabel(def, v) };
      case 'multi':
        if (!v || !v.length) { return NP; }
        return { list: v.map(function (x) { return F.optionLabel(def, x); }) };
      case 'processRefs': {
        if (!v || !v.length) { return NP; }
        var names = v.map(function (pid) {
          var p = rec.processes.filter(function (x) { return x.id === pid; })[0];
          return p ? p.name : null;
        }).filter(Boolean);
        return names.length ? { list: names } : NP;
      }
      case 'stateful':
        if (v.state === 'unknown') { return { text: 'Unknown — follow up', cls: 'flag' }; }
        if (v.state === 'undecided') { return { text: 'Undecided — follow up', cls: 'flag' }; }
        if (v.state === 'not-applicable') { return { text: 'Not applicable' }; }
        return v.value && v.value.trim() ? { text: v.value, long: def.base === 'longtext' } : NP;
      case 'count':
        if (v.kind === 'unknown') { return { text: 'Unknown — follow up', cls: 'flag' }; }
        if (v.kind === 'exact') { return { text: String(v.min) }; }
        if (v.kind === 'range') { return { text: v.min + '–' + v.max }; }
        if (v.raw && v.raw.trim()) { return { text: v.raw + ' (not a valid number)', cls: 'flag' }; }
        return NP;
      case 'flagnote':
        if (!v.flag && !(v.note && v.note.trim())) { return { text: 'No', cls: 'muted' }; }
        return { text: (v.flag ? 'Yes, follow up needed' : 'Not flagged') + (v.note && v.note.trim() ? ': ' + v.note : ''), cls: v.flag ? 'flag' : '', long: true };
      case 'date':
        return v ? { text: v } : NP;
      default:
        return v && String(v).trim() ? { text: v, long: def.type === 'longtext' } : NP;
    }
  }

  function valueNode(def, v, rec) {
    var t = valueText(def, v, rec);
    if (t.list) {
      return el('ul', { className: 'value-list' }, t.list.map(function (x) { return el('li', { text: x }); }));
    }
    return el('span', { className: 'value' + (t.cls ? ' ' + t.cls : '') + (t.long ? ' long' : ''), text: t.text });
  }

  function row(label, node) {
    return el('div', { className: 'r-row' }, [el('dt', { text: label }), el('dd', {}, [node])]);
  }

  function reportFields(fields, base, item, rec, container) {
    var dl = null;
    fields.forEach(function (def) {
      var path = base ? base + '.' + def.key : def.key;
      if (!F.isShown(def, rec, item)) { return; }
      if (def.type === 'note') {
        dl = null;
        container.appendChild(el('p', { className: 'r-note', text: def.text }));
        return;
      }
      if (def.type === 'repeat') {
        dl = null;
        container.appendChild(reportRepeat(def, path, rec));
        return;
      }
      if (!dl) { dl = el('dl', { className: 'r-fields' }); container.appendChild(dl); }
      dl.appendChild(row(def.label, valueNode(def, F.getPath(rec, path), rec)));
    });
  }

  function reportRepeat(def, path, rec) {
    var items = (F.getPath(rec, path) || []).filter(function (it) { return F.itemHasContent(def, it); });
    var box = el('div', { className: 'r-repeat' });
    box.appendChild(el('h3', { text: def.label }));
    if (!items.length) {
      box.appendChild(el('p', { className: 'value muted', text: 'None recorded.' }));
      return box;
    }
    if (def.key === 'processes') {
      items.forEach(function (it, i) {
        var block = el('div', { className: 'r-block' });
        block.appendChild(el('h4', { text: 'Process ' + (i + 1) + ' of ' + items.length + ': ' + (it.name && it.name.trim() ? it.name : '(unnamed)') }));
        var dl = el('dl', { className: 'r-fields' });
        def.fields.forEach(function (sub) {
          if (sub.key === 'name') { return; }
          dl.appendChild(row(sub.label, valueNode(sub, it[sub.key], rec)));
        });
        block.appendChild(dl);
        box.appendChild(block);
      });
      return box;
    }
    var table = el('table', { className: 'r-table' });
    var thead = el('thead', {}, [el('tr', {}, [el('th', { attrs: { scope: 'col' }, text: '#' })].concat(def.fields.map(function (sub) {
      return el('th', { attrs: { scope: 'col' }, text: sub.label });
    })))]);
    var tbody = el('tbody');
    items.forEach(function (it, i) {
      tbody.appendChild(el('tr', {}, [el('td', { text: String(i + 1) })].concat(def.fields.map(function (sub) {
        return el('td', {}, [valueNode(sub, it[sub.key], rec)]);
      }))));
    });
    S.dom.append(table, [thead, tbody]);
    box.appendChild(el('div', { className: 'table-wrap', tabIndex: 0, attrs: { role: 'region', 'aria-label': def.label + ' table' } }, [table]));
    return box;
  }

  /* Everything a manager needs to chase, gathered in one place. */
  function followUpItems(rec) {
    var unknowns = [];
    function scan(fields, base, item, prefix, sectionNum) {
      fields.forEach(function (def) {
        if (!F.isShown(def, rec, item) || def.type === 'note') { return; }
        var path = base ? base + '.' + def.key : def.key;
        var v = F.getPath(rec, path);
        if (def.type === 'repeat') {
          (v || []).forEach(function (it, i) {
            if (F.itemHasContent(def, it)) { scan(def.fields, path + '.' + i, it, def.itemLabel + ' ' + (i + 1) + ': ', sectionNum); }
          });
          return;
        }
        var t = valueText(def, v, rec);
        if (t.cls === 'flag' && def.type !== 'flagnote') {
          unknowns.push('Section ' + sectionNum + ', ' + prefix + def.label + ': ' + t.text.replace(' — follow up', ''));
        }
      });
    }
    F.SECTIONS.forEach(function (s) { scan(s.fields, '', null, '', s.number); });

    var privacy = [];
    var docs = rec.assessment.documentation || [];
    if (docs.indexOf('individual-results') !== -1) { privacy.push('Individual assessment results requested: needs privacy review, authorization, and participant notice.'); }
    if (docs.indexOf('certificate-participation') !== -1 || docs.indexOf('certificate-completion') !== -1) { privacy.push('Certificate requested: subject to SCTCC approval; not promised.'); }
    if ((rec.assessment.successIndicators || []).indexOf('measurable-efficiency') !== -1) { privacy.push('Efficiency improvement requested: needs a valid baseline and follow-up data.'); }
    var sensitive = (rec.platform.systemsAccess || []).slice();
    rec.processes.forEach(function (p) { sensitive = sensitive.concat(p.systems || []); });
    sensitive = sensitive.filter(function (v) { return F.SENSITIVE_SYSTEMS.indexOf(v) !== -1; });
    if (sensitive.length) {
      var names = [];
      F.SYSTEM_OPTIONS.forEach(function (o) { if (sensitive.indexOf(o.value) !== -1) { names.push(o.label); } });
      privacy.push('AI may need to reach systems with customer, financial, HR, or regulated data (' + names.join('; ') + '): confirm data permissions with IT before planning exercises.');
    }
    var fu = rec.assessment.followUp.types || [];
    if (fu.some(function (t) { return t !== 'none' && t !== 'undecided'; })) { privacy.push('Follow-up evaluation requested: a proposed add-on, not included by default.'); }

    return {
      missing: sectionProblems(null).map(function (p) {
        var s = sectionById(p.section);
        return (s ? 'Section ' + s.number + ', ' : 'Handoff, ') + p.label + ': ' + p.message;
      }),
      unknowns: unknowns,
      licensing: rec.platform.licensingFollowUp.flag ? (rec.platform.licensingFollowUp.note || 'Flagged; no details given.') : null,
      questions: rec.considerations.openQuestions.filter(function (q) { return q.question && q.question.trim(); }).map(function (q) {
        return q.question + (q.owner ? ' (' + F.optionLabel(F.fieldByKey('considerations.openQuestions').fields[1], q.owner) + ' to answer)' : '');
      }),
      flags: privacy
    };
  }

  function listBlock(title, items) {
    if (!items.length) { return null; }
    return el('div', { className: 'r-followup-group' }, [
      el('h3', { text: title }),
      el('ul', {}, items.map(function (t) { return el('li', { text: t }); }))
    ]);
  }

  function renderReport(rec, editLinks) {
    var report = el('article', { className: 'report', id: 'report', attrs: { 'aria-label': 'Intake report' } });
    var cover = el('header', { className: 'r-cover' });
    cover.appendChild(el('p', { className: 'r-kicker', text: 'SCTCC Continuing Education — INTERNAL' }));
    cover.appendChild(el('h2', { className: 'r-title', text: 'Client Training Intake' }));
    cover.appendChild(el('p', { className: 'r-org', text: rec.client.organizationName || 'Organization not provided' }));
    var meta = el('dl', { className: 'r-fields r-meta' });
    [
      ['Engagement ID', rec.engagementId || 'Not provided'],
      ['Status', statusLabel(rec.status) + (state.dirty ? ' (unsaved changes)' : '')],
      ['Intake person', rec.preparedBy || 'Not provided'],
      ['Intake date', rec.client.intakeDate || 'Not provided'],
      ['Revision', String(rec.revision)],
      ['Last saved', rec.revisionHistory.length ? rec.updatedAt.slice(0, 10) : 'Not saved yet'],
      ['Schema version', rec.schemaVersion]
    ].forEach(function (pair) { meta.appendChild(row(pair[0], el('span', { className: 'value', text: pair[1] }))); });
    cover.appendChild(meta);
    cover.appendChild(el('p', { className: 'r-notice', text: 'Internal document. Contains client contact details. Not for distribution to the client. Status does not represent management review or approval.' }));
    report.appendChild(cover);

    var fu = followUpItems(rec);
    var fuSection = el('section', { className: 'r-section r-followup' });
    fuSection.appendChild(el('h2', { text: 'Follow-up summary' }));
    var groups = [
      listBlock('Missing or invalid items', fu.missing),
      listBlock('Unknown or undecided answers', fu.unknowns),
      fu.licensing ? listBlock('Licensing follow-up', [fu.licensing]) : null,
      listBlock('Open questions', fu.questions),
      listBlock('Flags for review', fu.flags)
    ].filter(Boolean);
    if (!groups.length) { fuSection.appendChild(el('p', { className: 'value muted', text: 'No follow-up items.' })); }
    S.dom.append(fuSection, groups);
    report.appendChild(fuSection);

    F.SECTIONS.forEach(function (s) {
      var sec = el('section', { className: 'r-section' });
      var heading = el('div', { className: 'r-heading' }, [el('h2', { text: s.number + '. ' + s.title })]);
      if (editLinks) {
        var edit = el('button', { type: 'button', className: 'link-button no-print', text: 'Edit', attrs: { 'aria-label': 'Edit section ' + s.number + ', ' + s.title } });
        edit.addEventListener('click', function () { go(s.id); });
        heading.appendChild(edit);
      }
      sec.appendChild(heading);
      reportFields(s.fields, '', null, rec, sec);
      report.appendChild(sec);
    });

    var hand = el('section', { className: 'r-section r-handoff' });
    hand.appendChild(el('h2', { text: 'Management handoff' }));
    var hdl = el('dl', { className: 'r-fields' });
    F.HANDOFF_FIELDS.forEach(function (def) {
      var v = F.getPath(rec, def.key);
      var node = F.isFilled(def, v) ? valueNode(def, v, rec)
        : el('span', { className: 'blank-line' + (def.type === 'longtext' ? ' tall' : '') }, [el('span', { className: 'screen-only muted', text: 'Not provided' })]);
      hdl.appendChild(row(def.label, node));
    });
    hand.appendChild(hdl);
    report.appendChild(hand);

    var hist = el('section', { className: 'r-section' });
    hist.appendChild(el('h2', { text: 'Revision history' }));
    if (!rec.revisionHistory.length) {
      hist.appendChild(el('p', { className: 'value muted', text: 'Not saved yet.' }));
    } else {
      var table = el('table', { className: 'r-table' }, [
        el('thead', {}, [el('tr', {}, ['Revision', 'Saved', 'Saved by', 'Note'].map(function (h) { return el('th', { attrs: { scope: 'col' }, text: h }); }))]),
        el('tbody', {}, rec.revisionHistory.slice().reverse().map(function (h) {
          return el('tr', {}, [
            el('td', { text: String(h.revision) }),
            el('td', { text: h.savedAt ? h.savedAt.replace('T', ' ').slice(0, 16) + ' UTC' : '' }),
            el('td', { text: h.savedBy || '' }),
            el('td', { text: h.note || '' })
          ]);
        }))
      ]);
      hist.appendChild(el('div', { className: 'table-wrap', tabIndex: 0, attrs: { role: 'region', 'aria-label': 'Revision history table' } }, [table]));
    }
    report.appendChild(hist);
    return report;
  }

  /* ---------- dialogs ---------- */

  function showDialog(opts) {
    return new Promise(function (resolve) {
      var dlg = el('dialog', { className: 'dialog', attrs: { 'aria-labelledby': 'dlg-title', role: opts.alert ? 'alertdialog' : null } });
      dlg.appendChild(el('h2', { id: 'dlg-title', text: opts.title }));
      S.dom.append(dlg, opts.body || []);
      var buttons = el('div', { className: 'actions' });
      var result = 'cancel';
      (opts.buttons || [{ label: 'OK', value: 'ok' }]).forEach(function (b, i) {
        var btn = el('button', { type: 'button', className: b.danger ? 'danger' : (i === 0 ? 'primary' : 'secondary'), text: b.label });
        btn.addEventListener('click', function () {
          if (b.validate && !b.validate()) { return; }
          result = b.value;
          dlg.close();
        });
        buttons.appendChild(btn);
      });
      dlg.appendChild(buttons);
      dlg.addEventListener('close', function () {
        dlg.remove();
        resolve(result);
      });
      document.body.appendChild(dlg);
      dlg.showModal();
      if (opts.focus) { opts.focus.focus(); }
    });
  }

  /* ---------- save / load / new / print ---------- */

  function startSave() {
    var name = baseFileName() + '.json';
    var noteId = 'save-note';
    var note = el('textarea', { id: noteId, rows: 3, maxLength: F.LIMITS.revisionNote });
    var body = [
      el('p', {}, ['The draft will download to your computer as ', el('strong', { text: name }), '.']),
      el('label', { htmlFor: noteId, text: 'Note for this revision (optional)' }),
      note,
      el('p', { className: 'hint', text: 'Keep the file in an SCTCC-approved location. Do not upload it to GitHub.' })
    ];
    if (!state.record.engagementId) {
      body.unshift(el('p', { className: 'warning-text', text: 'No engagement ID has been entered, so the file name starts with NO-ID.' }));
    }
    showDialog({ title: 'Save draft', body: body, buttons: [{ label: 'Save draft', value: 'save' }, { label: 'Cancel', value: 'cancel' }], focus: note })
      .then(function (v) {
        if (v !== 'save') { return; }
        var rec = state.record;
        var now = new Date().toISOString();
        rec.revision += 1;
        rec.updatedAt = now;
        rec.revisionHistory.push({ revision: rec.revision, savedAt: now, savedBy: rec.preparedBy || '', note: note.value.trim() });
        if (rec.revisionHistory.length > 500) { rec.revisionHistory = rec.revisionHistory.slice(-500); }
        IO.download(name, JSON.stringify(rec, null, 2), 'application/json');
        state.dirty = false;
        state.everSaved = true;
        renderSaveState();
        if (state.view === 'review') { rerender(); }
        announce('Draft downloaded to your computer as ' + name + '.');
      });
  }

  function confirmDiscard(action) {
    if (!state.dirty) { return Promise.resolve(true); }
    return showDialog({
      title: 'Discard unsaved changes?',
      body: [el('p', { text: 'You have changes that are not saved to a draft file. If you ' + action + ', they will be lost.' })],
      buttons: [{ label: 'Discard changes', value: 'ok', danger: true }, { label: 'Keep working', value: 'cancel' }]
    }).then(function (v) { return v === 'ok'; });
  }

  var fileInput;

  function startLoad() {
    confirmDiscard('load another draft').then(function (ok) {
      if (!ok) { return; }
      fileInput.value = '';
      fileInput.click();
    });
  }

  function showLoadError(messages) {
    var shown = messages.slice(0, 20);
    var body = [
      el('p', { text: 'The file was not loaded. Your current form has not changed.' }),
      el('ul', {}, shown.map(function (m) { return el('li', { text: m }); }))
    ];
    if (messages.length > shown.length) { body.push(el('p', { text: '…and ' + (messages.length - shown.length) + ' more problems.' })); }
    return showDialog({ title: 'This draft could not be loaded', body: body, alert: true });
  }

  function loadFromObject(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.recordType !== F.RECORD_TYPE) {
      return showLoadError(['This is not a client intake record. Choose a .json file saved by the Client Training Intake app.']);
    }
    var mig = M.migrate(raw, F.SCHEMA_VERSION);
    if (mig.error) { return showLoadError([mig.error]); }
    var res = V.importRecord(mig.record, F);
    if (res.errors.length) { return showLoadError(res.errors); }
    state.record = res.record;
    state.dirty = false;
    state.everSaved = true;
    state.touched = {};
    state.checked = {};
    renderSaveState();
    go('review');
    var notices = mig.notices.concat(res.notices);
    if (res.dropped.length) {
      notices.push('These fields were not recognized and were not loaded: ' + res.dropped.slice(0, 15).join(', ') + (res.dropped.length > 15 ? ', …' : '') + '.');
    }
    announce('Draft loaded: revision ' + state.record.revision + '.');
    if (notices.length) {
      return showDialog({ title: 'Draft loaded with notes', body: [el('ul', {}, notices.map(function (n) { return el('li', { text: n }); }))] });
    }
    return null;
  }

  function onFileChosen() {
    var file = fileInput.files && fileInput.files[0];
    if (!file) { return; }
    IO.readJsonFile(file).then(loadFromObject, function (err) { showLoadError([err.message]); });
  }

  function startNew() {
    confirmDiscard('start a new intake').then(function (ok) {
      if (!ok) { return; }
      state.record = F.blankRecord();
      state.dirty = false;
      state.everSaved = false;
      state.touched = {};
      state.checked = {};
      renderSaveState();
      go('client');
      announce('New intake started.');
    });
  }

  var pageSheet = null;

  /* Fills the page header and footer that the browser prints on every page. */
  function applyPageMargins() {
    if (typeof CSSStyleSheet === 'undefined' || !document.adoptedStyleSheets) { return; }
    var rec = state.record;
    var id = IO.safeFilePart(rec.engagementId, 'none');
    var foot = 'Status: ' + statusLabel(rec.status) + ' \\00B7  Revision ' + rec.revision + (state.dirty ? ' + unsaved changes' : '') + ', printed ' + today();
    var css = '@page { @top-right { content: "Engagement ID: ' + id + '"; } @bottom-left { content: "' + foot + '"; } }';
    try {
      if (!pageSheet) {
        pageSheet = new CSSStyleSheet({ media: 'print' });
        document.adoptedStyleSheets = document.adoptedStyleSheets.concat([pageSheet]);
      }
      pageSheet.replaceSync(css);
    } catch (e) { /* page numbers are optional; printing still works */ }
  }

  function doPrint() {
    if (state.view !== 'review') { go('review'); }
    applyPageMargins();
    var oldTitle = document.title;
    document.title = baseFileName();
    var restore = function () {
      document.title = oldTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  }

  function startPrint() {
    if (!state.dirty) { doPrint(); return; }
    showDialog({
      title: 'Save before printing?',
      body: [el('p', { text: 'You have unsaved changes. Save the draft first so the PDF matches a saved JSON revision.' })],
      buttons: [{ label: 'Save draft first', value: 'save' }, { label: 'Print anyway', value: 'print' }, { label: 'Cancel', value: 'cancel' }]
    }).then(function (v) {
      if (v === 'print') { doPrint(); }
      if (v === 'save') { startSave(); }
    });
  }

  /* ---------- start up ---------- */

  function init() {
    main = document.getElementById('main');
    nav = document.getElementById('section-nav');
    live = document.getElementById('live');
    saveState = document.getElementById('save-state');
    fileInput = document.getElementById('load-input');
    fileInput.addEventListener('change', onFileChosen);
    document.getElementById('btn-save').addEventListener('click', startSave);
    document.getElementById('btn-load').addEventListener('click', startLoad);
    document.getElementById('btn-print').addEventListener('click', startPrint);
    document.getElementById('btn-new').addEventListener('click', startNew);
    document.getElementById('btn-terms').addEventListener('click', showTerms);
    renderSaveState();
    renderView(false);
  }

  /* Exposed for automated tests only; holds no data of its own. */
  window.SCTCC.intakeApp = {
    getRecord: function () { return state.record; },
    isDirty: function () { return state.dirty; },
    loadObject: loadFromObject,
    go: go,
    preparePrint: function () { go('review'); applyPageMargins(); }
  };

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); }
  else { init(); }
})();
