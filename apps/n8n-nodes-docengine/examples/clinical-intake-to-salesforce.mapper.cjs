/**
 * DocEngine filled values → Clinical_Intake__c field map.
 * Used by clinical-intake-to-salesforce.workflow.json (Code node).
 * Paste into n8n Code node, or require this file in tests.
 */

const VALUE_MAPS = {
  assistance_level: {
    ind: 'Ind',
    min_a: 'Min A',
    mod_a: 'Mod A',
    max_a: 'Max A',
    dep: 'Dep.',
  },
  emotional_rating: {
    good_buena: 'Good/Buena',
    fair_regular: 'Fair/Regular',
    poor_mala: 'Poor/Mala',
  },
  frequency: {
    never_nunca: 'never/nunca',
    seldom_raramente: 'seldom/raramente',
    occasionally_ocacionalmente: 'occasionally/ocacionalmente',
    frequent_frequentemente: 'frequent/frequentemente',
    // manual list ids from older/template fills
    item_1: 'seldom/raramente',
    item_2: 'occasionally/ocacionalmente',
    item_3: 'frequent/frequentemente',
  },
  intensity: {
    item_1: 'mild/leve',
    item_2: 'moderate/moderado',
    item_3: 'severe/severo',
    mild_leve: 'mild/leve',
    moderate_moderado: 'moderate/moderado',
    severe_severo: 'severe/severo',
  },
  verbal_outbursts: {
    loud_alta_voz: 'loud/alta voz',
    yell_vociferar: 'yell/vociferar',
    scream_gritar: 'scream/gritar',
    cry_llorar: 'cry /llorar',
    say_hurtful_things_dice_frases_hirientes:
      'say hurtful things/dice frases hirientes',
    item_1: 'loud/alta voz',
    item_2: 'yell/vociferar',
    item_3: 'scream/gritar',
    item_4: 'cry /llorar',
    item_5: 'say hurtful things/dice frases hirientes',
  },
  physical_aggression: {
    hit_golpea: 'hit/golpea',
    kick_patea: 'kick/patea',
    bite_muerde: 'bite/muerde',
    spit_escupe_pinch_pellisca: 'spit/escupe - pinch/pellisca',
    slam_doors_tira_las_puertas: 'slam doors/tira las puertas',
    throw_objects_lanza_los_objetos: 'throw objects/lanza los objetos',
    tear_papers_rompe_papeles: 'tear papers/rompe papeles',
    damage_property_destruye_propiedad: 'damage property/destruye propiedad',
    item_1: 'hit/golpea',
    item_2: 'kick/patea',
    item_3: 'bite/muerde',
    item_4: 'spit/escupe - pinch/pellisca',
    item_5: 'slam doors/tira las puertas',
    item_6: 'throw objects/lanza los objetos',
    item_7: 'tear papers/rompe papeles',
    item_8: 'damage property/destruye propiedad',
  },
  spillage: {
    item_1: 'Minimal',
    item_2: 'Moderate',
    item_3: 'Maximal',
  },
};

