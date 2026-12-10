import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const map = JSON.parse(
  fs.readFileSync(path.join(root, 'Clinical_Intake_field_map.json'), 'utf8'),
);
const fields = map.fields.map((f) => f.api);

const sectionOf = (api) => {
  if (
    [
      'Form_Id__c',
      'Template_Id__c',
      'Submission_Id__c',
      'Submitted_At__c',
      'Payload_JSON__c',
    ].includes(api)
  ) {
    return 'Submission';
  }
  if (
    [
      'Child_Name__c',
      'Assessment_Date__c',
      'Person_Providing_Info__c',
      'Allergies__c',
      'Current_Medications__c',
      'Therapies_Past__c',
      'Therapies_Current__c',
      'School__c',
      'Concerns__c',
      'Goals__c',
    ].includes(api)
  ) {
    return 'Child Information';
  }
  if (api.startsWith('Undressing_')) return 'Undressing';
  if (api.startsWith('Dressing_')) return 'Dressing';
  if (api.startsWith('Fasteners_')) return 'Fasteners';
  if (api.startsWith('Feeding_')) return 'Feeding';
  if (api.startsWith('Toileting_')) return 'Toileting';
  if (api.startsWith('Hygiene_')) return 'Hygiene';
  if (api.startsWith('Emotional_')) return 'Emotional / Behavioral';
  if (
    api.startsWith('Tantrum_') ||
    api.startsWith('Meltdowns_') ||
    api.startsWith('Aggression_')
  ) {
    return 'Tantrums / Aggression';
  }
  return 'Other';
};

const sectionOrder = [
  'Child Information',
  'Undressing',
  'Dressing',
  'Fasteners',
  'Feeding',
  'Toileting',
  'Hygiene',
  'Emotional / Behavioral',
  'Tantrums / Aggression',
  'Submission',
  'Other',
];

const bySection = Object.fromEntries(sectionOrder.map((s) => [s, []]));
for (const api of fields) {
  bySection[sectionOf(api)].push(api);
}

function fieldPermXml(api) {
  return `    <fieldPermissions>
        <editable>true</editable>
        <field>Clinical_Intake__c.${api}</field>
        <readable>true</readable>
    </fieldPermissions>`;
}

function layoutItem(api, behavior = 'Edit') {
  return `            <layoutItems>
                <behavior>${behavior}</behavior>
                <field>${api}</field>
            </layoutItems>`;
}

function twoColSection(label, apis) {
  const left = [];
  const right = [];
  apis.forEach((api, i) => (i % 2 === 0 ? left : right).push(api));
  return `    <layoutSections>
        <customLabel>true</customLabel>
        <detailHeading>true</detailHeading>
        <editHeading>true</editHeading>
        <label>${label}</label>
        <layoutColumns>
${left.map((a) => layoutItem(a)).join('\n')}
        </layoutColumns>
        <layoutColumns>
${right.map((a) => layoutItem(a)).join('\n')}
        </layoutColumns>
        <style>TwoColumnsLeftToRight</style>
    </layoutSections>`;
}

const layoutSections = [
  `    <layoutSections>
        <customLabel>false</customLabel>
        <detailHeading>false</detailHeading>
        <editHeading>true</editHeading>
        <label>Information</label>
        <layoutColumns>
${layoutItem('Name', 'Readonly')}
${layoutItem('OwnerId')}
        </layoutColumns>
        <layoutColumns/>
        <style>TwoColumnsTopToBottom</style>
    </layoutSections>`,
  ...sectionOrder
    .filter((s) => bySection[s].length)
    .map((s) => twoColSection(s, bySection[s])),
  `    <layoutSections>
        <customLabel>false</customLabel>
        <detailHeading>true</detailHeading>
        <editHeading>true</editHeading>
        <label>System Information</label>
        <layoutColumns>
${layoutItem('CreatedById', 'Readonly')}
        </layoutColumns>
        <layoutColumns>
${layoutItem('LastModifiedById', 'Readonly')}
        </layoutColumns>
        <style>TwoColumnsTopToBottom</style>
    </layoutSections>`,
];

const layoutXml = `<?xml version="1.0" encoding="UTF-8"?>
<Layout xmlns="http://soap.sforce.com/2006/04/metadata">
${layoutSections.join('\n')}
    <showEmailCheckbox>false</showEmailCheckbox>
    <showHighlightsPanel>false</showHighlightsPanel>
    <showInteractionLogPanel>false</showInteractionLogPanel>
    <showRunAssignmentRulesCheckbox>false</showRunAssignmentRulesCheckbox>
    <showSubmitAndAttachButton>false</showSubmitAndAttachButton>
</Layout>
`;

const layoutPath = path.join(
  root,
  'force-app/main/default/layouts/Clinical_Intake__c-Clinical Intake Layout.layout-meta.xml',
);
fs.writeFileSync(layoutPath, layoutXml);
console.log('Wrote layout', layoutPath);

