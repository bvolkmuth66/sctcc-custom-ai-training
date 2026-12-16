/*
 * Shared validation for SCTCC framework records.
 *
 * Two kinds of checks:
 *  - formatError(): friendly, per-field checks used while filling the form.
 *    These never stop a draft from being saved.
 *  - importRecord(): strict structural checks for a loaded JSON file
 *    (types, allowed values, lengths). Imported files are untrusted.
 */
(function (root) {
  'use strict';

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var PHONE_RE = /^[0-9+()\-. ]{7,20}(\s*(x|ext\.?)\s*[0-9]{1,6})?$/i;
  var ENGAGEMENT_ID_RE = /^[A-Za-z0-9_-]{3,40}$/;
  var EXAMPLE_ID_RE = /^AI-\d{4}-\d{3}$/;
  var ITEM_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  var ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var MAX_COUNT = 10000;

  function isRealDate(s) {
    var m = ISO_DATE_RE.exec(s);
    if (!m) { return false; }
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  /* Participant count: "12", "10-15", or Unknown. */
  function parseCount(raw, unknown) {
    raw = typeof raw === 'string' ? raw : '';
    if (unknown) { return { raw: raw, kind: 'unknown', min: null, max: null }; }
    var t = raw.trim();
    var m;
    if (t === '') { return { raw: raw, kind: '', min: null, max: null }; }
    if (/^\d+$/.test(t)) {
      var n = parseInt(t, 10);
      if (n >= 1 && n <= MAX_COUNT) { return { raw: raw, kind: 'exact', min: n, max: n }; }
    } else if ((m = /^(\d+)\s*[-–]\s*(\d+)$/.exec(t))) {
      var lo = parseInt(m[1], 10), hi = parseInt(m[2], 10);
      if (lo >= 1 && hi <= MAX_COUNT && lo <= hi) { return { raw: raw, kind: 'range', min: lo, max: hi }; }
    }
    return { raw: raw, kind: '', min: null, max: null };
  }

  /* Per-field format problems shown in the form (not "required" errors). */
  function formatError(def, value, opts) {
    opts = opts || {};
    switch (def.type) {
      case 'engagementId':
        if (value && !ENGAGEMENT_ID_RE.test(value)) {
          return 'Use 3 to 40 letters, digits, hyphens, or underscores (no spaces), because the ID is used in file names.';
        }
        return '';
      case 'email':
        return value && !EMAIL_RE.test(value.trim()) ? 'Enter an email address like name@example.org.' : '';
      case 'tel':
        return value && !PHONE_RE.test(value.trim()) ? 'Enter a phone number using digits, spaces, + ( ) - . and an optional extension.' : '';
      case 'count':
        if (value && value.kind === '' && value.raw && value.raw.trim()) {
          return 'Enter a whole number from 1 to 10,000, or a range such as 10-15, or check Unknown.';
        }
        return '';
      case 'date':
        if (value && !isRealDate(value)) { return 'Enter a real date.'; }
        if (value && def.notFuture && opts.today && value > opts.today) { return 'The intake date cannot be in the future.'; }
        return '';
      default:
        return '';
    }
  }

  /* A soft warning, never an error. */
  function engagementIdWarning(value) {
    if (value && ENGAGEMENT_ID_RE.test(value) && !EXAMPLE_ID_RE.test(value)) {
      return 'This ID does not match the example format AI-YYYY-NNN. That is fine if SCTCC uses a different numbering system.';
    }
    return '';
  }

  /* ---------- import ---------- */

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function own(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function ownKeys(obj) {
    return Object.keys(obj);
  }

  function importString(raw, max, path, errors) {
    if (raw === null || raw === undefined) { return ''; }
    if (typeof raw !== 'string') { errors.push(path + ': expected text.'); return ''; }
    if (raw.length > max) { errors.push(path + ': text is ' + raw.length + ' characters; the limit is ' + max + '.'); return ''; }
    return raw;
  }

  function optionValues(def) {
    return (def.options || []).map(function (o) { return o.value; });
  }

  function importValue(def, raw, path, F, errors, dropped, notices) {
    var max = F.maxFor(def);
    switch (def.type) {
      case 'text': case 'longtext': case 'email': case 'tel': case 'engagementId':
        return importString(raw, max, path, errors);
      case 'date':
        if (raw === null || raw === undefined || raw === '') { return null; }
        if (typeof raw !== 'string' || !isRealDate(raw)) { errors.push(path + ': expected a date in YYYY-MM-DD format.'); return null; }
        return raw;
      case 'choice': {
        if (raw === null || raw === undefined || raw === '') { return ''; }
        var allowed = optionValues(def);
        if (typeof raw !== 'string' || allowed.indexOf(raw) === -1) {
          errors.push(path + ': ‘' + String(raw).slice(0, 40) + '’ is not an allowed value.');
          return '';
        }
        return raw;
      }
      case 'multi': {
        if (raw === null || raw === undefined) { return []; }
        if (!Array.isArray(raw)) { errors.push(path + ': expected a list.'); return []; }
        var vals = optionValues(def);
        var out = [];
        raw.forEach(function (v, i) {
          if (typeof v !== 'string' || vals.indexOf(v) === -1) {
            errors.push(path + '[' + i + ']: ‘' + String(v).slice(0, 40) + '’ is not an allowed value.');
          } else if (out.indexOf(v) === -1) {
            out.push(v);
          }
        });
        return out;
      }
      case 'processRefs': {
        if (raw === null || raw === undefined) { return []; }
        if (!Array.isArray(raw)) { errors.push(path + ': expected a list.'); return []; }
        var refs = [];
        raw.forEach(function (v, i) {
          if (typeof v !== 'string' || !ITEM_ID_RE.test(v)) { errors.push(path + '[' + i + ']: not a valid process reference.'); }
          else if (refs.indexOf(v) === -1) { refs.push(v); }
        });
        return refs;
      }
      case 'stateful': {
        if (raw === null || raw === undefined) { return F.blankValue(def); }
        if (!isPlainObject(raw)) { errors.push(path + ': expected an object with value and state.'); return F.blankValue(def); }
        ownKeys(raw).forEach(function (k) { if (k !== 'value' && k !== 'state') { dropped.push(path + '.' + k); } });
        var value = importString(raw.value, max, path + '.value', errors);
        var states = [''].concat(['answered']).concat(def.states || []);
        var state = raw.state === undefined || raw.state === null ? '' : raw.state;
        if (typeof state !== 'string' || states.indexOf(state) === -1) {
          errors.push(path + '.state: ‘' + String(state).slice(0, 40) + '’ is not an allowed value.');
          state = '';
        }
        return { value: value, state: state };
      }
      case 'count': {
        if (raw === null || raw === undefined) { return F.blankValue(def); }
        if (!isPlainObject(raw)) { errors.push(path + ': expected an object.'); return F.blankValue(def); }
        ownKeys(raw).forEach(function (k) { if (['raw', 'kind', 'min', 'max'].indexOf(k) === -1) { dropped.push(path + '.' + k); } });
        var r = importString(raw.raw, F.LIMITS.countRaw, path + '.raw', errors);
        if (['', 'exact', 'range', 'unknown', undefined].indexOf(raw.kind) === -1) {
          errors.push(path + '.kind: ‘' + String(raw.kind).slice(0, 40) + '’ is not an allowed value.');
        }
        /* min/max are always recomputed from the raw text, never trusted. */
        return parseCount(r, raw.kind === 'unknown');
      }
      case 'flagnote': {
        if (raw === null || raw === undefined) { return F.blankValue(def); }
        if (!isPlainObject(raw)) { errors.push(path + ': expected an object.'); return F.blankValue(def); }
        ownKeys(raw).forEach(function (k) { if (k !== 'flag' && k !== 'note') { dropped.push(path + '.' + k); } });
        if (raw.flag !== undefined && typeof raw.flag !== 'boolean') { errors.push(path + '.flag: expected true or false.'); }
        return { flag: raw.flag === true, note: importString(raw.note, F.LIMITS.longtext, path + '.note', errors) };
      }
      case 'repeat': {
        if (raw === null || raw === undefined) { return []; }
        if (!Array.isArray(raw)) { errors.push(path + ': expected a list.'); return []; }
        if (raw.length > def.max) { errors.push(path + ': ' + raw.length + ' entries; the limit is ' + def.max + '.'); return []; }
        var seen = {};
        var items = [];
        raw.forEach(function (item, i) {
          var ip = path + '[' + i + ']';
          if (!isPlainObject(item)) { errors.push(ip + ': expected an object.'); return; }
          var known = ['id', 'order'].concat(def.fields.map(function (f) { return f.key; }));
          ownKeys(item).forEach(function (k) { if (known.indexOf(k) === -1) { dropped.push(ip + '.' + k); } });
          var id = item.id;
          if (typeof id !== 'string' || !ITEM_ID_RE.test(id) || own(seen, id)) {
            id = F.randomId(def.idPrefix || 'item');
            notices.push(ip + ': missing or duplicate entry ID was replaced.');
          }
          seen[id] = true;
          var out = { id: id, order: items.length + 1 };
          def.fields.forEach(function (f) {
            out[f.key] = importValue(f, own(item, f.key) ? item[f.key] : undefined, ip + '.' + f.key, F, errors, dropped, notices);
          });
          items.push(out);
        });
        return items;
      }
      default:
        return undefined;
    }
  }

  /* Builds a tree of the object keys the schema knows about, so anything
     else in an imported file can be reported and dropped. */
  function knownTree(F) {
    var tree = {};
    F.allTopFields().forEach(function (f) {
      if (f.type === 'note') { return; }
      var parts = f.key.split('.');
      var node = tree;
      for (var i = 0; i < parts.length - 1; i++) {
        if (!own(node, parts[i])) { node[parts[i]] = {}; }
        node = node[parts[i]];
      }
      node[parts[parts.length - 1]] = true; /* leaf: checked by importValue */
    });
    return tree;
  }

  function findUnknown(raw, tree, prefix, dropped, errors) {
    ownKeys(raw).forEach(function (k) {
      var p = prefix ? prefix + '.' + k : k;
      if (!own(tree, k)) { dropped.push(p); return; }
      if (tree[k] !== true) {
        if (!isPlainObject(raw[k])) { errors.push(p + ': expected an object.'); return; }
        findUnknown(raw[k], tree[k], p, dropped, errors);
      }
    });
  }

  var ENVELOPE_KEYS = ['schemaVersion', 'recordType', 'classification', 'createdAt', 'updatedAt', 'revision', 'status', 'revisionHistory'];

  function importTimestamp(raw, path, errors) {
    if (raw === null || raw === undefined || raw === '') { return null; }
    if (typeof raw !== 'string' || raw.length > 40 || isNaN(Date.parse(raw))) { errors.push(path + ': expected a date and time.'); return null; }
    return raw;
  }

  /*
   * Validates an already-migrated record against the field definitions.
   * Returns { record, errors, dropped, notices }. If errors is non-empty
   * the caller must not use the record.
   */
  function importRecord(raw, F) {
    var errors = [], dropped = [], notices = [];
    if (!isPlainObject(raw)) { return { record: null, errors: ['The file does not contain an intake record.'], dropped: dropped, notices: notices }; }
    if (raw.recordType !== F.RECORD_TYPE) {
      return { record: null, errors: ['This is not a client intake record (recordType is ‘' + String(raw.recordType).slice(0, 40) + '’).'], dropped: dropped, notices: notices };
    }
    var rec = F.blankRecord();
    /* Start from empty values: no default entries and no default dates. */
    F.allTopFields().forEach(function (f) {
      if (f.type !== 'note') { F.setPath(rec, f.key, F.blankValue(f)); }
    });

    /* Envelope */
    rec.createdAt = importTimestamp(raw.createdAt, 'createdAt', errors) || rec.createdAt;
    rec.updatedAt = importTimestamp(raw.updatedAt, 'updatedAt', errors) || rec.updatedAt;
    if (raw.classification !== undefined && raw.classification !== 'internal') { errors.push('classification: must be ‘internal’.'); }
    if (raw.revision !== undefined) {
      if (typeof raw.revision !== 'number' || !isFinite(raw.revision) || Math.floor(raw.revision) !== raw.revision || raw.revision < 0 || raw.revision > 100000) {
        errors.push('revision: expected a whole number.');
      } else { rec.revision = raw.revision; }
    }
    if (raw.status !== undefined) {
      var statuses = F.STATUS_OPTIONS.map(function (o) { return o.value; });
      if (statuses.indexOf(raw.status) === -1) { errors.push('status: ‘' + String(raw.status).slice(0, 40) + '’ is not an allowed value.'); }
      else { rec.status = raw.status; }
    }
    if (raw.revisionHistory !== undefined) {
      if (!Array.isArray(raw.revisionHistory) || raw.revisionHistory.length > 500) {
        errors.push('revisionHistory: expected a list of up to 500 entries.');
      } else {
        rec.revisionHistory = [];
        raw.revisionHistory.forEach(function (h, i) {
          var hp = 'revisionHistory[' + i + ']';
          if (!isPlainObject(h)) { errors.push(hp + ': expected an object.'); return; }
          ownKeys(h).forEach(function (k) { if (['revision', 'savedAt', 'savedBy', 'note'].indexOf(k) === -1) { dropped.push(hp + '.' + k); } });
          if (typeof h.revision !== 'number' || Math.floor(h.revision) !== h.revision || h.revision < 0) { errors.push(hp + '.revision: expected a whole number.'); }
          rec.revisionHistory.push({
            revision: typeof h.revision === 'number' ? h.revision : 0,
            savedAt: importTimestamp(h.savedAt, hp + '.savedAt', errors),
            savedBy: importString(h.savedBy, F.LIMITS.text, hp + '.savedBy', errors),
            note: importString(h.note, F.LIMITS.revisionNote, hp + '.note', errors)
          });
        });
      }
    }

    /* Unknown keys */
    var tree = knownTree(F);
    ENVELOPE_KEYS.forEach(function (k) { tree[k] = true; });
    findUnknown(raw, tree, '', dropped, errors);

    /* Fields */
    F.allTopFields().forEach(function (f) {
      if (f.type === 'note') { return; }
      var v = F.getPath(raw, f.key);
      if (v === undefined) { return; } /* partial files keep the default */
      F.setPath(rec, f.key, importValue(f, v, f.key, F, errors, dropped, notices));
    });

    /* Cross-references: priority use cases must point at existing processes. */
    var ids = rec.processes.map(function (p) { return p.id; });
    var refs = rec.objectives.priorityProcessIds || [];
    var kept = refs.filter(function (id) { return ids.indexOf(id) !== -1; });
    if (kept.length !== refs.length) { notices.push('Priority use cases that referred to missing processes were removed.'); }
    rec.objectives.priorityProcessIds = kept;

    /* A loaded record always has at least the minimum number of entries to type into. */
    F.allTopFields().forEach(function (f) {
      if (f.type === 'repeat' && f.min) {
        var list = F.getPath(rec, f.key);
        while (list.length < f.min) { list.push(F.blankItem(f, list.length + 1)); }
      }
    });

    return { record: errors.length ? null : rec, errors: errors, dropped: dropped, notices: notices };
  }

  var api = {
    EMAIL_RE: EMAIL_RE,
    PHONE_RE: PHONE_RE,
    ENGAGEMENT_ID_RE: ENGAGEMENT_ID_RE,
    isRealDate: isRealDate,
    parseCount: parseCount,
    formatError: formatError,
    engagementIdWarning: engagementIdWarning,
    importRecord: importRecord
  };

  root.SCTCC = root.SCTCC || {};
  root.SCTCC.validate = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
})(typeof window !== 'undefined' ? window : globalThis);