/** Fixed English Name → SF API (matches generate-clinical-intake-sf.mjs). */
const LEVEL_ROWS = {
  Undressing: {
    'Shoes off': 'Undressing_Shoes_off__c',
    'Socks off': 'Undressing_Socks_off__c',
    'Shift off (pull over)': 'Undressing_Shift_off_pull_over__c',
    'Shirt off (front opening after unbuttoning)':
      'Undressing_Shirt_off_front_opening_af__c',
    'Pants off': 'Undressing_Pants_off__c',
    'Coat off': 'Undressing_Coat_off__c',
  },
  Dressing: {
    'Shoes on': 'Dressing_Shoes_on__c',
    'Socks on': 'Dressing_Socks_on__c',
    'Shirt on (pull over)': 'Dressing_Shirt_on_pull_over__c',
    'Shirt on (front opening no buttons included)':
      'Dressing_Shirt_on_front_opening_no_bu__c',
    'Pants on': 'Dressing_Pants_on__c',
    'Coat on': 'Dressing_Coat_on__c',
    'Ties shoes': 'Dressing_Ties_shoes__c',
  },
  Fasteners: {
    'Open buttons': 'Fasteners_Open_buttons__c',
    'Close buttons': 'Fasteners_Close_buttons__c',
    'Open snaps': 'Fasteners_Open_snaps__c',
    'Close snaps': 'Fasteners_Close_snaps__c',
    'Zip up down': 'Fasteners_Zip_up_down__c',
    'Engage zipper': 'Fasteners_Engage_zipper__c',
  },
  Toileting: {
    'Initiates toileting': 'Toileting_Initiates_toileting__c',
    'Manages clothing': 'Toileting_Manages_clothing__c',
    'Wipes self': 'Toileting_Wipes_self__c',
    'Hand washing': 'Toileting_Hand_washing__c',
    'Sequencing task': 'Toileting_Sequencing_task__c',
    'Bathroom mobility': 'Toileting_Bathroom_mobility__c',
  },
  Hygiene: {
    Hygiene: 'Hygiene_Hygiene__c',
    'Tooth brushing': 'Hygiene_Tooth_brushing__c',
    Bathing: 'Hygiene_Bathing__c',
    'Washing brush hair': 'Hygiene_Washing_brush_hair__c',
    'Apply deodorant': 'Hygiene_Apply_deodorant__c',
  },
};

const FEEDING_ROWS = {
  'Finger foods': ['Feeding_Finger_Foods_Level__c', 'Feeding_Finger_Foods_Spillage__c'],
  'Uses spoon': ['Feeding_Uses_Spoon_Level__c', 'Feeding_Uses_Spoon_Spillage__c'],
  'Uses fork': ['Feeding_Uses_Fork_Level__c', 'Feeding_Uses_Fork_Spillage__c'],
  'Drink (open cup)': [
    'Feeding_Drink_Open_Cup_Level__c',
    'Feeding_Drink_Open_Cup_Spillage__c',
  ],
  'Drink (close cup)': [
    'Feeding_Drink_Close_Cup_Level__c',
    'Feeding_Drink_Close_Cup_Spillage__c',
  ],
  'Drink from a straw': [
    'Feeding_Drink_From_Straw_Level__c',
    'Feeding_Drink_From_Straw_Spillage__c',
  ],
  'Spreads & cuts with a knife': [
    'Feeding_Spreads_Cuts_Knife_Level__c',
    'Feeding_Spreads_Cuts_Knife_Spillage__c',
  ],
};

const EMOTIONAL_ROWS = {
  Cooperation: 'Emotional_Cooperation__c',
  Motivation: 'Emotional_Motivation__c',
  'Frustration level': 'Emotional_Frustration_level__c',
  Impulsivity: 'Emotional_Impulsivity__c',
  'Response to limit setting': 'Emotional_Response_to_limit_setting__c',
  'Safety awareness': 'Emotional_Safety_awareness__c',
  'Coping skills': 'Emotional_Coping_skills__c',
  'Tolerance for change in routine or plans':
    'Emotional_Tolerance_for_change__c',
  'Self-esteem': 'Emotional_Self_esteem__c',
  'Self esteem': 'Emotional_Self_esteem__c',
  'Separates from parent or familiar adult':
    'Emotional_Separates_from_parent__c',
};

