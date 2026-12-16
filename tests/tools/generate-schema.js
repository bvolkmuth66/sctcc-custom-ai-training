#!/usr/bin/env node
/*
 * Generates shared/schemas/client-intake.schema.json (JSON Schema 2020-12)
 * from apps/intake/intake-fields.js, so the documented schema can never
 * drift from the app.   node tests/tools/generate-schema.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const F = require('../../apps/intake/intake-fields.js');

const str = (max) => ({ type: 'string', maxLength: max });
const ITEM_ID = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,40}$' };

function fieldSchema(def) {
  const s = (() => {
    switch (def.type) {
      case 'date': return { type: ['string', 'null'], format: 'date' };
      case 'choice': return { enum: [''].concat(def.options.map((o) => o.value)) };
      case 'multi': return { type: 'array', uniqueItems: true, items: { enum: def.options.map((o) => o.value) } };
      case 'processRefs': return { type: 'array', uniqueItems: true, items: ITEM_ID };
      case 'stateful': return {
        type: 'object', additionalProperties: false, required: ['value', 'state'],
        properties: { value: str(F.maxFor(def)), state: { enum: ['', 'answered'].concat(def.states) } }
      };
      case 'count': return {
        type: 'object', additionalProperties: false, required: ['raw', 'kind', 'min', 'max'],
        properties: { raw: str(F.LIMITS.countRaw), kind: { enum: ['', 'exact', 'range', 'unknown'] },
          min: { type: ['integer', 'null'], minimum: 1, maximum: 10000 }, max: { type: ['integer', 'null'], minimum: 1, maximum: 10000 } }
      };
      case 'flagnote': return {
        type: 'object', additionalProperties: false, required: ['flag', 'note'],
        properties: { flag: { type: 'boolean' }, note: str(F.LIMITS.longtext) }
      };
      case 'repeat': {
        const props = { id: ITEM_ID, order: { type: 'integer', minimum: 1 } };
        def.fields.forEach((f) => { props[f.key] = fieldSchema(f); });
        return { type: 'array', maxItems: def.max, items: { type: 'object', additionalProperties: false, required: ['id', 'order'], properties: props } };
      }
      default: return str(F.maxFor(def));
    }
  })();
  if (def.label) { s.title = def.label; }
  return s;
}

function build() {
  const root = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://github.com/bvolkmuth66/sctcc-custom-ai-training/shared/schemas/client-intake.schema.json',
    title: 'SCTCC Client Training Intake record',
    description: 'Generated from apps/intake/intake-fields.js by tests/tools/generate-schema.js. Do not edit by hand.',
    type: 'object',
    additionalProperties: false,
    required: ['schemaVersion', 'recordType'],
    properties: {
      schemaVersion: { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$', const: F.SCHEMA_VERSION },
      recordType: { const: F.RECORD_TYPE },
      classification: { const: 'internal' },
      createdAt: { type: ['string', 'null'], format: 'date-time' },
      updatedAt: { type: ['string', 'null'], format: 'date-time' },
      revision: { type: 'integer', minimum: 0 },
      status: { enum: F.STATUS_OPTIONS.map((o) => o.value) },
      revisionHistory: {
        type: 'array', maxItems: 500,
        items: { type: 'object', additionalProperties: false, properties: {
          revision: { type: 'integer', minimum: 0 }, savedAt: { type: ['string', 'null'], format: 'date-time' },
          savedBy: str(F.LIMITS.text), note: str(F.LIMITS.revisionNote) } }
      }
    }
  };
  F.allTopFields().forEach((def) => {
    if (def.type === 'note') { return; }
    const parts = def.key.split('.');
    let node = root;
    parts.forEach((p, i) => {
      if (i === parts.length - 1) { node.properties[p] = fieldSchema(def); return; }
      if (!node.properties[p]) { node.properties[p] = { type: 'object', additionalProperties: false, properties: {} }; }
      node = node.properties[p];
    });
  });
  return root;
}

module.exports = { build };
if (require.main === module) {
  const out = path.join(__dirname, '..', '..', 'shared', 'schemas', 'client-intake.schema.json');
  fs.writeFileSync(out, JSON.stringify(build(), null, 2) + '\n');
  console.log('Wrote ' + out);
}
