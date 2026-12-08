function countTreeNodes(nodes: any) {
  let count = 0;
  for (const node of nodes ?? []) {
    count += 1;
    if (node.children?.length) count += countTreeNodes(node.children);
  }
  return count;
}

function cloneCatalogsInput(catalogs: any = {}) {
  return JSON.parse(
    JSON.stringify({
      lists: catalogs?.lists ?? {},
      trees: catalogs?.trees ?? {},
    }),
  );
}

function hasCatalogEntries(catalogs: any) {
  const lists = catalogs?.lists ?? {};
  const trees = catalogs?.trees ?? {};
  return Object.keys(lists).length > 0 || Object.keys(trees).length > 0;
}

/**
 * @param {{ lists?: Record<string, { id?: string, label?: string, items?: unknown[], withCode?: boolean }>, trees?: Record<string, { id?: string, label?: string, tree?: unknown[] }> }} catalogs
 */
export function createCatalogProvider(catalogs: any = {}) {
  let lists: Record<string, any> = { ...(catalogs.lists ?? {}) };
  let trees: Record<string, any> = { ...(catalogs.trees ?? {}) };
  const listeners = new Set<() => void>();

  function notify() {
    for (const listener of listeners) {
      try {
        listener();
      } catch (err) {
        console.warn('catalog provider listener failed', err);
      }
    }
  }

  function getList(id: any) {
    if (!id) return null;
    return lists[id] ?? null;
  }

  function getTree(id: any) {
    if (!id) return null;
    return trees[id] ?? null;
  }

  return {
    getList,
    getTree,

    listIds() {
      return {
        lists: Object.keys(lists),
        trees: Object.keys(trees),
      };
    },

    listCommonValueLists() {
      return Object.entries(lists).map(([id, entry]: [any, any]) => ({
        id: entry.id ?? id,
        label: entry.label ?? id,
        itemCount: entry.items?.length ?? 0,
        withCode: entry.withCode ?? false,
      }));
    },

    listCommonValueTrees() {
      return Object.entries(trees).map(([id, entry]: [any, any]) => ({
        id: entry.id ?? id,
        label: entry.label ?? id,
        nodeCount: countTreeNodes(entry.tree),
        rootLabels: (entry.tree ?? []).map((node: any) => node.label),
      }));
    },

    resolveSchemaItems(schema: any) {
      if (!schema) return [];
      if (schema.commonListId) {
        const list = getList(schema.commonListId);
        if (!list) {
          console.warn(`Unknown commonListId: ${schema.commonListId}`);
          return [];
        }
        return list.items ?? [];
      }
      return schema.items ?? [];
    },

    resolveSchemaWithCode(schema: any) {
      if (!schema) return false;
      if (schema.commonListId) {
        const list = getList(schema.commonListId);
        return list?.withCode ?? false;
      }
      return schema.withCode ?? false;
    },

    resolveSchemaTree(schema: any) {
      if (!schema) return [];
      if (schema.commonTreeId) {
        const entry = getTree(schema.commonTreeId);
        if (!entry) {
          console.warn(`Unknown commonTreeId: ${schema.commonTreeId}`);
          return [];
        }
        return entry.tree ?? [];
      }
      return schema.tree ?? [];
    },

    getCatalogs() {
      return cloneCatalogsInput({ lists, trees });
    },

    replaceCatalogs(next: any = {}) {
      const cloned = cloneCatalogsInput(next);
      lists = cloned.lists;
      trees = cloned.trees;
      notify();
    },

    upsertList(id: any, entry: any) {
      if (!id) throw new Error('Catalog list id is required');
      lists = {
        ...lists,
        [id]: {
          id,
          label: entry?.label ?? id,
          items: Array.isArray(entry?.items) ? entry.items : [],
          ...(entry?.withCode ? { withCode: true } : {}),
        },
      };
      notify();
    },

    upsertTree(id: any, entry: any) {
      if (!id) throw new Error('Catalog tree id is required');
      trees = {
        ...trees,
        [id]: {
          id,
          label: entry?.label ?? id,
          tree: Array.isArray(entry?.tree) ? entry.tree : [],
        },
      };
      notify();
    },

    removeList(id: any) {
      if (!id || !lists[id]) return false;
      const next = { ...lists };
      delete next[id];
      lists = next;
      notify();
      return true;
    },

    removeTree(id: any) {
      if (!id || !trees[id]) return false;
      const next = { ...trees };
      delete next[id];
      trees = next;
      notify();
      return true;
    },

    subscribe(listener: any) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export { cloneCatalogsInput, hasCatalogEntries };

/**
 * Build a unique catalog id from a label.
 * @param {string} label
 * @param {Iterable<string>} existingIds
 */
export function allocateCatalogId(label: any, existingIds: any = []) {
  const taken = new Set(existingIds ?? []);
  const base =
    String(label ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'catalog';
  let id = base;
  let n = 2;
  while (taken.has(id)) {
    id = `${base}_${n++}`;
  }
  return id;
}
