import { ViolenceType } from '../common/enums';
import { GuidanceContent } from '../modules/guidance/guidance.entity';

/**
 * STARTER CONTENT ONLY. Written in plain language as a placeholder. It must be
 * reviewed and corrected by medical and legal professionals for each launch
 * region (and translated by native speakers) before the platform goes live.
 */
const callForHelp =
  'If you are in danger right now, call the emergency numbers shown at the top of this page. You can also use this site to find the nearest police station, health facility, women\'s affairs office or legal aid service.';

export const SEED_GUIDANCE: Record<ViolenceType, GuidanceContent> = {
  [ViolenceType.SEXUAL]: {
    title: 'Sexual violence and rape',
    summary:
      'What happened is not your fault. You decide what to do next. Some medical care works best when it starts quickly, so it is worth getting to a health facility as soon as you can, even if you are not sure you want to report.',
    urgentSteps: [
      'Go to a hospital or health centre as soon as possible — ideally within 72 hours (3 days). Medicine that can prevent HIV (PEP) must start within 72 hours, and emergency contraception works best when taken early.',
      'Ask for "post-rape care" or "care after sexual assault". You do not have to report to the police to receive medical care.',
      'If you are injured or bleeding, go to emergency care now.',
    ],
    whatToDo: [
      'Go to a safe place and, if you can, contact someone you trust.',
      'Tell the health worker what happened so they can check for injuries and offer tests and treatment for infections and pregnancy.',
      'Ask the health facility for a medical report or certificate. It can be used later if you decide to report.',
      'Write down what you remember — date, time, place, what was said — when you feel able to.',
      'Consider talking to a counsellor. Feeling numb, afraid, angry or ashamed is a normal reaction.',
    ],
    whatNotToDo: [
      'If you may report, try not to wash, bathe, use the toilet, brush your teeth or change clothes before the medical exam, if you can manage it.',
      'Do not throw away clothes or bedding: put each item in a separate paper bag (not plastic).',
      'Do not blame yourself. Nothing you did, wore or said makes it your fault.',
    ],
    evidenceTips: [
      'Keep clothes in paper bags, one item per bag.',
      'Save messages, call logs or photos related to what happened. Do not delete them.',
      'Take photos of visible injuries, with a date if possible, and keep them somewhere safe.',
      'Keep any medical report and the names of health workers you saw.',
    ],
    rights: [
      'You have the right to medical care whether or not you report.',
      'You have the right to be treated with respect and privacy by health workers and police.',
      'You have the right to decide whether to report, and to get information about the process.',
      'You have the right to legal help. Ask a legal aid service about your options.',
    ],
    whoToContact: `Health facility (first), then if you choose: police, women's affairs office, legal aid. ${callForHelp}`,
  },
  [ViolenceType.PHYSICAL]: {
    title: 'Physical violence',
    summary:
      'Being hit, kicked, choked, burned or hurt in any way is violence and is not your fault. Your safety comes first.',
    urgentSteps: [
      'If you are badly hurt, had your neck squeezed or lost consciousness, get medical care immediately — some injuries are not visible at first.',
      'If the person is still near you and you are in danger, get to a safe place and call for help.',
    ],
    whatToDo: [
      'Get your injuries checked and ask the health worker to write them down in a medical report.',
      'Tell someone you trust what happened.',
      'Think about a safe place you could go if it happens again.',
      'When ready, decide whether you want to report to the police or a women\'s affairs office.',
    ],
    whatNotToDo: [
      'Do not try to fight back if it could put you in more danger — your safety matters most.',
      'Do not wait to get medical help for head, neck or stomach injuries.',
    ],
    evidenceTips: [
      'Photograph injuries over several days as bruises change.',
      'Keep medical reports and receipts.',
      'Write down dates and what happened each time.',
      'Note any witnesses.',
    ],
    rights: [
      'You have the right to be safe and to live without violence.',
      'You have the right to report and to ask for protection.',
      'You have the right to medical care and to a medical report.',
    ],
    whoToContact: `Health facility, police, women's affairs office, legal aid. ${callForHelp}`,
  },
  [ViolenceType.DOMESTIC]: {
    title: 'Violence at home or from a partner',
    summary:
      'Violence from a husband, partner, ex-partner or family member is never acceptable. It often happens in a pattern and can get worse over time. You can plan for your safety even if you are not ready to leave.',
    urgentSteps: [
      'If you are in danger now, leave the room or house if you safely can and call for help.',
      'Avoid rooms with weapons or no exit (like the kitchen or bathroom) during an argument.',
    ],
    whatToDo: [
      'Make a safety plan: who you can call, where you can go, a code word with someone you trust.',
      'Keep a small bag ready (ID, money, phone, medicines, important papers, children\'s documents) at a trusted person\'s house.',
      'Learn the numbers of the nearest police station and women\'s affairs office.',
      'Talk to a counsellor or a support group — you are not alone.',
    ],
    whatNotToDo: [
      'Do not let the person know you are planning to leave if that could put you in danger.',
      'Do not leave this website open or your history visible — use the Quick exit button and private browsing.',
    ],
    evidenceTips: [
      'Keep a private diary of incidents with dates, if it is safe to do so.',
      'Save threatening messages; store copies somewhere the person cannot reach.',
      'Keep medical reports for any injuries.',
    ],
    rights: [
      'Violence inside marriage or a family is still violence.',
      'You have the right to ask for protection and to report.',
      'You have the right to legal advice about separation, children and property.',
    ],
    whoToContact: `Women's affairs office, police, legal aid, shelters (by phone). ${callForHelp}`,
  },
  [ViolenceType.EMOTIONAL]: {
    title: 'Emotional and psychological abuse',
    summary:
      'Constant insults, threats, humiliation, control over who you see or where you go, and making you feel afraid are forms of abuse. They can harm your health as much as physical violence.',
    urgentSteps: ['If you have thoughts of harming yourself, talk to someone now and call the emergency numbers.'],
    whatToDo: [
      'Name what is happening — it is not your fault.',
      'Stay connected with friends or family you trust.',
      'Talk to a counsellor or therapist; you can book one on this site, even anonymously.',
      'If threats increase, make a safety plan.',
    ],
    whatNotToDo: ['Do not isolate yourself.', 'Do not believe that you deserve this treatment.'],
    evidenceTips: [
      'Save threatening or insulting messages and voice notes.',
      'Write down incidents with dates.',
    ],
    rights: ['You have the right to respect and to make your own choices.', 'Threats can be reported.'],
    whoToContact: `Counsellor or therapist, women's affairs office, legal aid. ${callForHelp}`,
  },
  [ViolenceType.ECONOMIC]: {
    title: 'Economic abuse',
    summary:
      'Taking your money, stopping you from working, refusing to provide for basic needs or taking your property are forms of abuse.',
    urgentSteps: [],
    whatToDo: [
      'If possible, keep some money and copies of important documents in a safe place.',
      'Find out about your rights to property and maintenance from a legal aid service.',
      'Ask about financial support programs, including the support fund on this site.',
    ],
    whatNotToDo: ['Do not sign documents you do not understand or agree with.'],
    evidenceTips: ['Keep copies of bank records, property papers and pay slips.', 'Write down when money or property was taken.'],
    rights: ['You have rights to property and support. A lawyer can explain them for your situation.'],
    whoToContact: `Legal aid, women's affairs office. ${callForHelp}`,
  },
  [ViolenceType.CHILD_ABUSE]: {
    title: 'Abuse of a child',
    summary:
      'If a child is being harmed, acting quickly protects them. Children are never to blame. Believe the child and stay calm.',
    urgentSteps: [
      'If the child is in danger or injured, get them to safety and medical care now.',
      'For sexual abuse, take the child to a health facility as soon as possible — ideally within 72 hours.',
    ],
    whatToDo: [
      'Listen calmly and tell the child they did the right thing by telling you.',
      'Write down what the child said in their own words, without asking leading questions.',
      'Report to the police or the women, children and youth affairs office.',
      'Get support for the child from a counsellor experienced with children.',
    ],
    whatNotToDo: [
      'Do not confront the suspected abuser in front of the child.',
      'Do not make the child repeat the story many times.',
      'Do not promise to keep it a secret.',
    ],
    evidenceTips: ['Keep clothes in paper bags.', 'Keep medical reports.', 'Save messages or photos sent to the child.'],
    rights: [
      'Children have the right to protection from all forms of violence.',
      'Cases involving children may have special reporting rules. Staff on this platform follow them.',
    ],
    whoToContact: `Police, women, children and youth affairs office, health facility. ${callForHelp}`,
  },
  [ViolenceType.ONLINE]: {
    title: 'Online and technology-facilitated abuse',
    summary:
      'Sharing or threatening to share private photos, blackmail, stalking through your phone, fake accounts and online harassment are abuse.',
    urgentSteps: ['If someone is threatening to share private images, do not pay or send more images. Get help.'],
    whatToDo: [
      'Take screenshots that show the content, the account name and the date.',
      'Report the content and account to the platform (Facebook, Telegram, TikTok, etc.).',
      'Change your passwords and turn on two-step login on your accounts.',
      'Check your phone for apps you did not install and location sharing you did not turn on.',
    ],
    whatNotToDo: ['Do not delete the messages before saving evidence.', 'Do not reply to threats.'],
    evidenceTips: [
      'Screenshot everything with dates and usernames visible.',
      'Save links (URLs) to the posts or profiles.',
      'Upload copies to the evidence section of your report so they are stored safely.',
    ],
    rights: ['Sharing private images without consent and online threats can be reported.'],
    whoToContact: `Police, legal aid. ${callForHelp}`,
  },
  [ViolenceType.TRAFFICKING]: {
    title: 'Trafficking and exploitation',
    summary:
      'Being tricked, forced or moved for work, sex or marriage, having your documents taken, or being unable to leave are signs of trafficking.',
    urgentSteps: ['If you are being held against your will, contact the police or emergency number as soon as it is safe.'],
    whatToDo: [
      'Try to keep a copy of your ID or passport.',
      'Share where you are with someone you trust.',
      'Contact the police or an organisation that helps people who were trafficked.',
    ],
    whatNotToDo: ['Do not trust brokers who ask you to hide the trip or travel without documents.'],
    evidenceTips: ['Keep contracts, messages and names of brokers or agencies.', 'Note addresses and phone numbers.'],
    rights: ['You have the right to protection and to be treated as a victim, not a criminal.'],
    whoToContact: `Police, NGOs that support trafficked people, legal aid. ${callForHelp}`,
  },
  [ViolenceType.HARMFUL_PRACTICES]: {
    title: 'Forced or early marriage and other harmful practices',
    summary:
      'Being forced to marry, abducted for marriage, or put through practices like cutting are violations of your rights.',
    urgentSteps: ['If a forced marriage or abduction is about to happen, contact the police or women\'s affairs office now.'],
    whatToDo: [
      'Tell a teacher, health worker or trusted adult.',
      'Contact the women\'s affairs office or police — they can intervene.',
      'Get medical care for any injuries.',
    ],
    whatNotToDo: ['Do not go alone to meet people involved if you feel unsafe.'],
    evidenceTips: ['Write down names, dates and places.', 'Keep messages about the planned marriage.'],
    rights: ['You have the right to choose if and when to marry.', 'Harmful practices can be reported.'],
    whoToContact: `Women's affairs office, police, health facility. ${callForHelp}`,
  },
  [ViolenceType.OTHER]: {
    title: 'Something else happened',
    summary:
      'Not every experience fits a category. If something made you feel unsafe, hurt or controlled, you deserve support.',
    urgentSteps: [],
    whatToDo: [
      'Talk to someone you trust or a counsellor.',
      'Use the directory to find services near you.',
      'Ask the assistant on this site what your options are.',
    ],
    whatNotToDo: ['Do not feel you have to "prove" anything before asking for help.'],
    evidenceTips: ['Write down what happened, with dates.', 'Save messages and photos.'],
    rights: ['You have the right to be safe and to get help.'],
    whoToContact: `Women's affairs office, legal aid, counsellors. ${callForHelp}`,
  },
};
