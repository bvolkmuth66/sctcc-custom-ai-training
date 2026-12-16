/*
 * Local file save and load. Nothing here uses the network: saving creates a
 * download in the browser, and loading reads a file the user picks.
 */
(function (root) {
  'use strict';

  var MAX_BYTES = 2 * 1024 * 1024;

  /* Keeps only characters that are safe in a file name. */
  function safeFilePart(s, fallback) {
    var out = String(s || '').replace(/[^A-Za-z0-9_-]/g, '');
    return out || fallback;
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.hidden = true;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  }

  /* Resolves with parsed JSON, or rejects with an Error whose message is shown to the user. */
  function readJsonFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('No file was selected.')); return; }
      if (!/\.json$/i.test(file.name || '')) {
        reject(new Error('Choose a .json draft file saved by this app. PDFs cannot be loaded back.'));
        return;
      }
      if (file.size > MAX_BYTES) {
        reject(new Error('The file is ' + Math.round(file.size / 1024) + ' KB; the limit is ' + (MAX_BYTES / 1024) + ' KB.'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('The file could not be read.')); };
      reader.onload = function () {
        try {
          resolve(JSON.parse(String(reader.result)));
        } catch (e) {
          reject(new Error('The file is not valid JSON, so it cannot be loaded.'));
        }
      };
      reader.readAsText(file);
    });
  }

  var api = { MAX_BYTES: MAX_BYTES, safeFilePart: safeFilePart, download: download, readJsonFile: readJsonFile };

  root.SCTCC = root.SCTCC || {};
  root.SCTCC.fileIO = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
})(typeof window !== 'undefined' ? window : globalThis);
