import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sanitizeFonts } from './sanitizeFonts.js';

describe('sanitizeFonts', () => {
  it('keeps known presets and drops families paths', () => {
    assert.deepEqual(
      sanitizeFonts({
        preset: 'dejavu',
        defaultFont: 'Body',
        families: {
          Evil: { normal: '/etc/passwd', bold: '/etc/passwd' },
        },
      }),
      { preset: 'dejavu', defaultFont: 'Body' },
    );
  });

  it('rejects unknown presets and non-objects', () => {
    assert.equal(sanitizeFonts({ preset: '../../../etc/passwd' }), undefined);
    assert.equal(sanitizeFonts({ families: { A: { normal: '/tmp/x' } } }), undefined);
    assert.equal(sanitizeFonts(null), undefined);
    assert.equal(sanitizeFonts('dejavu'), undefined);
  });
});
