import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { parseHTML } from 'linkedom';

let createFieldToken: any;
let readTokenValue: any;
let createVoiceFillController: any;
let createStubSpeechAdapter: any;
let setFillFieldFocus: any;

before(async () => {
  const { window } = parseHTML('<!DOCTYPE html><html><body></body></html>');
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Node = window.Node;
  globalThis.Range = window.Range;
  globalThis.CSS = {
    escape: (value: string) =>
      String(value).replace(/[^a-zA-Z0-9_\u00A0-\uFFFF-]/g, (ch) => `\\${ch}`),
  } as any;

  if (!window.getSelection) {
    const win = window as any;
    win._testSelection = null;
    window.getSelection = () => {
      if (!win._testSelection) {
        win._testSelection = {
          _ranges: [],
          get rangeCount() {
            return this._ranges.length;
          },
          removeAllRanges() {
            this._ranges = [];
          },
          addRange(range: any) {
            this._ranges = [range];
          },
          getRangeAt(index: any) {
            return this._ranges[index];
          },
        };
      }
      return win._testSelection;
    };
  }

  const inline = await import('../fields/inline-fields.js');
  createFieldToken = inline.createFieldToken;
  readTokenValue = inline.readTokenValue;

  await import('../fields/handlers/builtins.js');

  const controllerMod = await import('./voice-fill-controller.js');
  createVoiceFillController = controllerMod.createVoiceFillController;

  const focus = await import('../fields/fill-field-focus.js');
  setFillFieldFocus = focus.setFillFieldFocus;

  const stt = await import('./speech-to-text.js');
  createStubSpeechAdapter = stt.createStubSpeechAdapter;
});