const fieldPermsBlock = fields.map(fieldPermXml).join('\n');

function patchPermissionSet(relPath, { objectPerm, tabVisible }) {
  const full = path.join(root, relPath);
  let xml = fs.readFileSync(full, 'utf8');

  // Remove any prior Clinical_Intake entries
  xml = xml.replace(
    /\s*<fieldPermissions>\s*<editable>true<\/editable>\s*<field>Clinical_Intake__c\.[^<]+<\/field>\s*<readable>true<\/readable>\s*<\/fieldPermissions>/g,
    '',
  );
  xml = xml.replace(
    /\s*<objectPermissions>\s*<allowCreate>[\s\S]*?<object>Clinical_Intake__c<\/object>\s*<viewAllRecords>[\s\S]*?<\/objectPermissions>/g,
    '',
  );
  xml = xml.replace(
    /\s*<tabSettings>\s*<tab>Clinical_Intake__c<\/tab>\s*<visibility>Visible<\/visibility>\s*<\/tabSettings>/g,
    '',
  );

  // fieldPermissions must stay before hasActivationRequired/label
  if (!xml.includes('<hasActivationRequired>')) {
    throw new Error(`Missing hasActivationRequired in ${relPath}`);
  }
  xml = xml.replace(
    /(\s*)<hasActivationRequired>/,
    `\n${fieldPermsBlock}$1<hasActivationRequired>`,
  );

  // objectPermissions before first tabSettings
  if (xml.includes('<tabSettings>')) {
    xml = xml.replace(/(\s*)<tabSettings>/, `\n${objectPerm}$1<tabSettings>`);
  } else {
    xml = xml.replace(
      /\s*<\/PermissionSet>/,
      `\n${objectPerm}\n</PermissionSet>`,
    );
  }

  if (tabVisible) {
    const tab = `    <tabSettings>
        <tab>Clinical_Intake__c</tab>
        <visibility>Visible</visibility>
    </tabSettings>`;
    xml = xml.replace(/\s*<\/PermissionSet>/, `\n${tab}\n</PermissionSet>`);
  }

  fs.writeFileSync(full, xml);
  console.log('Patched', relPath);
}

const adminObject = `    <objectPermissions>
        <allowCreate>true</allowCreate>
        <allowDelete>true</allowDelete>
        <allowEdit>true</allowEdit>
        <allowRead>true</allowRead>
        <modifyAllRecords>true</modifyAllRecords>
        <object>Clinical_Intake__c</object>
        <viewAllRecords>true</viewAllRecords>
    </objectPermissions>`;

const userObject = `    <objectPermissions>
        <allowCreate>true</allowCreate>
        <allowDelete>false</allowDelete>
        <allowEdit>true</allowEdit>
        <allowRead>true</allowRead>
        <modifyAllRecords>false</modifyAllRecords>
        <object>Clinical_Intake__c</object>
        <viewAllRecords>false</viewAllRecords>
    </objectPermissions>`;

patchPermissionSet(
  'force-app/main/default/permissionsets/DocEngine_Admin.permissionset-meta.xml',
  { objectPerm: adminObject, tabVisible: true },
);
patchPermissionSet(
  'force-app/main/default/permissionsets/DocEngine_User.permissionset-meta.xml',
  { objectPerm: userObject, tabVisible: true },
);

const appPath = path.join(
  root,
  'force-app/main/default/applications/DocEngine.app-meta.xml',
);
let appXml = fs.readFileSync(appPath, 'utf8');
if (!appXml.includes('<tabs>Clinical_Intake__c</tabs>')) {
  appXml = appXml.replace(
    /<tabs>DocEngine_Button_Config__c<\/tabs>/,
    `<tabs>DocEngine_Button_Config__c</tabs>\n    <tabs>Clinical_Intake__c</tabs>`,
  );
  fs.writeFileSync(appPath, appXml);
  console.log('Patched DocEngine app');
}

const profileDir = path.join(root, 'force-app/main/default/profiles');
fs.mkdirSync(profileDir, { recursive: true });
const profileXml = `<?xml version="1.0" encoding="UTF-8"?>
<Profile xmlns="http://soap.sforce.com/2006/04/metadata">
    <custom>false</custom>
${fieldPermsBlock}
    <layoutAssignments>
        <layout>Clinical_Intake__c-Clinical Intake Layout</layout>
    </layoutAssignments>
    <tabVisibilities>
        <tab>Clinical_Intake__c</tab>
        <visibility>DefaultOn</visibility>
    </tabVisibilities>
</Profile>
`;
fs.writeFileSync(path.join(profileDir, 'Admin.profile-meta.xml'), profileXml);
console.log('Wrote Admin profile FLS + layout assignment');
console.log(`Fields: ${fields.length}`);
