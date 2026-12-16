/*
 * Small DOM helper. All text is set with textContent, never innerHTML,
 * so loaded or typed content can never run as code.
 */
(function (root) {
  'use strict';

  /*
   * el('p', { className: 'hint', id: 'x', attrs: { 'aria-live': 'polite' }, on: { click: fn } }, ['text', childNode])
   */
  function el(tag, props, children) {
    var node = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === undefined || v === null || v === false) { return; }
      if (k === 'attrs') {
        Object.keys(v).forEach(function (a) {
          if (v[a] !== undefined && v[a] !== null && v[a] !== false) { node.setAttribute(a, v[a] === true ? '' : String(v[a])); }
        });
      } else if (k === 'on') {
        Object.keys(v).forEach(function (evt) { node.addEventListener(evt, v[evt]); });
      } else if (k === 'text') {
        node.textContent = String(v);
      } else if (k === 'className' || k === 'id' || k === 'type' || k === 'name' || k === 'value' ||
                 k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'htmlFor' || k === 'tabIndex' ||
                 k === 'maxLength' || k === 'rows' || k === 'placeholder' || k === 'autocomplete' || k === 'inputMode') {
        node[k] = v;
      } else {
        throw new Error('dom.el: unsupported property ' + k);
      }
    });
    append(node, children);
    return node;
  }

  function append(node, children) {
    if (children === undefined || children === null) { return node; }
    if (!Array.isArray(children)) { children = [children]; }
    children.forEach(function (c) {
      if (c === undefined || c === null || c === false) { return; }
      node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return node;
  }

  function clear(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
    return node;
  }

  var api = { el: el, append: append, clear: clear };

  root.SCTCC = root.SCTCC || {};
  root.SCTCC.dom = api;
})(typeof window !== 'undefined' ? window : globalThis);