describe('voice-fill-controller', () => {
  it('navigates by spoken label then auto-commits the answer', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);

    const allergies = createFieldToken('allergies', [], 'Allergies');
    const notes = createFieldToken('notes', '', 'Notes');
    holder.append(allergies, notes);

    const schemas = {
      allergies: {
        type: 'list',
        label: 'Allergies / Alergias',
        multi: true,
        items: [
          { id: 'none', label: 'None / Ninguna' },
          { id: 'peanuts', label: 'Peanuts' },
        ],
      },
      notes: { type: 'text', label: 'Notes' },
    };

    const speech = createStubSpeechAdapter();
    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => schemas,
      speechAdapter: speech,
    });

    controller.openPanel();
    assert.equal(controller.getPhase(), 'listeningNavigate');

    controller.ingestTranscript('Allergy');
    assert.equal(controller.getPhase(), 'listeningAnswer');
    assert.equal(controller.getSnapshot().focusedFieldId, 'allergies');

    controller.ingestTranscript('no allergy');
    // Multi-list stays on the same field so more values can be added.
    assert.equal(controller.getPhase(), 'listeningAnswer');
    assert.equal(controller.getSnapshot().focusedFieldId, 'allergies');
    assert.deepEqual(readTokenValue(allergies), ['None / Ninguna']);

    controller.destroy();
  });

  it('exposes available options and advances after choice populate', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);

    const level1 = createFieldToken('level1', '', 'Level');
    const level2 = createFieldToken('level2', '', 'Level');
    holder.append(level1, level2);

    const items = [
      { id: 'ind', label: 'Ind' },
      { id: 'dep', label: 'Dep.' },
      { id: 'mod', label: 'Mod A' },
    ];
    const schemas = {
      level1: { type: 'choice', label: 'Level of Assistance', items },
      level2: { type: 'choice', label: 'Level of Assistance', items },
    };

    const speech = createStubSpeechAdapter();
    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => schemas,
      speechAdapter: speech,
    });

    controller.openPanel();
    controller.selectQuestion('level1', level1);
    const snap = controller.getSnapshot();
    assert.equal(snap.focusedOptions.length, 3);
    assert.equal(snap.focusedMulti, false);
    assert.ok(snap.focusedOptions.some((o: any) => o.label === 'Dep.'));

    controller.ingestTranscript('Dep.');
    assert.equal(readTokenValue(level1), 'Dep.');
    assert.equal(controller.getSnapshot().focusedFieldId, 'level2');
    assert.equal(controller.getPhase(), 'listeningAnswer');

    controller.destroy();
  });

  it('toggles multiple values by mouse on multi list fields', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);

    const level = createFieldToken('level', [], 'Level');
    holder.appendChild(level);

    const items = [
      { id: 'ind', label: 'Ind' },
      { id: 'min', label: 'Min A' },
      { id: 'mod', label: 'Mod A' },
    ];
    const schemas = {
      level: { type: 'list', label: 'Level', multi: true, items },
    };

    const speech = createStubSpeechAdapter();
    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => schemas,
      speechAdapter: speech,
    });

    controller.openPanel();
    controller.selectQuestion('level', level);
    assert.equal(controller.getSnapshot().focusedMulti, true);

    controller.selectOption('Min A');
    assert.deepEqual(readTokenValue(level), ['Min A']);
    assert.equal(controller.getSnapshot().focusedFieldId, 'level');
    assert.ok(
      controller.getSnapshot().focusedOptions.find((o: any) => o.label === 'Min A')?.selected,
    );

    controller.selectOption('Mod A');
    assert.deepEqual(readTokenValue(level), ['Min A', 'Mod A']);

    controller.selectOption('Min A');
    assert.deepEqual(readTokenValue(level), ['Mod A']);

    controller.destroy();
  });

  it('selects field from canvas without opening a dialog path', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    const allergies = createFieldToken('allergies', [], 'Allergies');
    holder.appendChild(allergies);

    const speech = createStubSpeechAdapter();
    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => ({
        allergies: {
          type: 'list',
          label: 'Allergies',
          items: [{ id: 'none', label: 'None' }],
        },
      }),
      speechAdapter: speech,
    });

    controller.openPanel();
    controller.selectQuestion('allergies', allergies);
    assert.equal(controller.getPhase(), 'listeningAnswer');
    assert.equal(controller.getSnapshot().focusedFieldId, 'allergies');
    controller.destroy();
  });

  it('adopts the currently focused canvas field when Voice turns on', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    const school = createFieldToken('school', '', 'School and current grade');
    holder.appendChild(school);
    setFillFieldFocus(school, holder);

    const speech = createStubSpeechAdapter();
    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => ({
        school: { type: 'text', label: 'School and current grade' },
      }),
      speechAdapter: speech,
    });

    controller.openPanel();
    assert.equal(controller.getPhase(), 'listeningAnswer');
    assert.equal(controller.getSnapshot().focusedFieldId, 'school');
    assert.match(
      String(controller.getSnapshot().statusMessage || ''),
      /School and current grade/i,
    );
    controller.destroy();
  });

  it('reports unsupported when speech adapter is unsupported', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    holder.appendChild(createFieldToken('notes', '', 'Notes'));

    const speech = createStubSpeechAdapter();
    speech.setSupported(false);

    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => ({ notes: { type: 'text', label: 'Notes' } }),
      speechAdapter: speech,
    });

    controller.openPanel();
    assert.equal(controller.getPhase(), 'unsupported');
    controller.destroy();
  });

  it('fills tree fields from spoken leaf paths and shows options', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    const complaints = createFieldToken('complaints', [], 'Complaints');
    holder.appendChild(complaints);
    setFillFieldFocus(complaints, holder);

    const tree = [
      {
        id: 'pain',
        label: 'Pain',
        children: [
          { id: 'pain-eye', label: 'in the eye' },
          { id: 'pain-brow', label: 'around the eye' },
        ],
      },
      { id: 'redness', label: 'Redness' },
      { id: 'tearing', label: 'Tearing' },
    ];

    const speech = createStubSpeechAdapter();
    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => ({
        complaints: { type: 'tree', label: 'Complaints', tree },
      }),
      speechAdapter: speech,
    });

    controller.openPanel();
    assert.equal(controller.getPhase(), 'listeningAnswer');
    assert.equal(controller.getSnapshot().focusedSchemaType, 'tree');
    assert.ok(
      controller
        .getSnapshot()
        .focusedOptions.some((o: any) => o.label === 'Pain in the eye'),
    );

    controller.ingestTranscript('pain in the eye', true);
    assert.deepEqual(readTokenValue(complaints), ['Pain in the eye']);
    assert.equal(controller.getSnapshot().focusedFieldId, 'complaints');

    controller.selectOption('Redness');
    assert.deepEqual(readTokenValue(complaints), ['Pain in the eye', 'Redness']);

    controller.destroy();
  });

  it('suspends the mic and ignores speech until resumed', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    const notes = createFieldToken('notes', '', 'Notes');
    holder.appendChild(notes);
    setFillFieldFocus(notes, holder);

    const speech = createStubSpeechAdapter();
    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => ({ notes: { type: 'text', label: 'Notes' } }),
      speechAdapter: speech,
    });

    controller.openPanel();
    assert.equal(controller.getSnapshot().focusedFieldId, 'notes');
    assert.equal(controller.getSnapshot().suspended, false);
    assert.equal(speech.isListening(), true);

    assert.equal(controller.suspend(), true);
    assert.equal(controller.getSnapshot().suspended, true);
    assert.equal(speech.isListening(), false);
    assert.equal(controller.getSnapshot().focusedFieldId, 'notes');

    speech.emit({ transcript: 'should be ignored', isFinal: true });
    assert.equal(readTokenValue(notes), '');

    assert.equal(controller.resume(), true);
    assert.equal(controller.getSnapshot().suspended, false);
    assert.equal(speech.isListening(), true);
    assert.equal(controller.getSnapshot().focusedFieldId, 'notes');

    controller.destroy();
  });

  it('changes speech language and restarts listening', () => {
    const holder = document.createElement('div');
    holder.className = 'editor-holder';
    document.body.appendChild(holder);
    holder.appendChild(createFieldToken('notes', '', 'Notes'));

    const speech = createStubSpeechAdapter();
    const startCalls: string[] = [];
    const originalStart = speech.start.bind(speech);
    speech.start = (opts: any = {}) => {
      startCalls.push(String(opts.lang || ''));
      originalStart(opts);
    };

    const controller = createVoiceFillController({
      holder,
      getFieldSchemas: () => ({ notes: { type: 'text', label: 'Notes' } }),
      speechAdapter: speech,
      lang: 'en-US',
    });

    controller.openPanel();
    assert.equal(controller.getLanguage(), 'en-US');
    assert.equal(startCalls.at(-1), 'en-US');

    assert.equal(controller.setLanguage('es-ES'), true);
    assert.equal(controller.getLanguage(), 'es-ES');
    assert.equal(controller.getSnapshot().lang, 'es-ES');
    assert.equal(startCalls.at(-1), 'es-ES');
    assert.equal(controller.setLanguage('xx-XX'), false);

    controller.destroy();
  });
});
