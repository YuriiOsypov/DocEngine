import { allocateCatalogId } from '../catalog/catalog-provider.js';
import { getSchemaItemsDesignerModal } from '../design/schema-items-designer-modal.js';
import { getPaletteIcon } from './palette-icons.js';
import { promptConfirm, promptForName } from './prompt-modal.js';

function escapeHtml(value: any) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ACTION_SVG_ATTRS =
  'xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const CATALOG_ACTION_ICONS = {
  edit: `<svg ${ACTION_SVG_ATTRS}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  rename: `<svg ${ACTION_SVG_ATTRS}><path d="M4 20h16"/><path d="m6 16 6-12 6 12"/><path d="M8 12h8"/></svg>`,
  delete: `<svg ${ACTION_SVG_ATTRS}><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
};

function iconTileHtml(type: 'list' | 'tree', label: string, action: string) {
  const icon = getPaletteIcon(type) ?? '';
  return `
    <button type="button" class="field-palette__item field-palette__catalog-create" data-action="${escapeHtml(action)}" title="${escapeHtml(label)}">
      <span class="field-palette__item-icon" aria-hidden="true">${icon}</span>
      <span class="field-palette__item-label">${escapeHtml(label)}</span>
    </button>
  `;
}

function catalogItemHtml(kind: 'list' | 'tree', id: string, entry: any) {
  const icon = getPaletteIcon(kind) ?? '';
  const label = entry?.label ?? id;
  const meta =
    kind === 'list'
      ? (() => {
          const count = Array.isArray(entry?.items) ? entry.items.length : 0;
          return `${count} option${count === 1 ? '' : 's'}${entry?.withCode ? ' · codes' : ''}`;
        })()
      : (() => {
          const roots = Array.isArray(entry?.tree) ? entry.tree.length : 0;
          return `${roots} root${roots === 1 ? '' : 's'}`;
        })();

  return `
    <li class="field-palette__catalog-item" data-kind="${kind}" data-id="${escapeHtml(id)}">
      <button type="button" class="field-palette__catalog-item-main" data-action="edit" title="Edit ${escapeHtml(label)}">
        <span class="field-palette__item-icon field-palette__catalog-item-icon" aria-hidden="true">${icon}</span>
        <span class="field-palette__catalog-item-text">
          <span class="field-palette__catalog-item-label">${escapeHtml(label)}</span>
          <span class="field-palette__catalog-item-meta">${escapeHtml(meta)}</span>
        </span>
      </button>
      <div class="field-palette__catalog-item-actions">
        <button type="button" class="field-palette__catalog-icon-btn" data-action="edit" title="Edit" aria-label="Edit">${CATALOG_ACTION_ICONS.edit}</button>
        <button type="button" class="field-palette__catalog-icon-btn" data-action="rename" title="Rename" aria-label="Rename">${CATALOG_ACTION_ICONS.rename}</button>
        <button type="button" class="field-palette__catalog-icon-btn field-palette__catalog-icon-btn--danger" data-action="delete" title="Delete" aria-label="Delete">${CATALOG_ACTION_ICONS.delete}</button>
      </div>
    </li>
  `;
}

/**
 * Source → Catalog tab: manage shared value lists and trees for this template.
 *
 * @param {HTMLElement} host
 * @param {{
 *   getCatalogs: () => { lists?: Record<string, any>, trees?: Record<string, any> },
 *   onChange: (catalogs: { lists: Record<string, any>, trees: Record<string, any> }) => void,
 * }} options
 */
