import { buildPath } from '../fields/tree.js';
import type { AnswerResolverItem } from './answer-resolver.js';

/**
 * Flatten a catalog/schema tree into leaf answer items.
 * Stored labels match the tree picker path format (`buildPath` / space-joined).
 */
export function flattenTreeToAnswerItems(
  tree: unknown,
  ancestors: string[] = [],
): AnswerResolverItem[] {
  const items: AnswerResolverItem[] = [];

  for (const node of (Array.isArray(tree) ? tree : []) as any[]) {
    if (!node) continue;
    const label = String(node.label ?? '').trim();
    if (!label) continue;
    const children = Array.isArray(node.children) ? node.children : [];
    if (children.length > 0) {
      items.push(...flattenTreeToAnswerItems(children, [...ancestors, label]));
      continue;
    }

    const path = buildPath(ancestors, node);
    const aliases = new Set<string>();
    aliases.add(label);
    if (ancestors.length) {
      // Help match shorter spoken forms of nested leaves.
      aliases.add(`${ancestors[ancestors.length - 1]} ${label}`);
    }
    aliases.delete(path);

    items.push({
      id: String(node.id ?? path),
      label: path,
      aliases: [...aliases],
    });
  }

  return items;
}