function engName(label) {
  return String(label || '')
    .split('/')[0]
    .replace(/[–—]/g, '-')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function first(value) {
  if (Array.isArray(value)) return value.length ? value[0] : '';
  return value == null ? '' : value;
}

function mapValue(raw, mapName) {
  const id = String(first(raw) || '').trim();
  if (!id) return undefined;
  const map = VALUE_MAPS[mapName] || {};
  if (Object.prototype.hasOwnProperty.call(map, id)) return map[id];
  // already a SF picklist label/value
  const values = Object.values(map);
  if (values.includes(id)) return id;
  return id;
}

function setIf(record, api, value) {
  if (value === undefined || value === null || value === '') return;
  record[api] = value;
}

function matchRowKey(name, table) {
  const eng = engName(name);
  if (table[eng]) return table[eng];
  const lower = eng.toLowerCase();
  for (const [k, v] of Object.entries(table)) {
    if (k.toLowerCase() === lower) return v;
    if (lower.startsWith(k.toLowerCase())) return v;
  }
  // soft match without punctuation
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const n = norm(eng);
  for (const [k, v] of Object.entries(table)) {
    if (norm(k) === n || n.startsWith(norm(k)) || norm(k).startsWith(n)) return v;
  }
  return null;
}

function rowProp(row, ...keys) {
  if (!row || typeof row !== 'object') return undefined;
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null) return row[k];
  }
  const lower = Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]),
  );
  for (const k of keys) {
    const v = lower[k.toLowerCase()];
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
}

function sectionChild(parent, ...names) {
  if (!parent || typeof parent !== 'object') return undefined;
  for (const n of names) {
    if (parent[n] != null) return parent[n];
  }
  const keys = Object.keys(parent);
  for (const n of names) {
    const hit = keys.find((k) => k.toLowerCase() === n.toLowerCase());
    if (hit) return parent[hit];
  }
  return undefined;
}

function mapLevelTables(record, adsl) {
  for (const [section, rows] of Object.entries(LEVEL_ROWS)) {
    const list = sectionChild(adsl, section);
    if (!Array.isArray(list)) continue;
    for (const row of list) {
      const api = matchRowKey(rowProp(row, 'Name', 'name', 'label'), rows);
      if (!api) continue;
      setIf(record, api, mapValue(rowProp(row, 'Level', 'level'), 'assistance_level'));
    }
  }
}

function mapFeeding(record, adsl) {
  const list = sectionChild(adsl, 'Feeding');
  if (!Array.isArray(list)) return;
  for (const row of list) {
    const pair = matchRowKey(rowProp(row, 'Name', 'name', 'label'), FEEDING_ROWS);
    if (!pair) continue;
    const [levelApi, spillApi] = pair;
    setIf(record, levelApi, mapValue(rowProp(row, 'Level', 'level'), 'assistance_level'));
    setIf(
      record,
      spillApi,
      mapValue(rowProp(row, 'Spillage', 'spillage'), 'spillage'),
    );
  }
}

function mapEmotional(record, emotionalSection) {
  const list =
    sectionChild(emotionalSection, 'Emotional', 'Emotional history') ||
    (Array.isArray(emotionalSection) ? emotionalSection : null);
  if (!Array.isArray(list)) return;
  for (const row of list) {
    const api = matchRowKey(rowProp(row, 'Name', 'name', 'label'), EMOTIONAL_ROWS);
    if (!api) continue;
    setIf(
      record,
      api,
      mapValue(rowProp(row, 'Rating', 'rating'), 'emotional_rating'),
    );
  }
}

function mapTantrums(record, tantrums) {
  if (!tantrums || typeof tantrums !== 'object') return;
  setIf(
    record,
    'Tantrum_Frequency__c',
    mapValue(sectionChild(tantrums, 'Frequency', 'frequency'), 'frequency'),
  );
  setIf(
    record,
    'Tantrum_Intensity__c',
    mapValue(sectionChild(tantrums, 'Intensity', 'intensity'), 'intensity'),
  );
  setIf(
    record,
    'Meltdowns_Per_Day__c',
    first(
      sectionChild(
        tantrums,
        'meltdowns per day',
        'meltdowns_per_day',
        'Meltdowns per day',
      ),
    ),
  );
  setIf(
    record,
    'Meltdowns_Per_Week__c',
    first(
      sectionChild(
        tantrums,
        'meltdowns per week',
        'meltdowns_per_week',
        'Meltdowns per week',
      ),
    ),
  );
  setIf(
    record,
    'Aggression_Verbally__c',
    mapValue(
      sectionChild(tantrums, 'verbally', 'Verbally', 'aggression_verbally'),
      'verbal_outbursts',
    ),
  );
  setIf(
    record,
    'Aggression_Physically__c',
    mapValue(
      sectionChild(tantrums, 'physically', 'Physically', 'aggression_physically'),
      'physical_aggression',
    ),
  );
}