export function mountCatalogPanel(host: HTMLElement, options: any) {
  host.classList.add('field-palette__catalog-panel');
  host.innerHTML = `
    <div class="field-palette__catalog-body field-palette__body" data-role="catalog-body"></div>
  `;

  const body = host.querySelector('[data-role="catalog-body"]') as HTMLElement;

  function readCatalogs() {
    const catalogs = options.getCatalogs?.() ?? {};
    return {
      lists: { ...(catalogs.lists ?? {}) },
      trees: { ...(catalogs.trees ?? {}) },
    };
  }

  function commit(catalogs: any) {
    options.onChange?.(catalogs);
    refresh();
  }

  function refresh() {
    const catalogs = readCatalogs();
    const listEntries = Object.entries(catalogs.lists) as Array<[string, any]>;
    const treeEntries = Object.entries(catalogs.trees) as Array<[string, any]>;
    const parts: string[] = [];

    parts.push(`
      <div class="field-palette__group field-palette__catalog-create-group">
        <div class="field-palette__group-title">Create</div>
        ${iconTileHtml('list', 'List', 'add-list')}
        ${iconTileHtml('tree', 'Tree', 'add-tree')}
      </div>
    `);

    if (!listEntries.length && !treeEntries.length) {
      parts.push(`
        <p class="field-palette__catalog-empty">
          No shared catalogs yet. Create a list or tree, then bind Choice / List / Tree fields to it from Properties.
        </p>
      `);
      body.innerHTML = parts.join('');
      return;
    }

    if (listEntries.length) {
      parts.push(`<div class="field-palette__group-title">Value lists</div>`);
      parts.push('<ul class="field-palette__catalog-list">');
      for (const [id, entry] of listEntries) {
        parts.push(catalogItemHtml('list', id, entry));
      }
      parts.push('</ul>');
    }

    if (treeEntries.length) {
      parts.push(`<div class="field-palette__group-title">Trees</div>`);
      parts.push('<ul class="field-palette__catalog-list">');
      for (const [id, entry] of treeEntries) {
        parts.push(catalogItemHtml('tree', id, entry));
      }
      parts.push('</ul>');
    }

    body.innerHTML = parts.join('');
  }

  async function editList(id: string) {
    const catalogs = readCatalogs();
    const entry = catalogs.lists[id];
    if (!entry) return;
    try {
      const result: any = await getSchemaItemsDesignerModal().open({
        mode: 'list',
        items: entry.items ?? [],
      });
      catalogs.lists[id] = {
        ...entry,
        id,
        items: result?.items ?? [],
      };
      commit(catalogs);
    } catch {
      // cancelled
    }
  }

  async function editTree(id: string) {
    const catalogs = readCatalogs();
    const entry = catalogs.trees[id];
    if (!entry) return;
    try {
      const result: any = await getSchemaItemsDesignerModal().open({
        mode: 'tree',
        tree: entry.tree ?? [],
      });
      catalogs.trees[id] = {
        ...entry,
        id,
        tree: result?.tree ?? [],
      };
      commit(catalogs);
    } catch {
      // cancelled
    }
  }

  async function addList() {
    const label = await promptForName({
      title: 'New value list',
      label: 'List name',
      placeholder: 'e.g. Mood rating',
      confirmLabel: 'Create',
    });
    if (!label) return;
    const catalogs = readCatalogs();
    const id = allocateCatalogId(label, [
      ...Object.keys(catalogs.lists),
      ...Object.keys(catalogs.trees),
    ]);
    catalogs.lists[id] = { id, label, items: [] };
    commit(catalogs);
    await editList(id);
  }

  async function addTree() {
    const label = await promptForName({
      title: 'New tree catalog',
      label: 'Tree name',
      placeholder: 'e.g. Activity types',
      confirmLabel: 'Create',
    });
    if (!label) return;
    const catalogs = readCatalogs();
    const id = allocateCatalogId(label, [
      ...Object.keys(catalogs.lists),
      ...Object.keys(catalogs.trees),
    ]);
    catalogs.trees[id] = { id, label, tree: [] };
    commit(catalogs);
    await editTree(id);
  }

  body.addEventListener('click', async (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest?.('[data-action]') as HTMLElement | null;
    if (!button) return;

    const action = button.dataset.action ?? '';
    if (action === 'add-list') {
      await addList();
      return;
    }
    if (action === 'add-tree') {
      await addTree();
      return;
    }

    const row = button.closest('.field-palette__catalog-item') as HTMLElement | null;
    if (!row) return;

    const id = row.dataset.id ?? '';
    const kind = row.dataset.kind ?? '';
    if (!id || !kind) return;

    if (action === 'edit') {
      if (kind === 'list') await editList(id);
      else await editTree(id);
      return;
    }

    if (action === 'rename') {
      const catalogs = readCatalogs();
      const entry = kind === 'list' ? catalogs.lists[id] : catalogs.trees[id];
      if (!entry) return;
      const label = await promptForName({
        title: 'Rename catalog',
        label: 'Name',
        initialValue: entry.label ?? id,
        confirmLabel: 'Save',
      });
      if (!label) return;
      entry.label = label;
      commit(catalogs);
      return;
    }

    if (action === 'delete') {
      const catalogs = readCatalogs();
      const entry = kind === 'list' ? catalogs.lists[id] : catalogs.trees[id];
      const name = entry?.label ?? id;
      const ok = await promptConfirm({
        title: 'Delete catalog',
        message: `Delete shared catalog “${name}”? Fields that use it will keep the reference until you pick another list.`,
        confirmLabel: 'Delete',
      });
      if (!ok) return;
      if (kind === 'list') delete catalogs.lists[id];
      else delete catalogs.trees[id];
      commit(catalogs);
    }
  });

  refresh();

  return { refresh };
}
