import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildLabelMatchCandidates,
  matchSpokenFieldLabel,
} from './label-matcher.js';

describe('label-matcher', () => {
  const candidates = [
    { fieldId: 'allergies', label: 'Allergies / Alergias' },
    { fieldId: 'child_name', label: 'Child name', name: 'Child name' },
    { fieldId: 'cooperation', label: 'Cooperation / cooperación' },
  ];

  it('matches English field label', () => {
    const hit = matchSpokenFieldLabel('Allergy', candidates);
    assert.ok(hit);
    assert.equal(hit!.fieldId, 'allergies');
    assert.ok(hit!.score >= 0.55);
  });

  it('matches Spanish side of bilingual label', () => {
    const hit = matchSpokenFieldLabel('alergias', candidates);
    assert.ok(hit);
    assert.equal(hit!.fieldId, 'allergies');
  });

  it('matches accented Spanish', () => {
    const hit = matchSpokenFieldLabel('cooperacion', candidates);
    assert.ok(hit);
    assert.equal(hit!.fieldId, 'cooperation');
  });

  it('returns null below threshold', () => {
    const hit = matchSpokenFieldLabel('completely unrelated phrase', candidates);
    assert.equal(hit, null);
  });

  it('builds candidates from tokens and schemas', () => {
    const token = {
      dataset: { fieldId: 'allergies', placeholder: 'Allergies' },
    } as any;
    const built = buildLabelMatchCandidates([token], {
      allergies: { label: 'Allergies / Alergias', name: 'Allergies' },
    });
    assert.equal(built.length, 1);
    assert.equal(built[0].fieldId, 'allergies');
    assert.match(built[0].label, /Allergies/);
  });
});
