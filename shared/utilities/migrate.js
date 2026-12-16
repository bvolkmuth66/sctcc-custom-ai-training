/*
 * Schema version handling for SCTCC framework records.
 *
 * Versions are MAJOR.MINOR.PATCH.
 *  - A different MAJOR version cannot be loaded (older: no migration path;
 *    newer: the app must be updated).
 *  - An older MINOR version is upgraded one step at a time with the
 *    functions registered in `migrations[recordType]`, keyed by "MAJOR.MINOR"
 *    of the version they upgrade FROM. Each returns the upgraded record.
 *  - A newer MINOR version (same MAJOR) loads with a notice; any fields this
 *    app does not know are dropped and listed.
 */
(function (root) {
  'use strict';

  var VERSION_RE = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/;

  /* Upgrade steps, by record type and the "MAJOR.MINOR" they upgrade FROM. */
  var migrations = {
    'client-intake': {
      /* 1.0 -> 1.1: systems the AI may need to reach (interview guidance change). */
      '1.0': function (rec) {
        if (rec.platform && typeof rec.platform === 'object' && !Array.isArray(rec.platform)) {
          if (rec.platform.systemsAccess === undefined) { rec.platform.systemsAccess = []; }
          if (rec.platform.systemsNotes === undefined) { rec.platform.systemsNotes = ''; }
        }
        if (Array.isArray(rec.processes)) {
          rec.processes.forEach(function (p) {
            if (p && typeof p === 'object' && !Array.isArray(p) && p.systems === undefined) { p.systems = []; }
          });
        }
        rec.schemaVersion = '1.1.0';
        return rec;
      }
    }
  };

  function parse(v) {
    var m = typeof v === 'string' ? VERSION_RE.exec(v) : null;
    return m ? { major: +m[1], minor: +m[2], patch: +m[3] } : null;
  }

  /* Returns { record, notices, error }. `record` is a new object when migrated. */
  function migrate(raw, currentVersion, registry) {
    var notices = [];
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      return { record: null, notices: notices, error: 'The file does not contain a record.' };
    }
    registry = registry || (Object.prototype.hasOwnProperty.call(migrations, raw.recordType) ? migrations[raw.recordType] : {});
    var cur = parse(currentVersion);
    var ver = parse(raw.schemaVersion);
    if (!ver) {
      return { record: null, notices: notices, error: 'The file has no valid schemaVersion, so it cannot be checked safely.' };
    }
    if (ver.major > cur.major) {
      return { record: null, notices: notices, error: 'This file was made with a newer version of the app (schema ' + raw.schemaVersion + '). Please use the latest version of the app to open it.' };
    }
    if (ver.major < cur.major) {
      return { record: null, notices: notices, error: 'This file uses an older schema (' + raw.schemaVersion + ') that this version of the app cannot convert.' };
    }
    var rec = JSON.parse(JSON.stringify(raw));
    if (ver.minor > cur.minor) {
      notices.push('This file was saved by a newer version of the app (schema ' + raw.schemaVersion + '). Fields this version does not recognize were not loaded.');
      rec.schemaVersion = currentVersion;
      return { record: rec, notices: notices, error: null };
    }
    var minor = ver.minor;
    while (minor < cur.minor) {
      var key = cur.major + '.' + minor;
      var fn = registry[key];
      if (typeof fn !== 'function') {
        return { record: null, notices: notices, error: 'No upgrade is available from schema ' + raw.schemaVersion + '.' };
      }
      rec = fn(rec);
      minor += 1;
    }
    if (ver.minor < cur.minor) {
      notices.push('This file was upgraded from schema ' + raw.schemaVersion + ' to ' + currentVersion + '. Save it to keep the new format.');
    }
    rec.schemaVersion = currentVersion;
    return { record: rec, notices: notices, error: null };
  }

  var api = { migrations: migrations, migrate: migrate, parse: parse };

  root.SCTCC = root.SCTCC || {};
  root.SCTCC.migrate = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
})(typeof window !== 'undefined' ? window : globalThis);
