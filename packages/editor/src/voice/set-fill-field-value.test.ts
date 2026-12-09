import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { parseHTML } from 'linkedom';

let createFieldToken: any;
let readTokenValue: any;
let setFillFieldValue: any;
let FILL_FIELD_FOCUSED_CLASS: any;

before(async () => {
  const { window } = parseHTML('<!DOCTYPE html><html><body></body></html>');
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Node = window.Node;
  globalThis.CSS = {
    escape: (value: string) =>
      String(value).replace(/[^a-zA-Z0-9_\u00A0-\uFFFF-]/g, (ch) => `\\${ch}`),
  } as any;

  const inline = await import('../fields/inline-fields.js');
  createFieldToken = inline.createFieldToken;
  readTokenValue = inline.readTokenValue;

  const focus = await import('../fields/fill-field-focus.js');
  FILL_FIELD_FOCUSED_CLASS = focus.FILL_FIELD_FOCUSED_CLASS;

  const setValue = await import('./set-fill-field-value.js');
  setFillFieldValue = setValue.setFillFieldValue;
});

describe('setFillFieldValue', () => {
  it('writes choice string onto token data-value', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    const token = createFieldToken('allergies', '', 'Allergies');
    holder.appendChild(token);

    const result = setFillFieldValue({
      holder,
      fieldId: 'allergies',
      value: 'Peanuts',
      getFieldSchemas: {
        allergies: { type: 'choice', label: 'Allergies' },
      },
      advance: false,
    });

    assert.equal(result.ok, true);
    assert.equal(readTokenValue(token), 'Peanuts');
    assert.equal(token.classList.contains(FILL_FIELD_FOCUSED_CLASS), true);
  });

  it('writes list array onto token', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    const token = createFieldToken('allergies', [], 'Allergies');
    holder.appendChild(token);

    const result = setFillFieldValue({
      holder,
      fieldId: 'allergies',
      value: ['Peanuts', 'Latex'],
      getFieldSchemas: {
        allergies: { type: 'list', label: 'Allergies', multi: true },
      },
      advance: false,
    });

    assert.equal(result.ok, true);
    assert.deepEqual(readTokenValue(token), ['Peanuts', 'Latex']);
  });

  it('advances focus to the next editable field', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    const a = createFieldToken('a', '', 'A');
    const b = createFieldToken('b', '', 'B');
    holder.append(a, b);

    const schemas = {
      a: { type: 'text', label: 'A' },
      b: { type: 'text', label: 'B' },
    };

    const result = setFillFieldValue({
      holder,
      fieldId: 'a',
      value: 'hello',
      getFieldSchemas: schemas,
      advance: true,
    });

    assert.equal(result.ok, true);
    assert.equal(result.nextToken, b);
    assert.equal(b.classList.contains(FILL_FIELD_FOCUSED_CLASS), true);
  });
});
