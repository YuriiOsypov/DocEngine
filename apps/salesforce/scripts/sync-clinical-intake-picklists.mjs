import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const sfRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fieldsDir = path.join(
  sfRoot,
  'force-app/main/default/objects/Clinical_Intake__c/fields',
);

const catalogPaths = [
  path.join(root, 'Intake_form_2.catalogs.json'),
  path.join(
    process.env.USERPROFILE || '',
    '.cursor/projects/d-projects-Cursor-docEngine/attachments/8f0f3f57-aa09-4236-8263-295ab61b67bc/Intake_form_2_2.json',
  ),
];

function loadCatalogs() {
  const lists = {};
  for (const p of catalogPaths) {
    if (!fs.existsSync(p)) continue;
    const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
    const src = doc.catalogs?.lists || {};
    for (const [id, list] of Object.entries(src)) {
      if (!lists[id] && list?.items?.length) lists[id] = list;
    }
  }
  return lists;
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** SF picklist API names cannot use some punctuation; keep label bilingual. */
function apiValue(label) {
  return String(label || '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function picklistValuesXml(items) {
  return items
    .map((item) => {
      const label = item.label || item.value || item.id;
      const fullName = apiValue(item.value || item.label || item.id);
      return `            <value>
                <fullName>${escapeXml(fullName)}</fullName>
                <default>false</default>
                <label>${escapeXml(label)}</label>
            </value>`;
    })
    .join('\n');
}

function writePicklistField({ fullName, label, description, items }) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>${fullName}</fullName>
    <description>${escapeXml(description || label)}</description>
    <label>${escapeXml(label)}</label>
    <required>false</required>
    <type>Picklist</type>
    <valueSet>
        <restricted>false</restricted>
        <valueSetDefinition>
            <sorted>false</sorted>
${picklistValuesXml(items)}
        </valueSetDefinition>
    </valueSet>
</CustomField>
`;
  fs.writeFileSync(path.join(fieldsDir, `${fullName}.field-meta.xml`), xml);
}

const lists = loadCatalogs();
const required = [
  'assistance_level',
  'emotional_rating',
  'frequency',
  'verbal_outbursts',
  'physical_aggression',
  'spillage',
];
for (const id of required) {
  if (!lists[id]?.items?.length) {
    throw new Error(`Missing catalog list: ${id}`);
  }
}

// Intensity is still a manual template list (not shared catalog yet)
const intensityItems = [
  { id: 'item_1', label: 'mild/leve', value: 'mild/leve' },
  { id: 'item_2', label: 'moderate/moderado', value: 'moderate/moderado' },
  { id: 'item_3', label: 'severe/severo', value: 'severe/severo' },
];

const assistance = lists.assistance_level.items;
const rating = lists.emotional_rating.items;
const frequency = lists.frequency.items;
const verbal = lists.verbal_outbursts.items;
const physical = lists.physical_aggression.items;
const spillage = lists.spillage.items;

for (const file of fs.readdirSync(fieldsDir)) {
  if (!file.endsWith('.field-meta.xml')) continue;
  const xml = fs.readFileSync(path.join(fieldsDir, file), 'utf8');
  if (!xml.includes('<type>Picklist</type>')) continue;
  const fullName = file.replace('.field-meta.xml', '');

  let items = null;
  let label = null;
  let description = null;

  if (
    fullName.startsWith('Undressing_') ||
    fullName.startsWith('Dressing_') ||
    fullName.startsWith('Fasteners_') ||
    fullName.startsWith('Toileting_') ||
    fullName.startsWith('Hygiene_') ||
    (fullName.startsWith('Feeding_') && fullName.endsWith('_Level__c'))
  ) {
    items = assistance;
  } else if (fullName.startsWith('Feeding_') && fullName.endsWith('_Spillage__c')) {
    items = spillage;
  } else if (fullName.startsWith('Emotional_')) {
    items = rating;
  } else if (fullName === 'Tantrum_Frequency__c') {
    items = frequency;
    label = 'Tantrum Frequency';
  } else if (fullName === 'Tantrum_Intensity__c') {
    items = intensityItems;
    label = 'Tantrum Intensity';
  } else if (fullName === 'Aggression_Verbally__c') {
    items = verbal;
    label = 'Aggression Verbally';
  } else if (fullName === 'Aggression_Physically__c') {
    items = physical;
    label = 'Aggression Physically';
  }

  if (!items) continue;

  if (!label) {
    const m = xml.match(/<label>([\s\S]*?)<\/label>/);
    label = m ? m[1].replace(/&amp;/g, '&') : fullName;
  }
  const dm = xml.match(/<description>([\s\S]*?)<\/description>/);
  description = dm ? dm[1].replace(/&amp;/g, '&') : label;

  writePicklistField({ fullName, label, description, items });
  console.log(`Updated ${fullName} (${items.length} values)`);
}

const valueMaps = {
  assistance_level: Object.fromEntries(
    assistance.map((i) => [i.id, apiValue(i.value || i.label)]),
  ),
  emotional_rating: Object.fromEntries(
    rating.map((i) => [i.id, apiValue(i.value || i.label)]),
  ),
  frequency: Object.fromEntries(
    frequency.map((i) => [i.id, apiValue(i.value || i.label)]),
  ),
  verbal_outbursts: Object.fromEntries(
    verbal.map((i) => [i.id, apiValue(i.value || i.label)]),
  ),
  physical_aggression: Object.fromEntries(
    physical.map((i) => [i.id, apiValue(i.value || i.label)]),
  ),
  spillage: Object.fromEntries(
    spillage.map((i) => [i.id, apiValue(i.value || i.label || i.id)]),
  ),
  intensity: Object.fromEntries(
    intensityItems.map((i) => [i.id, apiValue(i.value || i.label)]),
  ),
};

const mapPath = path.join(sfRoot, 'Clinical_Intake_field_map.json');
const fieldMap = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
fieldMap.valueMaps = valueMaps;
fieldMap.catalogSource = 'DocEngine catalogs.lists (+ intensity manual list)';
fs.writeFileSync(mapPath, JSON.stringify(fieldMap, null, 2) + '\n');
console.log('Updated Clinical_Intake_field_map.json valueMaps');
