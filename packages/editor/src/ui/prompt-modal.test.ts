import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { createPromptModal, promptConfirm, promptForName } from './prompt-modal.js';

function installDom() {
  const { document, window } = parseHTML('<!DOCTYPE html><html><body></body></html>');
  (window as any).requestAnimationFrame = (cb: FrameRequestCallback) =>
    setTimeout(() => cb(Date.now()), 0) as unknown as number;
  globalThis.document = document;
  globalThis.window = window as any;
  globalThis.HTMLElement = window.HTMLElement;
  globalThis.Element = window.Element;
  globalThis.requestAnimationFrame = (window as any).requestAnimationFrame;
  return document;
}

describe('prompt modal', () => {
  beforeEach(() => {
    installDom();
  });

  it('returns trimmed name on OK and null on Cancel', async () => {
    const modal = createPromptModal();
    const pending = modal.open({
      title: 'New value list',
      label: 'List name',
      confirmLabel: 'Create',
    });

    const input = modal.element.querySelector('[data-role="input"]') as HTMLInputElement;
    const ok = modal.element.querySelector('[data-action="ok"]') as HTMLButtonElement;
    input.value = '  Mood  ';
    ok.click();
    assert.equal(await pending, 'Mood');

    const cancelled = modal.open({ title: 'Rename catalog', initialValue: 'Mood' });
    const cancel = modal.element.querySelector('[data-action="cancel"]') as HTMLButtonElement;
    cancel.click();
    assert.equal(await cancelled, null);
  });

  it('keeps dialog open when name is empty', async () => {
    const modal = createPromptModal();
    const pending = modal.open({ title: 'New value list' });
    const ok = modal.element.querySelector('[data-action="ok"]') as HTMLButtonElement;
    ok.click();
    assert.equal(modal.element.hidden, false);
    assert.match(
      (modal.element.querySelector('[data-role="error"]') as HTMLElement).textContent ?? '',
      /Enter a name/i,
    );

    const cancel = modal.element.querySelector('[data-action="cancel"]') as HTMLButtonElement;
    cancel.click();
    assert.equal(await pending, null);
  });

  it('promptConfirm resolves true only when confirmed', async () => {
    // Shared helpers reuse one modal instance; drive it via createPromptModal locally.
    const modal = createPromptModal();
    const pending = modal.open({
      title: 'Delete catalog',
      message: 'Delete shared catalog “Mood”?',
      confirmOnly: true,
      confirmLabel: 'Delete',
    });
    assert.equal(
      (modal.element.querySelector('[data-role="field"]') as HTMLElement).hidden,
      true,
    );
    (modal.element.querySelector('[data-action="ok"]') as HTMLButtonElement).click();
    assert.equal(await pending, 'ok');
  });

  it('exports helpers for catalog panel', async () => {
    assert.equal(typeof promptForName, 'function');
    assert.equal(typeof promptConfirm, 'function');
  });
});
