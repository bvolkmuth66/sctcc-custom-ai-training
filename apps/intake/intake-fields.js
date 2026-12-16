/*
 * Client Training Intake: field definitions.
 *
 * This file is the single source of truth for the intake record. The form,
 * the review screen, the printed PDF, import validation, and the generated
 * JSON Schema (shared/schemas/client-intake.schema.json) are all built from it.
 *
 * Field types and how each is stored in JSON:
 *   text, longtext, email, tel, engagementId -> string
 *   date        -> "YYYY-MM-DD" or null
 *   choice      -> one option value, or ""
 *   multi       -> array of option values
 *   stateful    -> { value: string, state: "" | "answered" | "unknown" | "not-applicable" | "undecided" }
 *   count       -> { raw: string, kind: "" | "exact" | "range" | "unknown", min: number|null, max: number|null }
 *   flagnote    -> { flag: boolean, note: string }
 *   processRefs -> array of process ids
 *   repeat      -> array of objects, each with a stable "id" and an "order"
 *   note        -> static guidance text, not stored
 */
(function (root) {
  'use strict';

  var SCHEMA_VERSION = '1.1.0';
  var RECORD_TYPE = 'client-intake';
  var LIMITS = { text: 200, longtext: 5000, email: 200, tel: 40, engagementId: 40, countRaw: 20, revisionNote: 500 };

  var STATUS_OPTIONS = [
    { value: 'draft', label: 'Draft' },
    { value: 'needs-follow-up', label: 'Needs Follow-up' },
    { value: 'intake-complete', label: 'Intake Complete' }
  ];

  var STATE_LABELS = {
    unknown: 'Unknown',
    'not-applicable': 'Not applicable',
    undecided: 'Undecided'
  };

  function opts(pairs) {
    return pairs.map(function (p) {
      var o = { value: p[0], label: p[1] };
      if (p[2]) { o.hint = p[2]; }
      return o;
    });
  }

  function includesAny(arr, values) {
    if (!Array.isArray(arr)) { return false; }
    for (var i = 0; i < arr.length; i++) {
      if (values.indexOf(arr[i]) !== -1) { return true; }
    }
    return false;
  }

  function followUpChosen(record) {
    var types = record.assessment && record.assessment.followUp && record.assessment.followUp.types;
    return Array.isArray(types) && types.some(function (t) { return t !== 'none' && t !== 'undecided'; });
  }

  /* Systems an AI tool may need to reach (schema 1.1.0). */
  var SYSTEM_OPTIONS = opts([
    ['email-calendar', 'Email and calendar'],
    ['documents-files', 'Documents and file storage'],
    ['crm-sales', 'CRM or sales system'],
    ['customer-service', 'Customer service or ticketing'],
    ['databases-reporting', 'Databases, spreadsheets, or reporting'],
    ['erp-finance', 'ERP, finance, or purchasing'],
    ['hr-payroll', 'HR or payroll'],
    ['code-it', 'Code repositories or IT tools'],
    ['web-research', 'Public websites or web research'],
    ['operations-quality', 'Manufacturing, maintenance, or quality systems'],
    ['industry-records', 'Industry records (health, legal, or similar)'],
    ['none-chat-only', 'None (chat only)'],
    ['other', 'Other'],
    ['unknown', 'Unknown']
  ]);
  /* Picking any of these adds a data-permissions flag to the follow-up summary. */
  var SENSITIVE_SYSTEMS = ['crm-sales', 'customer-service', 'erp-finance', 'hr-payroll', 'industry-records'];
  var SENSITIVE_NOTE = 'These systems hold customer, financial, HR, or regulated data. Confirm data permissions with IT before planning exercises.';
  function sensitiveNotes() {
    var n = {};
    SENSITIVE_SYSTEMS.forEach(function (v) { n[v] = SENSITIVE_NOTE; });
    return n;
  }

  var KEY_QUESTION = 'What would you like employees to be able to do after training that they cannot do today, or cannot do consistently?';

  var SECTIONS = [
    {
      id: 'client',
      number: 1,
      title: 'Client information',
      intro: 'Who the client is and how to reach them. The engagement ID ties this intake to the proposal, PDFs, and course files that follow.',
      fields: [
        { key: 'engagementId', label: 'Engagement ID', type: 'engagementId', required: true,
          placeholder: 'e.g. AI-2026-001',
          help: 'Type the ID SCTCC uses for this engagement. AI-2026-001 is only an example format. The app does not generate or reserve IDs, so check that the ID is not already in use. Letters, digits, hyphens, and underscores only, because the ID becomes part of file names.' },
        { key: 'client.organizationName', label: 'Organization name', type: 'text', required: true },
        { key: 'client.industryDescription', label: 'Industry / business description', type: 'longtext' },
        { key: 'client.primaryContact.name', label: 'Primary contact name', type: 'text', required: true },
        { key: 'client.primaryContact.role', label: 'Primary contact role / title', type: 'text' },
        { key: 'client.primaryContact.email', label: 'Primary contact email', type: 'email', requiredGroup: 'contact',
          help: 'Email or phone is required so SCTCC can follow up.' },
        { key: 'client.primaryContact.phone', label: 'Primary contact phone', type: 'tel', requiredGroup: 'contact' },
        { key: 'client.otherContacts', label: 'Other contacts', type: 'repeat', itemLabel: 'Contact', min: 0, max: 10,
          idPrefix: 'contact', addLabel: 'Add contact',
          help: 'For example an IT lead, HR contact, or decision maker.',
          fields: [
            { key: 'name', label: 'Name', type: 'text' },
            { key: 'role', label: 'Role', type: 'text' },
            { key: 'email', label: 'Email', type: 'email' },
            { key: 'phone', label: 'Phone', type: 'tel' },
            { key: 'purpose', label: 'Purpose of contact', type: 'text' }
          ] },
        { key: 'preparedBy', label: 'Intake person (preparer)', type: 'text', required: true },
        { key: 'client.intakeDate', label: 'Intake date', type: 'date', required: true, notFuture: true, defaultToday: true },
        { key: 'client.inquiryNotes', label: 'How the inquiry arrived / inquiry notes', type: 'longtext' }
      ]
    },
    {
      id: 'audience',
      number: 2,
      title: 'Training audience',
      intro: 'Who will attend. Describe groups and roles only; do not record names, health details, or other personal information about individual employees.',
      fields: [
        { key: 'audience.participantCount', label: 'Approximate number of participants', type: 'count', required: true,
          help: 'Enter a number (12) or a range (10-15). Check Unknown if the client does not know yet.' },
        { key: 'audience.roles', label: 'Departments / job roles', type: 'repeat', itemLabel: 'Role or team', min: 0, max: 20,
          idPrefix: 'role', addLabel: 'Add role or team',
          fields: [
            { key: 'roleTeam', label: 'Role or team', type: 'text' },
            { key: 'approxCount', label: 'Approximate count', type: 'text' }
          ] },
        { key: 'audience.computerProficiency', label: 'Basic computer proficiency', type: 'choice',
          options: opts([['beginner', 'Beginner'], ['mixed', 'Mixed'], ['comfortable', 'Comfortable'], ['advanced', 'Advanced'], ['unknown', 'Unknown']]) },
        { key: 'audience.aiFamiliarity', label: 'Existing AI familiarity', type: 'choice',
          options: opts([['none', 'None'], ['some-tried', 'Some have tried it'], ['regular-users', 'Regular users'], ['mixed', 'Mixed'], ['unknown', 'Unknown']]) },
        { key: 'audience.experienceDifferences', label: 'Differences in learner experience', type: 'longtext' },
        { key: 'audience.accessibilityConsiderations', label: 'Accessibility or accommodation considerations', type: 'stateful', base: 'longtext',
          states: ['unknown', 'not-applicable'],
          help: 'Describe needs in general terms (for example "some participants use screen readers"). Do not record named individuals or medical details.' },
        { key: 'audience.constraints', label: 'Other audience constraints', type: 'longtext',
          help: 'For example shift schedules, union rules, or language needs.' }
      ]
    },
    {
      id: 'platform',
      number: 3,
      title: 'AI environment',
      intro: 'The AI platform the client has chosen and what employees can actually use. Record what the client says; never assume access or license details.',
      fields: [
        { key: 'platform.selected', label: 'Client-selected AI platform', type: 'choice', required: true,
          options: opts([['chatgpt', 'ChatGPT'], ['microsoft-copilot', 'Microsoft Copilot'], ['google-gemini', 'Google Gemini'], ['claude', 'Claude'], ['other', 'Other (specify)'], ['undecided', 'Undecided']]),
          help: 'Pick the one primary platform the training should center on. Note any others below.' },
        { key: 'platform.otherName', label: 'Other platform name', type: 'text', requiredWhenShown: true,
          showIf: function (r) { return r.platform.selected === 'other'; } },
        { key: 'platform.additionalPlatforms', label: 'Additional platforms in use', type: 'longtext' },
        { key: 'platform.edition', label: 'Edition / license', type: 'stateful', base: 'text', states: ['unknown'],
          help: 'Most platforms offer free or personal editions and business or enterprise editions with different features and data protections. Write down the edition the client names; mark Unknown if they are not sure.' },
        { key: 'platform.management', label: 'Consumer or organization-managed', type: 'choice',
          options: opts([['consumer', 'Consumer / personal accounts'], ['organization-managed', 'Organization-managed (business or enterprise)'], ['mixed', 'Mixed'], ['unknown', 'Unknown']]) },
        { key: 'platform.accountsProvisioned', label: 'Accounts already provisioned for trainees', type: 'choice',
          options: opts([['yes', 'Yes'], ['partly', 'Partly'], ['no', 'No'], ['unknown', 'Unknown']]) },
        { key: 'platform.currentUsage', label: 'Current usage', type: 'longtext' },
        { key: 'platform.permittedFeatures', label: 'Permitted features', type: 'stateful', base: 'longtext', states: ['unknown'],
          help: 'For example: file upload allowed, web search turned off, no image generation.' },
        { key: 'platform.integrations', label: 'Integrations in use', type: 'stateful', base: 'longtext', states: ['unknown', 'not-applicable'],
          help: 'For example Microsoft 365 or Google Workspace connections.' },
        { key: 'platform.systemsAccess', label: 'Systems the AI may need to reach', type: 'multi',
          exclusive: ['none-chat-only', 'unknown'], options: SYSTEM_OPTIONS, optionNotes: sensitiveNotes(),
          help: 'Many AI tools can connect to other company systems, such as reading email or files, or looking up records. These connections affect licensing, IT approval, and what data the training can use. Check every system the client hopes the AI will work with, even if it is not connected yet.' },
        { key: 'platform.systemsNotes', label: 'Connection details', type: 'longtext',
          help: 'Name the products (for example Outlook, SharePoint, Salesforce), say whether the AI is already connected to them, and who approves access.' },
        { key: 'platform.itRestrictions', label: 'IT restrictions', type: 'stateful', base: 'longtext', states: ['unknown'] },
        { key: 'platform.sandboxAvailable', label: 'Sandbox / test environment available', type: 'choice',
          options: opts([['yes', 'Yes'], ['no', 'No'], ['unknown', 'Unknown']]) },
        { key: 'platform.licensingFollowUp', label: 'Licensing needs follow-up', type: 'flagnote',
          flagLabel: 'Flag licensing or access details for follow-up', noteLabel: 'What needs to be confirmed' }
      ]
    },
    {
      id: 'processes',
      number: 4,
      title: 'Business processes and use cases',
      intro: 'The real, repeatable work the training should improve. Three entries are provided; add more as needed.',
      keyQuestion: KEY_QUESTION,
      fields: [
        { key: 'processes', label: 'Process entries', type: 'repeat', itemLabel: 'Process', min: 3, max: 25,
          idPrefix: 'proc', addLabel: 'Add process', titleKey: 'name',
          fields: [
            { key: 'name', label: 'Process name', type: 'text' },
            { key: 'roleTeam', label: 'Affected role / team', type: 'text' },
            { key: 'frequency', label: 'Frequency', type: 'choice',
              options: opts([['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['occasional', 'Occasional'], ['unknown', 'Unknown']]) },
            { key: 'frequencyNote', label: 'Frequency note', type: 'text' },
            { key: 'currentWorkflow', label: 'Current workflow', type: 'longtext' },
            { key: 'inputs', label: 'Typical inputs', type: 'longtext',
              help: 'Describe the kind of input (for example "customer emails"). Never paste real records or confidential content.' },
            { key: 'outputs', label: 'Desired outputs', type: 'longtext' },
            { key: 'painPoints', label: 'Bottlenecks / pain points', type: 'longtext' },
            { key: 'aiOpportunities', label: 'Opportunities for AI assistance', type: 'longtext' },
            { key: 'desiredOutcome', label: 'Desired improvement or observable outcome', type: 'longtext' },
            { key: 'toolsDependencies', label: 'Existing tools / systems and dependencies', type: 'longtext' },
            { key: 'systems', label: 'Systems this process uses', type: 'multi',
              exclusive: ['none-chat-only', 'unknown'], options: SYSTEM_OPTIONS, optionNotes: sensitiveNotes() },
            { key: 'restrictions', label: 'Restrictions', type: 'multi',
              options: opts([['confidential-data', 'Confidential data'], ['regulated-data', 'Regulated data'], ['human-review-required', 'Human review required'], ['no-client-data-in-ai', 'No client data in AI tools'], ['other', 'Other']]) },
            { key: 'restrictionNotes', label: 'Restriction notes', type: 'longtext' },
            { key: 'priority', label: 'Priority', type: 'choice',
              options: opts([['high', 'High'], ['medium', 'Medium'], ['low', 'Low'], ['undecided', 'Undecided']]) },
            { key: 'baseline', label: 'Known baseline measure', type: 'stateful', base: 'longtext', states: ['unknown', 'not-applicable'],
              help: 'Only what the client actually knows, for example "about 2 hours per weekly report".' }
          ] }
      ]
    },
    {
      id: 'objectives',
      number: 5,
      title: 'Training objectives',
      intro: 'These are the client’s stated needs. The instructor turns them into measurable learning outcomes later, in the course proposal.',
      fields: [
        { key: 'objectives.capabilitiesAfterTraining', label: 'What employees should be able to do after training', type: 'longtext', required: true,
          help: KEY_QUESTION },
        { key: 'objectives.priorityProcessIds', label: 'Priority use cases (from section 4)', type: 'processRefs',
          help: 'Only processes with a name appear here.' },
        { key: 'objectives.priorityOther', label: 'Other priority use cases', type: 'longtext' },
        { key: 'objectives.expectedBenefits', label: 'Expected benefits', type: 'longtext' },
        { key: 'objectives.successDescription', label: 'What success looks like to the client', type: 'longtext',
          help: 'A short summary. Section 8 captures success measures in detail.' },
        { key: 'objectives.outOfScope', label: 'Topics explicitly out of scope', type: 'longtext' }
      ]
    },
    {
      id: 'logistics',
      number: 6,
      title: 'Training logistics',
      intro: 'Practical constraints for delivery. Course length and homework are decided later by the instructor, not at intake.',
      fields: [
        { key: 'logistics.deliveryMode', label: 'Preferred delivery mode', type: 'choice',
          options: opts([['in-person', 'In person'], ['live-online', 'Live online'], ['hybrid', 'Hybrid'], ['undecided', 'Undecided']]) },
        { key: 'logistics.location', label: 'Location', type: 'stateful', base: 'text', states: ['not-applicable'],
          showIf: function (r) { return r.logistics.deliveryMode === 'in-person' || r.logistics.deliveryMode === 'hybrid'; } },
        { key: 'logistics.dateWindows', label: 'Possible dates or time windows', type: 'longtext' },
        { key: 'logistics.cohorts', label: 'Preferred cohort size / number of cohorts', type: 'stateful', base: 'text', states: ['unknown'] },
        { key: 'logistics.devices', label: 'Devices available to trainees', type: 'stateful', base: 'longtext', states: ['unknown'] },
        { key: 'logistics.network', label: 'Network / Wi-Fi availability', type: 'stateful', base: 'longtext', states: ['unknown'] },
        { key: 'logistics.requiredAccounts', label: 'Accounts trainees will need', type: 'stateful', base: 'longtext', states: ['unknown'] },
        { key: 'logistics.scheduleConstraints', label: 'Scheduling constraints', type: 'longtext' },
        { key: 'logistics.accessibilityNeeds', label: 'Accessibility needs for the session', type: 'stateful', base: 'longtext', states: ['unknown', 'not-applicable'],
          help: 'For example room access, captions, or screen reader compatibility.' },
        { key: 'logistics.otherConsiderations', label: 'Other operational considerations', type: 'longtext' }
      ]
    },
    {
      id: 'considerations',
      number: 7,
      title: 'Additional considerations',
      intro: 'Policies, privacy, and open questions.',
      warning: 'Never enter passwords, credentials, proprietary documents, or confidential client data in this form.',
      fields: [
        { key: 'considerations.aiPolicyExists', label: 'Organizational AI policy exists', type: 'choice',
          options: opts([['yes', 'Yes'], ['no', 'No'], ['in-development', 'In development'], ['unknown', 'Unknown']]) },
        { key: 'considerations.aiPolicySummary', label: 'AI policy restrictions summary', type: 'longtext' },
        { key: 'considerations.privacyConcerns', label: 'Privacy / confidentiality concerns', type: 'longtext' },
        { key: 'considerations.sampleData', label: 'Sample data permitted for training', type: 'choice',
          options: opts([['synthetic-only', 'Synthetic (made-up) data only'], ['sanitized-client-examples', 'Sanitized client examples'], ['public-data', 'Public data'], ['undecided', 'Undecided']]) },
        { key: 'considerations.approvalsNeeded', label: 'Approvals needed (client side)', type: 'stateful', base: 'longtext', states: ['unknown'] },
        { key: 'considerations.specialRequirements', label: 'Special requirements', type: 'longtext' },
        { key: 'considerations.knownRisks', label: 'Known risks', type: 'longtext' },
        { key: 'considerations.openQuestions', label: 'Unanswered questions for follow-up', type: 'repeat', itemLabel: 'Question', min: 0, max: 50,
          idPrefix: 'q', addLabel: 'Add question', titleKey: 'question',
          fields: [
            { key: 'question', label: 'Question', type: 'text' },
            { key: 'owner', label: 'Who will answer', type: 'choice', options: opts([['sctcc', 'SCTCC'], ['client', 'Client']]) },
            { key: 'notes', label: 'Notes', type: 'longtext' }
          ] },
        { key: 'considerations.otherNotes', label: 'Other notes', type: 'longtext' }
      ]
    },
    {
      id: 'assessment',
      number: 8,
      title: 'Training assessment and success measures',
      intro: 'Discussing success with the client is required. Formal assessment is optional.',
      fields: [
        { key: 'assessment.successIndicators', label: 'A. Desired indicators of success', type: 'multi', required: true,
          exclusive: ['not-yet-determined'],
          options: opts([
            ['basic-understanding', 'Basic understanding of the selected AI platform'],
            ['independent-task-completion', 'Independent completion of specified AI-assisted tasks'],
            ['improved-confidence', 'Improved employee confidence'],
            ['application-to-processes', 'Application to identified business processes'],
            ['responsible-use', 'Responsible AI use and adherence to organizational restrictions'],
            ['measurable-efficiency', 'Measurable efficiency / productivity improvements'],
            ['completion-documentation', 'Completion / participation documentation'],
            ['other', 'Other'],
            ['not-yet-determined', 'Not yet determined']
          ]),
          optionNotes: { 'measurable-efficiency': 'Measuring efficiency needs a valid baseline and follow-up data. Do not promise productivity gains without them.' } },
        { key: 'assessment.successIndicatorOther', label: 'Other indicator', type: 'text',
          showIf: function (r) { return includesAny(r.assessment.successIndicators, ['other']); } },
        { key: 'assessment.methods', label: 'B. Preferred assessment methods', type: 'multi',
          exclusive: ['no-formal-assessment', 'not-sure'],
          options: opts([
            ['no-formal-assessment', 'No formal assessment', 'Training includes practice and feedback, but no test.'],
            ['informal-checks', 'Informal knowledge checks', 'Quick ungraded questions during the session.'],
            ['pre-post-assessment', 'Pre- and post-training knowledge assessment', 'The same short quiz before and after, to show change.'],
            ['practical-demonstration', 'Practical skills demonstration', 'Each participant shows they can do a real task with the AI tool.'],
            ['scenario-based', 'Scenario-based assessment', 'Participants respond to a realistic work situation.'],
            ['final-project', 'Final applied project', 'A larger task applying the training to their own work.'],
            ['self-assessment', 'Participant self-assessment / confidence survey', 'Participants rate their own confidence and skills.'],
            ['supervisor-observation', 'Supervisor follow-up observations', 'Supervisors observe use on the job after training.'],
            ['not-sure', 'Not sure; request SCTCC recommendation', 'The instructor will recommend an approach in the proposal.']
          ]) },
        { key: 'assessment.proficiencyStandard', label: 'B. Minimum proficiency standard desired', type: 'choice',
          options: opts([['yes', 'Yes'], ['no', 'No'], ['undecided', 'Undecided']]) },
        { key: 'assessment.proficiencyExpectations', label: 'Proficiency expectations', type: 'longtext',
          help: 'Record the client’s words. SCTCC does not set a passing threshold at intake.',
          showIf: function (r) { return r.assessment.proficiencyStandard === 'yes'; } },
        { key: 'assessment.documentation', label: 'C. Requested documentation', type: 'multi',
          exclusive: ['none'],
          options: opts([
            ['attendance-record', 'Attendance record'],
            ['certificate-participation', 'Certificate of participation'],
            ['certificate-completion', 'Certificate of completion'],
            ['individual-results', 'Individual assessment results'],
            ['aggregate-results', 'Aggregate results'],
            ['skills-summary', 'Demonstrated-skills summary'],
            ['evaluation-summary', 'Course evaluation summary'],
            ['further-training', 'Further-training recommendations'],
            ['none', 'None'],
            ['other', 'Other']
          ]),
          optionNotes: {
            'individual-results': 'Privacy review needed: sharing individual results requires authorization and participant notice.',
            'certificate-participation': 'Certificates are subject to SCTCC approval and are not promised automatically.',
            'certificate-completion': 'Certificates are subject to SCTCC approval and are not promised automatically.'
          } },
        { key: 'assessment.documentationOther', label: 'Other documentation', type: 'text',
          showIf: function (r) { return includesAny(r.assessment.documentation, ['other']); } },
        { key: 'assessment.followUp.types', label: 'D. Follow-up evaluation', type: 'multi',
          exclusive: ['none', 'undecided'],
          options: opts([
            ['none', 'None'],
            ['participant-survey', 'Participant survey'],
            ['supervisor-feedback', 'Supervisor feedback'],
            ['workplace-task-review', 'Workplace task review'],
            ['process-improvement-evaluation', 'Business-process improvement evaluation'],
            ['undecided', 'Undecided']
          ]) },
        { key: 'assessment.followUp.addOnNote', type: 'note',
          text: 'Follow-up evaluation is a proposed add-on, not included by default.',
          showIf: followUpChosen },
        { key: 'assessment.followUp.timing', label: 'Preferred follow-up timing', type: 'choice',
          options: opts([['30-days', '30 days'], ['60-days', '60 days'], ['90-days', '90 days'], ['other', 'Other']]),
          showIf: followUpChosen },
        { key: 'assessment.followUp.timingOther', label: 'Other timing', type: 'text',
          showIf: function (r) { return followUpChosen(r) && r.assessment.followUp.timing === 'other'; } },
        { key: 'assessment.followUp.measures', label: 'Desired follow-up measures', type: 'longtext',
          showIf: followUpChosen },
        { key: 'assessment.observableIndicators', label: 'E. Observable success indicators', type: 'repeat', itemLabel: 'Indicator', min: 0, max: 25,
          idPrefix: 'ind', addLabel: 'Add indicator',
          help: 'Link a client objective to something observable. Examples: "Independently refine a professional email" with evidence "before/after drafts"; "Compare task time against a valid baseline" with evidence "timed task log".',
          fields: [
            { key: 'objective', label: 'Client objective', type: 'longtext', max: 1000 },
            { key: 'behavior', label: 'Task or behavior', type: 'longtext', max: 1000 },
            { key: 'evidence', label: 'Evidence', type: 'longtext', max: 1000 },
            { key: 'measurement', label: 'Possible measurement', type: 'longtext', max: 1000 }
          ] },
        { key: 'assessment.howClientRecognizesSuccess', label: 'How the client will recognize successful training', type: 'longtext', required: true,
          help: 'The required success conversation, in the client’s own words.' }
      ]
    }
  ];

  var HANDOFF_FIELDS = [
    { key: 'handoff.reviewer', label: 'Reviewed by (manager)', type: 'text' },
    { key: 'handoff.reviewDate', label: 'Review date', type: 'date' },
    { key: 'handoff.assignedInstructor', label: 'Assigned instructor', type: 'text' },
    { key: 'handoff.notes', label: 'Handoff notes', type: 'longtext' }
  ];

  /* ---------- helpers ---------- */

  function maxFor(def) {
    if (def.max && def.type !== 'repeat') { return def.max; }
    if (def.type === 'stateful') { return LIMITS[def.base]; }
    return LIMITS[def.type] || LIMITS.text;
  }

  function allTopFields() {
    var out = [];
    SECTIONS.forEach(function (s) { s.fields.forEach(function (f) { out.push(f); }); });
    HANDOFF_FIELDS.forEach(function (f) { out.push(f); });
    return out;
  }

  function sectionOf(key) {
    for (var i = 0; i < SECTIONS.length; i++) {
      for (var j = 0; j < SECTIONS[i].fields.length; j++) {
        if (SECTIONS[i].fields[j].key === key) { return SECTIONS[i]; }
      }
    }
    return null;
  }

  function getPath(obj, path) {
    var parts = String(path).split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || typeof cur !== 'object' || !Object.prototype.hasOwnProperty.call(cur, parts[i])) { return undefined; }
      cur = cur[parts[i]];
    }
    return cur;
  }

  function setPath(obj, path, value) {
    var parts = String(path).split('.');
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      var p = parts[i];
      if (p === '__proto__' || p === 'constructor' || p === 'prototype') { return; }
      if (cur[p] === null || typeof cur[p] !== 'object') { cur[p] = {}; }
      cur = cur[p];
    }
    var last = parts[parts.length - 1];
    if (last === '__proto__' || last === 'constructor' || last === 'prototype') { return; }
    cur[last] = value;
  }

  function randomId(prefix) {
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    var out = '';
    var c = root.crypto;
    if (c && c.getRandomValues) {
      var buf = new Uint8Array(8);
      c.getRandomValues(buf);
      for (var i = 0; i < buf.length; i++) { out += chars.charAt(buf[i] % chars.length); }
    } else {
      for (var j = 0; j < 8; j++) { out += chars.charAt(Math.floor(Math.random() * chars.length)); }
    }
    return prefix + '-' + out;
  }

  function blankValue(def) {
    switch (def.type) {
      case 'date': return null;
      case 'multi': return [];
      case 'processRefs': return [];
      case 'stateful': return { value: '', state: '' };
      case 'count': return { raw: '', kind: '', min: null, max: null };
      case 'flagnote': return { flag: false, note: '' };
      case 'repeat': return [];
      case 'note': return undefined;
      default: return '';
    }
  }

  function blankItem(def, order) {
    var item = { id: randomId(def.idPrefix || 'item'), order: order };
    def.fields.forEach(function (f) { item[f.key] = blankValue(f); });
    return item;
  }

  function localDate(d) {
    d = d || new Date();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    return d.getFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (day.length < 2 ? '0' + day : day);
  }

  function blankRecord(now) {
    now = now || new Date();
    var rec = {
      schemaVersion: SCHEMA_VERSION,
      recordType: RECORD_TYPE,
      classification: 'internal',
      engagementId: '',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      preparedBy: '',
      revision: 0,
      status: 'draft',
      revisionHistory: [],
      client: {}, audience: {}, platform: {}, processes: [], objectives: {}, logistics: {},
      considerations: {}, assessment: {}, handoff: {}
    };
    allTopFields().forEach(function (f) {
      if (f.type === 'note') { return; }
      var v = blankValue(f);
      if (f.type === 'repeat') {
        for (var i = 0; i < (f.min || 0); i++) { v.push(blankItem(f, i + 1)); }
      }
      if (f.defaultToday) { v = localDate(now); }
      setPath(rec, f.key, v);
    });
    return rec;
  }

  function isFilled(def, v) {
    switch (def.type) {
      case 'multi': case 'processRefs': case 'repeat': return Array.isArray(v) && v.length > 0;
      case 'stateful': return !!(v && (v.state === 'unknown' || v.state === 'not-applicable' || v.state === 'undecided' || (v.value && v.value.trim())));
      case 'count': return !!(v && (v.kind === 'exact' || v.kind === 'range' || v.kind === 'unknown'));
      case 'flagnote': return !!(v && (v.flag || (v.note && v.note.trim())));
      case 'date': return !!v;
      case 'note': return false;
      default: return typeof v === 'string' && v.trim() !== '';
    }
  }

  function itemHasContent(def, item) {
    return def.fields.some(function (f) { return isFilled(f, item[f.key]); });
  }

  function isShown(def, record, item) {
    return typeof def.showIf !== 'function' || !!def.showIf(record, item);
  }

  function fieldByKey(key) {
    var all = allTopFields();
    for (var i = 0; i < all.length; i++) { if (all[i].key === key) { return all[i]; } }
    return null;
  }

  /* Required items for "Intake Complete". Each has a section, a label,
     the path to focus, and a test. */
  function requiredChecks() {
    var checks = [];
    allTopFields().forEach(function (f) {
      if (f.required) {
        checks.push({
          id: f.key, section: sectionOf(f.key) ? sectionOf(f.key).id : 'review', label: f.label, focus: f.key,
          test: function (r) { return isFilled(f, getPath(r, f.key)); }
        });
      }
      if (f.requiredWhenShown) {
        checks.push({
          id: f.key, section: sectionOf(f.key).id, label: f.label, focus: f.key,
          test: function (r) { return !isShown(f, r) || isFilled(f, getPath(r, f.key)); }
        });
      }
    });
    checks.push({
      id: 'contact-method', section: 'client', label: 'Primary contact email or phone', focus: 'client.primaryContact.email',
      test: function (r) {
        var c = r.client.primaryContact;
        return !!((c.email && c.email.trim()) || (c.phone && c.phone.trim()));
      }
    });
    checks.push({
      id: 'process-named', section: 'processes', label: 'At least one named business process', focus: 'processes.0.name',
      test: function (r) { return r.processes.some(function (p) { return p.name && p.name.trim(); }); }
    });
    var order = SECTIONS.map(function (s) { return s.id; });
    checks.sort(function (a, b) { return order.indexOf(a.section) - order.indexOf(b.section); });
    return checks;
  }

  function optionLabel(def, value) {
    var options = def.options || [];
    for (var i = 0; i < options.length; i++) { if (options[i].value === value) { return options[i].label; } }
    return value;
  }

  var api = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    RECORD_TYPE: RECORD_TYPE,
    LIMITS: LIMITS,
    STATUS_OPTIONS: STATUS_OPTIONS,
    STATE_LABELS: STATE_LABELS,
    SYSTEM_OPTIONS: SYSTEM_OPTIONS,
    SENSITIVE_SYSTEMS: SENSITIVE_SYSTEMS,
    SECTIONS: SECTIONS,
    HANDOFF_FIELDS: HANDOFF_FIELDS,
    KEY_QUESTION: KEY_QUESTION,
    allTopFields: allTopFields,
    fieldByKey: fieldByKey,
    sectionOf: sectionOf,
    maxFor: maxFor,
    getPath: getPath,
    setPath: setPath,
    randomId: randomId,
    blankValue: blankValue,
    blankItem: blankItem,
    blankRecord: blankRecord,
    localDate: localDate,
    isFilled: isFilled,
    isShown: isShown,
    itemHasContent: itemHasContent,
    requiredChecks: requiredChecks,
    optionLabel: optionLabel
  };

  root.SCTCC = root.SCTCC || {};
  root.SCTCC.intakeFields = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
})(typeof window !== 'undefined' ? window : globalThis);
