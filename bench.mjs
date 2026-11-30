// Usage: node bench.mjs 1000
// Run after `npm run build:packages`.
import { generatePdfFromTemplate } from './packages/pdf-renderer/dist/index.js';

const tableId = 'bench_table';
const cols = ['sku', 'item', 'qty', 'price'];
const template = {
  kind: 'template',
  version: 1,
  time: Date.now(),
  fieldSchemas: {
    [tableId]: {
      type: 'table',
      name: 'Items',
      label: 'Items',
      columns: cols.map((c) => ({ key: c, label: c.toUpperCase(), name: c })),
      cellType: 'text',
    },
  },
  blocks: [
    {
      type: 'documentSection',
      data: {
        label: 'Order',
        name: 'Order',
        segments: [
          { type: 'text', content: 'Order lines' },
          { type: 'table', id: tableId },
        ],
        fieldValues: {},
      },
    },
  ],
};
const n = Number(process.argv[2]);
if (!Number.isFinite(n) || n < 1) {
  console.error('Usage: node bench.mjs <rowCount>');
  process.exit(1);
}
const document = {
  kind: 'field',
  version: 2,
  time: Date.now(),
  sections: {
    Order: {
      Items: Array.from({ length: n }, (_, i) => ({
        sku: 'SKU-' + i,
        item: 'Widget ' + i,
        qty: String((i % 9) + 1),
        price: (i * 1.25).toFixed(2),
      })),
    },
  },
};
const t = performance.now();
const pdf = await generatePdfFromTemplate({ template, document });
console.log(
  `${n} rows: ${Math.round(performance.now() - t)} ms, ${(pdf.length / 1024).toFixed(0)} KB`,
);
