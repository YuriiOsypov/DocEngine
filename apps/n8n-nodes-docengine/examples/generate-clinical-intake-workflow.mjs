import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const root = path.resolve(__dirname, '../../..');

const mapperPath = path.join(__dirname, 'clinical-intake-to-salesforce.mapper.cjs');
const mapperSrc = fs
  .readFileSync(mapperPath, 'utf8')
  .replace(/module\.exports[\s\S]*$/, '')
  .trim();

const code = `${mapperSrc}

// --- n8n Code node entry ---
const input = items[0].json;
const { sfRecord, meta } = mapClinicalIntake(input);
return [{ json: { ...sfRecord, _meta: meta } }];
`;

const stripCode = `const j = items[0].json;
const { _meta, ...sf } = j;
return [{ json: sf }];
`;

const workflow = {
  name: 'DocEngine — Clinical Intake → Salesforce',
  meta: {
    templateCredsSetupCompleted: false,
    description:
      'Parse DocEngine filled JSON (catalog ids) and create Clinical_Intake__c in Salesforce.',
  },
  nodes: [
    {
      parameters: {
        httpMethod: 'POST',
        path: 'api/v1/clinical-intake',
        responseMode: 'responseNode',
        options: {},
      },
      id: 'wh-clinical-intake',
      name: 'Webhook',
      type: 'n8n-nodes-base.webhook',
      typeVersion: 2,
      position: [0, 300],
      webhookId: 'docengine-clinical-intake',
      notesInFlow: true,
      notes:
        'POST filled DocEngine document. Body may be the filled JSON directly, or { document|filled|values, formId, templateId, submissionId }.',
    },
    {
      parameters: {
        mode: 'runOnceForAllItems',
        language: 'javaScript',
        jsCode: code,
      },
      id: 'parse-clinical-intake',
      name: 'Map to Clinical_Intake__c',
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [280, 300],
      notesInFlow: true,
      notes:
        'Maps catalog/manual ids (min_a, good_buena, item_2, …) to SF picklist values. Outputs flat Clinical_Intake__c fields.',
    },
    {
      parameters: {
        jsCode: stripCode,
      },
      id: 'strip-meta',
      name: 'Strip _meta',
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [520, 300],
    },
    {
      parameters: {
        method: 'POST',
        url: '={{ $env.SF_INSTANCE_URL }}/services/data/v59.0/sobjects/Clinical_Intake__c/',
        authentication: 'predefinedCredentialType',
        nodeCredentialType: 'salesforceOAuth2Api',
        sendBody: true,
        specifyBody: 'json',
        jsonBody: '={{ $json }}',
        options: {},
      },
      id: 'sf-http-create',
      name: 'Salesforce Create',
      type: 'n8n-nodes-base.httpRequest',
      typeVersion: 4.2,
      position: [760, 300],
      notesInFlow: true,
      notes:
        'Creates Clinical_Intake__c via REST. Set SF_INSTANCE_URL (e.g. https://goldendent--devsandbox.sandbox.my.salesforce.com) and attach Salesforce OAuth2 credentials.',
      credentials: {
        salesforceOAuth2Api: {
          id: 'REPLACE_ME',
          name: 'Salesforce account',
        },
      },
    },
    {
      parameters: {
        respondWith: 'json',
        responseBody:
          "={{ { ok: true, id: $json.id, success: $json.success, fields: $('Map to Clinical_Intake__c').item.json._meta } }}",
        options: {
          responseCode: 200,
        },
      },
      id: 'respond-ok',
      name: 'Respond',
      type: 'n8n-nodes-base.respondToWebhook',
      typeVersion: 1.1,
      position: [1000, 300],
    },
  ],
  connections: {
    Webhook: {
      main: [[{ node: 'Map to Clinical_Intake__c', type: 'main', index: 0 }]],
    },
    'Map to Clinical_Intake__c': {
      main: [[{ node: 'Strip _meta', type: 'main', index: 0 }]],
    },
    'Strip _meta': {
      main: [[{ node: 'Salesforce Create', type: 'main', index: 0 }]],
    },
    'Salesforce Create': {
      main: [[{ node: 'Respond', type: 'main', index: 0 }]],
    },
  },
  settings: { executionOrder: 'v1' },
  staticData: null,
  tags: [],
  pinData: {},
  versionId: '1',
};

fs.writeFileSync(
  path.join(__dirname, 'clinical-intake-to-salesforce.workflow.json'),
  JSON.stringify(workflow, null, 2),
);

const filled = JSON.parse(
  fs.readFileSync(path.join(root, 'Intake_form_2_2.filled.json'), 'utf8'),
);
const sample = {
  event: 'form.submitted',
  formId: 'demo-form',
  templateId: 'Intake_form_2_2',
  submissionId: 'sub-001',
  createdAt: new Date().toISOString(),
  // Live DocEngine webhook shape uses `data.sections` (not `document`)
  data: filled,
};
fs.writeFileSync(
  path.join(__dirname, 'clinical-intake-sample-request.json'),
  JSON.stringify(sample, null, 2),
);

const { mapClinicalIntake } = require(mapperPath);
const mapped = mapClinicalIntake(sample);
fs.writeFileSync(
  path.join(__dirname, 'clinical-intake-sample-sf-record.json'),
  JSON.stringify(mapped.sfRecord, null, 2),
);

console.log('Wrote clinical-intake-to-salesforce.workflow.json');
console.log('Mapped fields:', mapped.meta.fieldCount);
console.log('Emotional_Cooperation__c:', mapped.sfRecord.Emotional_Cooperation__c);
console.log(
  'Feeding spoon:',
  mapped.sfRecord.Feeding_Uses_Spoon_Level__c,
  mapped.sfRecord.Feeding_Uses_Spoon_Spillage__c,
);
console.log(
  'Tantrum/Aggression:',
  mapped.sfRecord.Tantrum_Frequency__c,
  mapped.sfRecord.Aggression_Verbally__c,
);
