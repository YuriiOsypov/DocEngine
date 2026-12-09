import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveSpokenAnswer } from './answer-resolver.js';

const allergyItems = [
  { id: 'none', label: 'None / Ninguna' },
  { id: 'peanuts', label: 'Peanuts / Maní' },
  { id: 'tree_nuts', label: 'Tree nuts / Frutos secos' },
  { id: 'latex', label: 'Latex' },
];

describe('answer-resolver', () => {
  it('resolves choice match to display label', () => {
    const result = resolveSpokenAnswer('peanuts', {
      schemaType: 'choice',
      items: allergyItems,
    });
    assert.equal(result.status, 'matched');
    assert.equal(result.value, 'Peanuts / Maní');
  });

  it('resolves multi list with several items', () => {
    const result = resolveSpokenAnswer('peanuts and tree nuts', {
      schemaType: 'list',
      multi: true,
      items: allergyItems,
    });
    assert.equal(result.status, 'matched');
    assert.deepEqual(result.value, ['Peanuts / Maní', 'Tree nuts / Frutos secos']);
  });

  it('handles negation with None option', () => {
    const result = resolveSpokenAnswer('no allergy', {
      schemaType: 'list',
      multi: true,
      items: allergyItems,
    });
    assert.equal(result.status, 'negation');
    assert.deepEqual(result.value, ['None / Ninguna']);
  });

  it('handles negation as empty when no None option', () => {
    const result = resolveSpokenAnswer('none', {
      schemaType: 'choice',
      items: [{ id: 'a', label: 'Alpha' }],
    });
    assert.equal(result.status, 'negation');
    assert.equal(result.value, '');
  });

  it('appends free text when allowManualEdit', () => {
    const result = resolveSpokenAnswer('peanuts and shellfish', {
      schemaType: 'list',
      multi: true,
      allowManualEdit: true,
      items: allergyItems,
    });
    assert.equal(result.status, 'mixed');
    assert.ok(Array.isArray(result.value));
    assert.ok((result.value as string[]).includes('Peanuts / Maní'));
    assert.ok((result.value as string[]).includes('shellfish'));
  });

  it('does not invent values when restricted', () => {
    const result = resolveSpokenAnswer('shellfish', {
      schemaType: 'choice',
      allowManualEdit: false,
      items: allergyItems,
    });
    assert.equal(result.status, 'unmatched');
    assert.equal(result.value, '');
  });

  it('resolves logical yes/no', () => {
    assert.equal(resolveSpokenAnswer('yes', { schemaType: 'logical' }).value, true);
    assert.equal(resolveSpokenAnswer('no', { schemaType: 'logical' }).value, false);
    assert.equal(resolveSpokenAnswer('sí', { schemaType: 'logical' }).value, true);
  });

  it('stores text answers as spoken string', () => {
    const result = resolveSpokenAnswer('penicillin rash last year', {
      schemaType: 'text',
    });
    assert.equal(result.status, 'matched');
    assert.equal(result.value, 'penicillin rash last year');
  });

  it('matches spoken minus N to refractive numeric options', () => {
    const cylItems = [
      { id: '0', label: '0' },
      { id: 'm025', label: '-0.25' },
      { id: 'm050', label: '-0.50' },
      { id: 'm100', label: '-1.00' },
      { id: 'm200', label: '-2.00' },
    ];

    assert.equal(
      resolveSpokenAnswer('minus 2', { schemaType: 'choice', items: cylItems }).value,
      '-2.00',
    );
    assert.equal(
      resolveSpokenAnswer('minus two', { schemaType: 'choice', items: cylItems }).value,
      '-2.00',
    );
    assert.equal(
      resolveSpokenAnswer('minus 0.25', { schemaType: 'choice', items: cylItems }).value,
      '-0.25',
    );
    assert.equal(
      resolveSpokenAnswer('zero', { schemaType: 'choice', items: cylItems }).value,
      '0',
    );
  });

  it('matches spoken minus/plus grades to symbol options', () => {
    const gradeItems = [
      { id: 'm', label: '-' },
      { id: 'p1', label: '+' },
      { id: 'p2', label: '++' },
      { id: 'p3', label: '+++' },
    ];

    assert.equal(
      resolveSpokenAnswer('minus', { schemaType: 'choice', items: gradeItems }).value,
      '-',
    );
    assert.equal(
      resolveSpokenAnswer('plus', { schemaType: 'choice', items: gradeItems }).value,
      '+',
    );
    assert.equal(
      resolveSpokenAnswer('plus plus', { schemaType: 'choice', items: gradeItems }).value,
      '++',
    );
    assert.equal(
      resolveSpokenAnswer('triple plus', { schemaType: 'choice', items: gradeItems }).value,
      '+++',
    );
    assert.equal(
      resolveSpokenAnswer('doble más', { schemaType: 'choice', items: gradeItems }).value,
      '++',
    );
  });

  it('matches spoken tree leaf paths', async () => {
    const { flattenTreeToAnswerItems } = await import('./tree-answer-items.js');
    const { ophthalmologyComplaintsTree } = await import(
      '../domain/ophthalmology/ophthalmology-complaints-tree.js'
    );
    const items = flattenTreeToAnswerItems(ophthalmologyComplaintsTree);

    const pain = resolveSpokenAnswer('pain in the eye', {
      schemaType: 'tree',
      items,
    });
    assert.equal(pain.status, 'matched');
    assert.deepEqual(pain.value, ['Pain in the eye']);

    const redness = resolveSpokenAnswer('redness', {
      schemaType: 'tree',
      items,
    });
    assert.equal(redness.status, 'matched');
    assert.deepEqual(redness.value, ['Redness']);

    const multi = resolveSpokenAnswer('redness and tearing', {
      schemaType: 'tree',
      multi: true,
      items,
    });
    assert.equal(multi.status, 'matched');
    assert.deepEqual(multi.value, ['Redness', 'Tearing']);
  });
});
