import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateCatalogId,
  createCatalogProvider,
  hasCatalogEntries,
} from './catalog-provider.js';

describe('catalog provider mutations', () => {
  it('upserts and removes shared lists and trees', () => {
    const provider = createCatalogProvider();
    provider.upsertList('mood', {
      label: 'Mood',
      items: [{ id: 'ok', label: 'OK' }],
    });
    provider.upsertTree('activity', {
      label: 'Activity',
      tree: [{ label: 'Sport', children: [] }],
    });

    assert.equal(provider.getList('mood')?.label, 'Mood');
    assert.equal(provider.listCommonValueLists()[0].itemCount, 1);
    assert.equal(provider.getTree('activity')?.label, 'Activity');
    assert.ok(hasCatalogEntries(provider.getCatalogs()));

    assert.equal(provider.removeList('mood'), true);
    assert.equal(provider.getList('mood'), null);
    assert.equal(provider.removeTree('activity'), true);
    assert.equal(hasCatalogEntries(provider.getCatalogs()), false);
  });

  it('notifies subscribers on replace', () => {
    const provider = createCatalogProvider({
      lists: { a: { id: 'a', label: 'A', items: [] } },
    });
    let calls = 0;
    const unsubscribe = provider.subscribe(() => {
      calls += 1;
    });
    provider.replaceCatalogs({
      lists: { b: { id: 'b', label: 'B', items: [{ id: '1', label: 'One' }] } },
      trees: {},
    });
    assert.equal(calls, 1);
    assert.equal(provider.getList('a'), null);
    assert.equal(provider.getList('b')?.items?.[0]?.label, 'One');
    unsubscribe();
    provider.replaceCatalogs({});
    assert.equal(calls, 1);
  });

  it('allocateCatalogId avoids collisions', () => {
    assert.equal(allocateCatalogId('Mood Scale'), 'mood_scale');
    assert.equal(allocateCatalogId('Mood Scale', ['mood_scale']), 'mood_scale_2');
  });
});
