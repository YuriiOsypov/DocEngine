import fs from 'fs';
import path from 'path';

const ROOT = path.resolve('d:/projects/Cursor/docEngine');
const TEMPLATE = path.join(
  process.env.USERPROFILE || '',
  '.cursor/projects/d-projects-Cursor-docEngine/attachments/8f0f3f57-aa09-4236-8263-295ab61b67bc/Intake_form_2_2.json',
);

const eng = (label) =>
  String(label || '')
    .split('/')[0]
    .replace(/[–—]/g, '-')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');

const slug = (label) =>
  eng(label)
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .replace(/_+/g, '_');

const apiName = (parts, suffix = '') => {
  let base = parts.filter(Boolean).join('_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  if (/^[0-9]/.test(base)) base = `X_${base}`;
  const max = 40 - 3 - suffix.length; // room for __c and optional suffix already in parts
  if (base.length > 37) base = base.slice(0, 37).replace(/_+$/g, '');
  return `${base}__c`;
};

const filled = {
  kind: 'field',
  version: 2,
  time: Date.now(),
  sections: {
    Main: {
      'Child name': 'Sofía Martínez',
      'Child Date': '2026-12-08',
      'Person info': 'María Martínez (mother)',
      Allergies: 'Peanuts',
      'Current Medications': 'None',
      'Therapies _past': 'Speech therapy 2023–2024',
      Therapies_current: 'OT 2×/week',
      School: 'Elementary — Grade 2',
      Concerns: 'Dressing and feeding independence',
      Goals: 'Independent feeding with spoon; minimal spillage',
    },
    'ADSL tables': {
      Undressing: [
        { Name: 'Shoes off / quitarse los zapatos', Level: 'min_a' },
        { Name: 'Socks off / quitarse los calcetines', Level: 'max_a' },
        { Name: 'Shift off (pull over) / quitarse un pulover', Level: 'mod_a' },
        {
          Name: 'Shirt off (front opening after unbuttoning) / quitarse una camisa',
          Level: 'dep',
        },
        { Name: 'Pants off / quitarse los pantalones', Level: 'min_a' },
        { Name: 'Coat off / quitarse la chaqueta', Level: 'mod_a' },
      ],
      Dressing: [
        { Name: 'Shoes on / ponerse los zapatos', Level: 'mod_a' },
        { Name: 'Socks on / ponerse los calcetines', Level: 'min_a' },
        { Name: 'Shirt on (pull over) / ponerse el pulover', Level: 'mod_a' },
        {
          Name: 'Shirt on (front opening – no buttons included) / ponerse la camisa',
          Level: 'max_a',
        },
        { Name: 'Pants on / ponerse los pantalones', Level: 'min_a' },
        { Name: 'Coat on / ponerse la chaqueta', Level: 'ind' },
        { Name: 'Ties shoes / amarrar los zapatos', Level: 'dep' },
      ],
      Fasteners: [
        { Name: 'Open buttons / abrir botones', Level: 'max_a' },
        { Name: 'Close buttons / cerrar botones', Level: 'dep' },
        { Name: 'Open snaps / abrir broches', Level: 'mod_a' },
        { Name: 'Close snaps / cerrar broches', Level: 'mod_a' },
        { Name: 'Zip up/down / subir y bajar la cremallera', Level: 'min_a' },
        { Name: 'Engage zipper / unir la cremallera', Level: 'max_a' },
      ],
      Feeding: [
        {
          Name: 'Finger foods / comer con las manos ',
          Level: ['min_a'],
          Spillage: ['item_1'],
        },
        {
          Name: 'Uses spoon / utiliza la cuchara',
          Level: ['mod_a'],
          Spillage: ['item_2'],
        },
        {
          Name: 'Uses fork / utiliza el tenedor',
          Level: ['max_a'],
          Spillage: ['item_2'],
        },
        {
          Name: 'Drink (open cup) / beber de un vaso abierto ',
          Level: ['mod_a'],
          Spillage: ['item_3'],
        },
        {
          Name: 'Drink (close cup) / beber de un vaso con tapa ',
          Level: ['min_a'],
          Spillage: ['item_1'],
        },
        {
          Name:
            'Drink from a straw / uso de pitillo/paja/absorbent/popote/pajilla/sorbeto',
          Level: ['ind'],
          Spillage: ['item_1'],
        },
        {
          Name: 'Spreads & cuts with a knife / usa cuchillo para untar',
          Level: ['dep'],
          Spillage: ['item_3'],
        },
      ],
      Toileting: [
        { Name: 'Initiates toileting / va al inhodoro', Level: 'min_a' },
        { Name: 'Manages clothing / se pone/quita ropa', Level: 'mod_a' },
        { Name: 'Wipes self / se limpia solo/a', Level: 'max_a' },
        { Name: 'Hand washing / lavarse las manos', Level: 'min_a' },
        { Name: 'Sequencing task. / seguir secuencia', Level: 'mod_a' },
        { Name: 'Bathroom mobility. / mobilidad en el baño', Level: 'ind' },
      ],
      Hygiene: [
        { Name: 'Hygiene', Level: 'mod_a' },
        { Name: 'Tooth brushing / cepilla los dientes', Level: 'min_a' },
        { Name: 'Bathing / bañarse', Level: 'max_a' },
        {
          Name: 'Washing-brush hair / lavarse-peinarse el pelo',
          Level: 'mod_a',
        },
        { Name: 'Apply deodorant / ponerse desodorante', Level: 'dep' },
      ],
    },
    'Emotional history': {
      Emotional: [
        { Name: 'Cooperation / cooperación', Rating: 'good_buena' },
        { Name: 'Motivation / motivación', Rating: 'fair_regular' },
        {
          Name: 'Frustration level / nivel de frustracion',
          Rating: 'poor_mala',
        },
        { Name: 'Impulsivity / impulsividad', Rating: 'fair_regular' },
        {
          Name: 'Response to limit setting / reacción a limite impuesto',
          Rating: 'fair_regular',
        },
        {
          Name: 'Safety awareness / conciencia de seguridad',
          Rating: 'good_buena',
        },
        {
          Name:
            'Coping skills / habilidad de responder/reaccionar a un enfrentamiento',
          Rating: 'poor_mala',
        },
        {
          Name:
            'Tolerance for change in routine or plans / tolerancia a cambio de rutina',
          Rating: 'poor_mala',
        },
        { Name: 'Self-esteem / auto-estima', Rating: 'fair_regular' },
        {
          Name:
            'Separates from parent or familiar adult / separación del padre o familiar',
          Rating: 'good_buena',
        },
      ],
    },
    Tantrums: {
      Frequency: ['item_2'],
      Intensity: ['item_2'],
      'meltdowns per day': 2,
      'meltdowns per week': 8,
      verbally: ['item_1', 'item_2'],
      physically: ['item_1'],
    },
  },
};

fs.writeFileSync(
  path.join(ROOT, 'Intake_form_2_2.filled.json'),
  JSON.stringify(filled, null, 2),
);

const ASSISTANCE = [
  ['Ind', 'Ind'],
  ['Min A', 'Min A'],
  ['Mod A', 'Mod A'],
  ['Max A', 'Max A'],
  ['Dep.', 'Dep.'],
];
const SPILLAGE = [
  ['Minimal', 'Minimal'],
  ['Moderate', 'Moderate'],
  ['Maximal', 'Maximal'],
];
const RATING = [
  ['Good', 'Good'],
  ['Fair', 'Fair'],
  ['Poor', 'Poor'],
];
const FREQUENCY = [
  ['Seldom', 'Seldom'],
  ['Occasionally', 'Occasionally'],
  ['Frequent', 'Frequent'],
];
const INTENSITY = [
  ['Mild', 'Mild'],
  ['Moderate', 'Moderate'],
  ['Severe', 'Severe'],
];

function picklistXml(values, { defaultFirst = false } = {}) {
  return values
    .map(
      ([fullName, label], i) => `            <value>
                <fullName>${escapeXml(fullName)}</fullName>
                <default>${defaultFirst && i === 0 ? 'true' : 'false'}</default>
                <label>${escapeXml(label)}</label>
            </value>`,
    )
    .join('\n');
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fieldXml({ fullName, label, type, description, picklistValues, length, precision, scale }) {
  if (type === 'Picklist' || type === 'MultiselectPicklist') {
    return `<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>${fullName}</fullName>
    <description>${escapeXml(description || label)}</description>
    <label>${escapeXml(label)}</label>
    <required>false</required>
    <type>${type}</type>
${type === 'MultiselectPicklist' ? '    <visibleLines>4</visibleLines>\n' : ''}    <valueSet>
        <restricted>true</restricted>
        <valueSetDefinition>
            <sorted>false</sorted>
${picklistXml(picklistValues)}
        </valueSetDefinition>
    </valueSet>
</CustomField>
`;
  }

  if (type === 'LongTextArea') {
    return `<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>${fullName}</fullName>
    <description>${escapeXml(description || label)}</description>
    <label>${escapeXml(label)}</label>
    <length>${length || 32768}</length>
    <type>LongTextArea</type>
    <visibleLines>3</visibleLines>
</CustomField>
`;
  }

  if (type === 'Number') {
    return `<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>${fullName}</fullName>
    <description>${escapeXml(description || label)}</description>
    <externalId>false</externalId>
    <label>${escapeXml(label)}</label>
    <precision>${precision ?? 4}</precision>
    <required>false</required>
    <scale>${scale ?? 0}</scale>
    <type>Number</type>
    <unique>false</unique>
</CustomField>
`;
  }

  if (type === 'Date') {
    return `<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>${fullName}</fullName>
    <description>${escapeXml(description || label)}</description>
    <label>${escapeXml(label)}</label>
    <required>false</required>
    <type>Date</type>
</CustomField>
`;
  }

  // Text
  return `<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>${fullName}</fullName>
    <description>${escapeXml(description || label)}</description>
    <externalId>false</externalId>
    <label>${escapeXml(label)}</label>
    <length>${length || 255}</length>
    <required>false</required>
    <type>Text</type>
    <unique>false</unique>
</CustomField>
`;
}

const fields = [];

function add(field) {
  // ensure unique API names
  let name = field.fullName;
  const used = new Set(fields.map((f) => f.fullName));
  if (used.has(name)) {
    let n = 2;
    const base = name.replace(/__c$/, '');
    while (used.has(`${base}_${n}__c`)) n += 1;
    name = `${base.slice(0, 37 - String(n).length - 1)}_${n}__c`;
    field = { ...field, fullName: name };
  }
  fields.push(field);
}

// Meta / envelope
add({
  fullName: 'Form_Id__c',
  label: 'Form Id',
  type: 'Text',
  length: 80,
  description: 'Public form id from webhook',
});
add({
  fullName: 'Template_Id__c',
  label: 'Template Id',
  type: 'Text',
  length: 80,
});
add({
  fullName: 'Submission_Id__c',
  label: 'Submission Id',
  type: 'Text',
  length: 80,
});
add({
  fullName: 'Submitted_At__c',
  label: 'Submitted At',
  type: 'Date',
  description: 'Submission timestamp (date portion)',
});
add({
  fullName: 'Payload_JSON__c',
  label: 'Payload JSON',
  type: 'LongTextArea',
  length: 131072,
  description: 'Raw webhook / DocEngine values JSON',
});

// Main scalars
const mainScalars = [
  ['Child_Name__c', 'Child Name', 'Text', 255],
  ['Assessment_Date__c', 'Assessment Date', 'Date'],
  ['Person_Providing_Info__c', 'Person Providing Info', 'Text', 255],
  ['Allergies__c', 'Allergies', 'LongTextArea'],
  ['Current_Medications__c', 'Current Medications', 'LongTextArea'],
  ['Therapies_Past__c', 'Therapies Past', 'LongTextArea'],
  ['Therapies_Current__c', 'Therapies Current', 'LongTextArea'],
  ['School__c', 'School and Current Grade', 'Text', 255],
  ['Concerns__c', 'Concerns', 'LongTextArea'],
  ['Goals__c', 'Goals', 'LongTextArea'],
];
for (const [fullName, label, type, length] of mainScalars) {
  add({ fullName, label, type, length });
}

function addLevelFields(prefix, labelPrefix, names) {
  for (const name of names) {
    const s = slug(name);
    add({
      fullName: apiName([prefix, s]),
      label: `${labelPrefix}: ${eng(name)}`,
      type: 'Picklist',
      picklistValues: ASSISTANCE,
      description: `${labelPrefix} level for ${eng(name)}`,
    });
  }
}

addLevelFields('Undressing', 'Undressing', [
  'Shoes off',
  'Socks off',
  'Shift off (pull over)',
  'Shirt off (front opening after unbuttoning)',
  'Pants off',
  'Coat off',
]);

addLevelFields('Dressing', 'Dressing', [
  'Shoes on',
  'Socks on',
  'Shirt on (pull over)',
  'Shirt on (front opening no buttons included)',
  'Pants on',
  'Coat on',
  'Ties shoes',
]);

addLevelFields('Fasteners', 'Fasteners', [
  'Open buttons',
  'Close buttons',
  'Open snaps',
  'Close snaps',
  'Zip up down',
  'Engage zipper',
]);

// Feeding: Level + Spillage
const feedingRows = [
  ['Finger_Foods', 'Finger Foods'],
  ['Uses_Spoon', 'Uses Spoon'],
  ['Uses_Fork', 'Uses Fork'],
  ['Drink_Open_Cup', 'Drink Open Cup'],
  ['Drink_Close_Cup', 'Drink Close Cup'],
  ['Drink_From_Straw', 'Drink From Straw'],
  ['Spreads_Cuts_Knife', 'Spreads & Cuts With Knife'],
];
for (const [s, nice] of feedingRows) {
  add({
    fullName: `Feeding_${s}_Level__c`,
    label: `Feeding ${nice} Level`,
    type: 'Picklist',
    picklistValues: ASSISTANCE,
  });
  add({
    fullName: `Feeding_${s}_Spillage__c`,
    label: `Feeding ${nice} Spillage`,
    type: 'Picklist',
    picklistValues: SPILLAGE,
  });
}

addLevelFields('Toileting', 'Toileting', [
  'Initiates toileting',
  'Manages clothing',
  'Wipes self',
  'Hand washing',
  'Sequencing task',
  'Bathroom mobility',
]);

addLevelFields('Hygiene', 'Hygiene', [
  'Hygiene',
  'Tooth brushing',
  'Bathing',
  'Washing brush hair',
  'Apply deodorant',
]);

const emotional = [
  'Cooperation',
  'Motivation',
  'Frustration level',
  'Impulsivity',
  'Response to limit setting',
  'Safety awareness',
  'Coping skills',
  'Tolerance for change',
  'Self esteem',
  'Separates from parent',
];
for (const name of emotional) {
  const s = slug(name);
  add({
    fullName: apiName(['Emotional', s]),
    label: `Emotional: ${eng(name)}`,
    type: 'Picklist',
    picklistValues: RATING,
  });
}

add({
  fullName: 'Tantrum_Frequency__c',
  label: 'Tantrum Frequency',
  type: 'MultiselectPicklist',
  picklistValues: FREQUENCY,
});
add({
  fullName: 'Tantrum_Intensity__c',
  label: 'Tantrum Intensity',
  type: 'MultiselectPicklist',
  picklistValues: INTENSITY,
});
add({
  fullName: 'Meltdowns_Per_Day__c',
  label: 'Meltdowns Per Day',
  type: 'Number',
  precision: 4,
  scale: 0,
});
add({
  fullName: 'Meltdowns_Per_Week__c',
  label: 'Meltdowns Per Week',
  type: 'Number',
  precision: 4,
  scale: 0,
});
add({
  fullName: 'Aggression_Verbally__c',
  label: 'Aggression Verbally',
  type: 'LongTextArea',
  length: 32768,
  description: 'Semicolon-separated English verbal aggression selections',
});
add({
  fullName: 'Aggression_Physically__c',
  label: 'Aggression Physically',
  type: 'LongTextArea',
  length: 32768,
  description: 'Semicolon-separated English physical aggression selections',
});

const objDir = path.join(
  ROOT,
  'apps/salesforce/force-app/main/default/objects/Clinical_Intake__c',
);
const fieldsDir = path.join(objDir, 'fields');
fs.mkdirSync(fieldsDir, { recursive: true });

const objectXml = `<?xml version="1.0" encoding="UTF-8"?>
<CustomObject xmlns="http://soap.sforce.com/2006/04/metadata">
    <deploymentStatus>Deployed</deploymentStatus>
    <description>Flattened clinical intake form values from DocEngine (English field names). Table Name column + Level/Rating/Spillage mapped by n8n.</description>
    <enableActivities>false</enableActivities>
    <enableBulkApi>true</enableBulkApi>
    <enableFeeds>false</enableFeeds>
    <enableHistory>true</enableHistory>
    <enableReports>true</enableReports>
    <enableSearch>true</enableSearch>
    <enableSharing>true</enableSharing>
    <enableStreamingApi>true</enableStreamingApi>
    <label>Clinical Intake</label>
    <nameField>
        <displayFormat>INTAKE-{00000}</displayFormat>
        <label>Intake Number</label>
        <startingNumber>1</startingNumber>
        <type>AutoNumber</type>
    </nameField>
    <pluralLabel>Clinical Intakes</pluralLabel>
    <sharingModel>ReadWrite</sharingModel>
</CustomObject>
`;
fs.writeFileSync(path.join(objDir, 'Clinical_Intake__c.object-meta.xml'), objectXml);

const tabXml = `<?xml version="1.0" encoding="UTF-8"?>
<CustomTab xmlns="http://soap.sforce.com/2006/04/metadata">
    <customObject>true</customObject>
    <motif>Custom53: Hands</motif>
</CustomTab>
`;
fs.writeFileSync(
  path.join(ROOT, 'apps/salesforce/force-app/main/default/tabs/Clinical_Intake__c.tab-meta.xml'),
  tabXml,
);

for (const field of fields) {
  const xml = fieldXml(field);
  fs.writeFileSync(path.join(fieldsDir, `${field.fullName}.field-meta.xml`), xml);
}

// Mapping helper for n8n
const mapping = {
  object: 'Clinical_Intake__c',
  fieldCount: fields.length,
  fields: fields.map((f) => ({ api: f.fullName, label: f.label, type: f.type })),
  feedingRule:
    'For adsl_feeding rows: English Name → Feeding_{Slug}_Level__c and Feeding_{Slug}_Spillage__c',
  valueMaps: {
    assistance_level: {
      ind: 'Ind',
      min_a: 'Min A',
      mod_a: 'Mod A',
      max_a: 'Max A',
      dep: 'Dep.',
    },
    spillage: { item_1: 'Minimal', item_2: 'Moderate', item_3: 'Maximal' },
    emotional_rating: {
      good_buena: 'Good',
      fair_regular: 'Fair',
      poor_mala: 'Poor',
    },
  },
};
fs.writeFileSync(
  path.join(ROOT, 'apps/salesforce/Clinical_Intake_field_map.json'),
  JSON.stringify(mapping, null, 2),
);

console.log(
  JSON.stringify(
    {
      filled: 'Intake_form_2_2.filled.json',
      object: 'Clinical_Intake__c',
      fieldCount: fields.length,
      fieldsDir,
    },
    null,
    2,
  ),
);