function findSection(sections, ...names) {
  return sectionChild(sections, ...names);
}

function mainValue(main, ...keys) {
  for (const k of keys) {
    const v = main?.[k];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  if (!main) return undefined;
  const lower = Object.fromEntries(
    Object.entries(main).map(([k, v]) => [k.toLowerCase().replace(/\s+/g, ' '), v]),
  );
  for (const k of keys) {
    const v = lower[k.toLowerCase().replace(/\s+/g, ' ')];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}

/**
 * @param {object} input - webhook/body or filled document
 * @returns {{ sfRecord: object, meta: object }}
 */
function mapClinicalIntake(input) {
  // n8n Webhook may nest under body; DocEngine submit uses { data: { sections } }
  const body =
    input?.body && typeof input.body === 'object' && (input.body.data || input.body.document || input.body.sections)
      ? input.body
      : input;

  const doc =
    body?.data ||
    body?.document ||
    body?.filled ||
    body?.values ||
    body?.doc ||
    body;

  const sections = doc?.sections || body?.sections || {};
  const main = findSection(sections, 'Main') || {};
  const adsl =
    findSection(sections, 'ADSL tables', 'ADSL', 'ADL', 'ADLs') || {};
  const emotional = findSection(
    sections,
    'Emotional history',
    'Emotional',
    'Emotional History',
  );
  const tantrums = findSection(sections, 'Tantrums', 'Tantrum', 'Aggression');

  const record = {};

  setIf(record, 'Form_Id__c', body?.formId || body?.form_id || doc?.formId);
  setIf(
    record,
    'Template_Id__c',
    body?.templateId || body?.template_id || doc?.templateId,
  );
  setIf(
    record,
    'Submission_Id__c',
    body?.submissionId || body?.submission_id || doc?.submissionId,
  );

  const submitted =
    body?.submittedAt ||
    body?.createdAt ||
    doc?.submittedAt ||
    (doc?.time ? new Date(doc.time).toISOString().slice(0, 10) : undefined);
  setIf(
    record,
    'Submitted_At__c',
    submitted ? String(submitted).slice(0, 10) : undefined,
  );

  setIf(
    record,
    'Child_Name__c',
    mainValue(main, 'Child name', 'Child Name', 'child_name'),
  );
  setIf(
    record,
    'Assessment_Date__c',
    mainValue(main, 'Child Date', 'Assessment Date', 'Child_Date'),
  );
  setIf(
    record,
    'Person_Providing_Info__c',
    mainValue(main, 'Person info', 'Person Providing Info', 'Person info'),
  );
  setIf(record, 'Allergies__c', mainValue(main, 'Allergies'));
  setIf(
    record,
    'Current_Medications__c',
    mainValue(main, 'Current Medications'),
  );
  setIf(
    record,
    'Therapies_Past__c',
    mainValue(main, 'Therapies _past', 'Therapies_past', 'Therapies Past'),
  );
  setIf(
    record,
    'Therapies_Current__c',
    mainValue(main, 'Therapies_current', 'Therapies Current'),
  );
  setIf(record, 'School__c', mainValue(main, 'School'));
  setIf(record, 'Concerns__c', mainValue(main, 'Concerns'));
  setIf(record, 'Goals__c', mainValue(main, 'Goals'));

  mapLevelTables(record, adsl);
  mapFeeding(record, adsl);
  mapEmotional(record, emotional);
  mapTantrums(record, tantrums);

  try {
    record.Payload_JSON__c = JSON.stringify(doc).slice(0, 131000);
  } catch {
    /* ignore */
  }

  return {
    sfRecord: record,
    meta: {
      fieldCount: Object.keys(record).length,
      sectionKeys: Object.keys(sections),
      adslKeys: Object.keys(adsl || {}),
    },
  };
}

module.exports = {
  VALUE_MAPS,
  mapClinicalIntake,
  engName,
  mapValue,
};
