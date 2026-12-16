/*
 * Client Training Intake: interview guidance (change proposal 1, approved 2026-12-16).
 *
 * Wording only. SCTCC staff can edit the questions, ideas, terms, and examples
 * here without touching the form logic. Nothing in this file is saved in the
 * record or printed in the PDF.
 */
(function (root) {
  'use strict';

  /* Suggested questions for each section, in the order a conversation usually runs. */
  var QUESTIONS = {
    client: [
      'Tell me a little about your organization and what it does.',
      'Who is the main person we should work with on this training?',
      'Who will make the final decision on the training?',
      'Who in IT or security should we talk to about the AI tool?',
      'What prompted you to look for AI training now?'
    ],
    audience: [
      'About how many people would attend?',
      'Which jobs or teams would attend?',
      'How comfortable are they with computers in general?',
      'Has anyone already used AI tools, at work or at home?',
      'Are there big differences in experience between people or teams?',
      'Are there shift, language, or accessibility needs we should plan for?'
    ],
    platform: [
      'Which AI tool has the company chosen, or is that still open?',
      'Is it a company-managed (business or enterprise) account, or are people using personal accounts?',
      'Do the people being trained already have accounts? Who manages the licenses?',
      'Which company systems should the AI be able to work with, such as email, files, your CRM, or databases?',
      'Is the AI already connected to any of those systems?',
      'Has IT turned any features on or off, or set rules about what can be used?',
      'Is there a test or practice account we could use during training?'
    ],
    processes: [
      'Walk me through a task your team does every day or every week.',
      'Where does that task slow down or cause frustration?',
      'What information goes in, and what comes out at the end?',
      'Which systems or files does the task use?',
      'Who checks the result before it is used?',
      'Is any of that information confidential, regulated, or customer data?',
      'If AI helped with this, what would be different?',
      'Do you know roughly how long it takes today?'
    ],
    objectives: [
      'What should employees be able to do after training that they cannot do today?',
      'Which of the tasks we discussed matters most?',
      'What benefits are you hoping for?',
      'Is there anything you specifically do not want covered?'
    ],
    logistics: [
      'Would you prefer in person, live online, or a mix?',
      'Where could training happen, and are there dates or times that work best?',
      'Will everyone have a laptop and a working login on the day?',
      'Is the network or Wi-Fi reliable where training would happen?',
      'Are there busy periods we should avoid?'
    ],
    considerations: [
      'Do you have a written AI policy or guidelines?',
      'What information must never go into an AI tool?',
      'Could we use made-up or cleaned-up examples of your real work in exercises?',
      'Who has to approve the training plan on your side?',
      'Is there anything that could get in the way, such as licenses, approvals, or timing?'
    ],
    assessment: [
      'How will you know the training worked?',
      'What would you like to see people doing differently a month later?',
      'Do you want any kind of test or skills check, or none?',
      'Do you need attendance records or certificates?',
      'Should we check back after 30, 60, or 90 days?'
    ]
  };

  /* Section 4 "Need ideas?" list: common uses by department. */
  var IDEAS = [
    { area: 'Customer service', uses: 'Drafting replies, summarizing tickets, finding answers in approved help articles' },
    { area: 'Sales', uses: 'Preparing for calls, writing follow-up emails, updating CRM notes' },
    { area: 'Finance and purchasing', uses: 'Checking invoices against policy, summarizing reports, drafting vendor emails' },
    { area: 'HR', uses: 'Answering policy and benefits questions, drafting job descriptions and onboarding material' },
    { area: 'Operations and manufacturing', uses: 'Looking up SOPs and safety documents, writing maintenance and quality reports' },
    { area: 'IT and software', uses: 'Help-desk answers, writing and reviewing code, documentation, bug triage' },
    { area: 'Marketing and communications', uses: 'First drafts of newsletters, social posts, and product descriptions' },
    { area: 'Management and admin', uses: 'Meeting summaries, planning documents, turning notes into action items' },
    { area: 'Research', uses: 'Monitoring competitors, regulations, prices, and suppliers on public websites' }
  ];

  /* Plain-language terms, shown from the Terms button. */
  var TERMS = [
    { term: 'AI platform', def: 'The AI product the client uses, such as ChatGPT, Microsoft Copilot, Google Gemini, or Claude.' },
    { term: 'Consumer vs. business or enterprise edition', def: 'Free or personal versions are meant for individuals. Business and enterprise editions are managed by the company and usually add admin controls, data protections, and connections to company systems.' },
    { term: 'License', def: 'A paid seat that lets one person use a business or enterprise edition.' },
    { term: 'Integration or connector', def: 'A link that lets the AI read from or act in another system, such as email, files, or a CRM.' },
    { term: 'Sandbox or test environment', def: 'A practice account or space where people can try the AI without touching real data.' },
    { term: 'Prompt', def: 'The instructions or question a person types to the AI.' },
    { term: 'Hallucination', def: 'When the AI states something that sounds right but is wrong or made up. A reason people must check its work.' },
    { term: 'Human review', def: 'A person checks the AI’s output before it is used or sent.' },
    { term: 'Baseline measure', def: 'How long or how well a task is done today, so improvement can be measured later.' },
    { term: 'Synthetic vs. sanitized data', def: 'Synthetic data is made up. Sanitized data is real data with names and confidential details removed.' },
    { term: 'CRM', def: 'Customer relationship management system, where sales and customer contacts are tracked (for example Salesforce or HubSpot).' },
    { term: 'ERP', def: 'Enterprise resource planning system for finance, purchasing, and inventory (for example SAP or NetSuite).' }
  ];

  /* Example answers, shown behind a field's (i) button. Keys are field keys; repeat sub-fields use "list.field". */
  var EXAMPLES = {
    'client.industryDescription': 'Regional distributor of office supplies with 85 employees in two locations.',
    'client.inquiryNotes': 'Met at a chamber of commerce event; wants training before the spring busy season.',
    'audience.experienceDifferences': 'Managers use AI weekly; most front-line staff have never tried it.',
    'audience.constraints': 'Customer service must keep phones covered, so they need two sessions.',
    'platform.currentUsage': 'Managers have licenses and use it for email; staff do not have access yet.',
    'platform.permittedFeatures': 'Chat in Outlook and Word is allowed; web search and image creation are turned off.',
    'platform.systemsNotes': 'Wants it to read SharePoint policies and draft replies in Outlook. Not connected yet; the IT manager approves access.',
    'platform.itRestrictions': 'No customer account numbers or pricing in prompts.',
    'processes.currentWorkflow': 'Export the weekly inventory report, review it by hand, then email the items to reorder to the purchasing lead.',
    'processes.inputs': 'Inventory spreadsheet export (describe it; do not paste it).',
    'processes.outputs': 'A short summary email listing items to reorder.',
    'processes.painPoints': 'Takes most of Monday morning and items are sometimes missed.',
    'processes.aiOpportunities': 'Draft the summary from a cleaned-up table for a person to check.',
    'processes.desiredOutcome': 'Summary ready in under 30 minutes and checked by a person.',
    'processes.baseline': 'About 3 hours a week, estimated by the manager.',
    'objectives.capabilitiesAfterTraining': 'Draft and check routine emails and summaries with the AI, and know what must not go into it.',
    'objectives.expectedBenefits': 'Less time on routine writing and a more consistent tone with customers.',
    'objectives.outOfScope': 'Programming, data analysis, and building custom AI tools.',
    'logistics.dateWindows': 'February, Tuesday or Thursday mornings, avoiding month-end.',
    'considerations.aiPolicySummary': 'Draft policy bans customer data in public AI tools; business edition allowed.',
    'considerations.knownRisks': 'Licenses may not arrive before the training date.',
    'assessment.howClientRecognizesSuccess': 'Purchasing finishes the weekly summary before 10 a.m. Monday, and customer replies sound consistent.'
  };

  var api = { QUESTIONS: QUESTIONS, IDEAS: IDEAS, TERMS: TERMS, EXAMPLES: EXAMPLES };
  root.SCTCC = root.SCTCC || {};
  root.SCTCC.intakeGuidance = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
})(typeof window !== 'undefined' ? window : globalThis);
