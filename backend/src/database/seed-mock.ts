import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { randomBytes } from 'crypto';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { loadEnvFile } from '../config/load-env';
import {
  ApplicationStatus,
  CommentStatus,
  EventStatus,
  FundDirection,
  FundTxStatus,
  PostStatus,
  Role,
  SessionMode,
  SessionType,
} from '../common/enums';
import { Comment, Post } from '../modules/community/community.entities';
import { FundTransaction } from '../modules/donations/donations.entities';
import { ServiceOffer } from '../modules/help/help.entities';
import { Institution } from '../modules/institutions/institution.entity';
import { PlatformEvent } from '../modules/events/events.module';
import { AvailabilitySlot, SupportGroup, TherapistProfile } from '../modules/therapy/therapy.entities';
import { User } from '../modules/users/user.entity';
import { UsersService } from '../modules/users/users.service';

/**
 * MOCK DATA for local demos only: sample therapists with open times, support
 * groups, stories, events and fund money. Every account starts with "mock_"
 * and every text says it is a sample. Run: npm run seed:mock
 * Never run this against a production database.
 */
const log = new Logger('SeedMock');
const SAMPLE = 'Sample profile for testing — not a real therapist. ';

const THERAPISTS: Partial<TherapistProfile>[] = [
  {
    displayName: 'Dr. Hana Tesfaye',
    bio: `${SAMPLE}Clinical psychologist with 12 years of experience supporting survivors of sexual and domestic violence. I work gently and at your pace, using trauma-focused CBT. Nothing you say leaves the room.`,
    specialties: ['Sexual violence', 'Trauma', 'PTSD', 'Anxiety'],
    languages: ['am', 'en'],
    gender: 'female',
    pricePerSession: 0,
    offersFreeSessions: true,
    donatedSessionsPerMonth: 6,
    modes: [SessionMode.ONLINE, SessionMode.IN_PERSON],
    sessionTypes: [SessionType.VIDEO, SessionType.VOICE],
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    practiceAddress: 'Sample Counselling Centre, Bole, 2nd floor',
  },
  {
    displayName: 'Meseret Alemu',
    bio: `${SAMPLE}Counsellor specialised in violence at home and in relationships. I help people plan for safety, rebuild confidence and deal with fear and guilt.`,
    specialties: ['Domestic violence', 'Safety planning', 'Self-esteem'],
    languages: ['am', 'om'],
    gender: 'female',
    pricePerSession: 300,
    offersFreeSessions: true,
    donatedSessionsPerMonth: 4,
    modes: [SessionMode.ONLINE],
    sessionTypes: [SessionType.VIDEO, SessionType.VOICE],
    region: 'Oromia',
    city: 'Adama',
  },
  {
    displayName: 'Dr. Lemlem Gebru',
    bio: `${SAMPLE}Psychiatrist. I support people with depression, sleep problems and trauma after violence, and can advise on medication when it helps.`,
    specialties: ['Depression', 'Trauma', 'Sleep problems'],
    languages: ['ti', 'am', 'en'],
    gender: 'female',
    pricePerSession: 500,
    offersFreeSessions: false,
    modes: [SessionMode.ONLINE, SessionMode.IN_PERSON],
    sessionTypes: [SessionType.VIDEO, SessionType.VOICE],
    region: 'Tigray',
    city: 'Mekelle',
    practiceAddress: 'Sample Health Clinic, Kebele 14',
  },
  {
    displayName: 'Abebe Kebede',
    bio: `${SAMPLE}Family therapist. I work with young people and families after abuse, including children and teenagers, always with a parent or guardian's consent.`,
    specialties: ['Children & teenagers', 'Family', 'Child abuse'],
    languages: ['am', 'en'],
    gender: 'male',
    pricePerSession: 250,
    offersFreeSessions: true,
    donatedSessionsPerMonth: 2,
    modes: [SessionMode.ONLINE],
    sessionTypes: [SessionType.VIDEO, SessionType.VOICE],
    region: 'Amhara',
    city: 'Bahir Dar',
  },
  {
    displayName: 'Chaltu Bekele',
    bio: `${SAMPLE}Social worker and counsellor. I support survivors of trafficking and forced marriage, and help connect you with shelters and legal aid.`,
    specialties: ['Trafficking', 'Forced marriage', 'Practical support'],
    languages: ['om', 'am'],
    gender: 'female',
    pricePerSession: 0,
    offersFreeSessions: true,
    modes: [SessionMode.ONLINE, SessionMode.IN_PERSON],
    sessionTypes: [SessionType.VIDEO, SessionType.VOICE],
    region: 'Oromia',
    city: 'Jimma',
    practiceAddress: 'Sample Women’s Centre, near the bus station',
  },
  {
    displayName: 'Sara Haile',
    bio: `${SAMPLE}Counsellor for online abuse and harassment: threats, leaked images, stalking. Practical steps plus emotional support.`,
    specialties: ['Online abuse', 'Harassment', 'Anxiety'],
    languages: ['en', 'am'],
    gender: 'female',
    pricePerSession: 200,
    offersFreeSessions: true,
    donatedSessionsPerMonth: 3,
    modes: [SessionMode.ONLINE],
    sessionTypes: [SessionType.VIDEO, SessionType.VOICE],
    region: 'Addis Ababa',
    city: 'Addis Ababa',
  },
];

const GROUPS = [
  {
    therapist: 0,
    name: 'Healing together (women, Amharic)',
    description: 'A small, closed group for women who experienced sexual violence. We share only what we want to. Sample group for testing.',
    language: 'am',
    mode: SessionMode.ONLINE,
    schedule: 'Every Wednesday, 18:00–19:30',
    meetingDetails: 'Sessions are secure group calls on this site. Join from My space → Sessions.',
    capacity: 8,
    pricePerSession: 0,
  },
  {
    therapist: 1,
    name: 'After leaving: life after an abusive relationship',
    description: 'Support for people rebuilding life after domestic violence: safety, money, children, confidence. Sample group for testing.',
    language: 'om',
    mode: SessionMode.ONLINE,
    schedule: 'Saturdays, 10:00–11:30',
    meetingDetails: 'Voice is fine. Cameras are never required.',
    capacity: 10,
    pricePerSession: 150,
  },
  {
    therapist: 4,
    name: 'Safe circle — Jimma',
    description: 'An in-person group at a women’s centre, with tea and childcare. Sample group for testing.',
    language: 'om',
    mode: SessionMode.IN_PERSON,
    schedule: 'Every other Thursday, 14:00',
    meetingDetails: 'Sample Women’s Centre, near the bus station. Ask for the “Thursday group”.',
    capacity: 8,
    pricePerSession: 0,
  },
];

const STORIES = [
  {
    title: 'It took me two years to tell anyone',
    body: 'Sample story for testing. For a long time I thought it was my fault. The first time I said it out loud was to a counsellor on the phone, and I used a fake name. She didn’t ask for proof. She just listened. If you are reading this and not ready yet, that is okay. When you are, there are people who will believe you.',
  },
  {
    title: 'Small steps after leaving',
    body: 'Sample story for testing. Leaving was not one day — it was many small days. Opening a bank account in my own name. Learning the bus route to my sister’s house. Telling my children we were safe now. Some days I still feel afraid, but I am proud of every step.',
  },
  {
    title: 'What helped me sleep again',
    body: 'Sample story for testing. After what happened I could not sleep for months. A therapist taught me a breathing exercise and to keep a light on without feeling ashamed. It sounds small, but it gave me back my nights.',
  },
  {
    title: 'To my younger self',
    body: 'Sample story for testing. You did nothing wrong. Your “no” mattered then and it matters now. One day you will laugh again and mean it.',
  },
  {
    title: 'Reporting was scary, but I am glad I did',
    body: 'Sample story for testing. I reported anonymously first, just to see what would happen. The women’s affairs office messaged me through the site and we agreed to meet at their office. I chose what to share. It is still going on, but I no longer feel alone with it.',
  },
];

const COMMENTS = [
  'Thank you for sharing this. I believe you.',
  'This gave me hope today.',
  'Sending you strength. You are so brave.',
  'I felt the same way. Thank you for putting it into words.',
];

const EVENTS = [
  {
    title: 'Know your rights: free legal clinic',
    description: 'Lawyers answer questions about protection orders, divorce, child custody and reporting. Come anonymously. Sample event for testing.',
    days: 6,
    hours: 3,
    location: 'Sample Legal Aid Centre, Piassa, Addis Ababa',
    onlineLink: null,
    organizer: 'Sample Legal Aid Association',
    isPartner: true,
    capacity: 40,
  },
  {
    title: 'Online workshop: staying safe on your phone',
    description: 'How to check for tracking apps, lock your accounts and delete your history. Cameras off, nicknames welcome. Sample event for testing.',
    days: 10,
    hours: 2,
    location: null,
    onlineLink: 'https://example.org/sample-workshop',
    organizer: 'Sample Digital Safety Network',
    isPartner: true,
    capacity: 100,
  },
  {
    title: '16 Days of Activism — community walk',
    description: 'A walk to say no to violence against women and girls. Families welcome. Sample event for testing.',
    days: 14,
    hours: 2,
    location: 'Sample Park, Adama',
    onlineLink: null,
    organizer: 'Sample Women’s Affairs Office',
    isPartner: false,
    capacity: null,
  },
  {
    title: 'Self-care and art afternoon',
    description: 'Painting, music and tea in a calm space, guided by a counsellor. No experience needed. Sample event for testing.',
    days: 20,
    hours: 3,
    location: 'Sample Women’s Centre, Jimma',
    onlineLink: null,
    organizer: 'Sample Women’s Centre',
    isPartner: false,
    capacity: 20,
  },
];

/** Hour-long times on weekdays for the next two weeks, at a few fixed hours. */
function upcomingSlots(therapistIndex: number, modes: SessionMode[]) {
  const hours = [[9, 14], [10, 15, 17], [11, 16], [9, 13], [10, 14, 16], [12, 18]][therapistIndex % 6];
  const slots: { startsAt: Date; endsAt: Date; mode: SessionMode }[] = [];
  const now = new Date();
  for (let d = 1; d <= 14; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    if (day.getDay() === 0) continue; // no Sundays
    if ((d + therapistIndex) % 3 === 0) continue; // a few days off, so calendars look real
    for (const h of hours) {
      const startsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, 0, 0);
      const mode = modes.length > 1 && h >= 14 ? SessionMode.IN_PERSON : modes[0];
      slots.push({ startsAt, endsAt: new Date(startsAt.getTime() + 60 * 60_000), mode });
    }
  }
  return slots;
}

async function run() {
  loadEnvFile();
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to add mock data with NODE_ENV=production.');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  const db = app.get(DataSource);
  const users = app.get(UsersService);
  // Mock therapists can sign in with SEED_DEMO_PASSWORD if set; otherwise with a random password nobody knows.
  const password = (process.env.SEED_DEMO_PASSWORD?.length ?? 0) >= 10 ? process.env.SEED_DEMO_PASSWORD! : `${randomBytes(24).toString('base64url')}1a`;

  const profileRepo = db.getRepository(TherapistProfile);
  const slotRepo = db.getRepository(AvailabilitySlot);
  const groupRepo = db.getRepository(SupportGroup);
  const admin = await db.getRepository(User).findOne({ where: {}, order: { createdAt: 'ASC' } });

  // ---------------------------------------------------------------- therapists + open times
  const profiles: TherapistProfile[] = [];
  for (const [i, t] of THERAPISTS.entries()) {
    const username = `mock_therapist_${i + 1}`;
    let user = await db.getRepository(User).findOne({ where: { username } });
    if (!user) user = await users.createUser({ username, password, roles: [Role.USER, Role.THERAPIST] });
    let profile = await profileRepo.findOne({ where: { userId: user.id } });
    if (!profile) {
      profile = await profileRepo.save(
        profileRepo.create({
          ...t,
          userId: user.id,
          licenseNumber: `SAMPLE-${1000 + i}`,
          status: ApplicationStatus.APPROVED,
          reviewNote: 'Mock data for testing.',
          reviewedById: admin?.id ?? null,
          reviewedAt: new Date(),
        }),
      );
    }
    if (profile.donatedSessionsPerMonth !== (t.donatedSessionsPerMonth ?? 0)) {
      profile.donatedSessionsPerMonth = t.donatedSessionsPerMonth ?? 0;
      profile.sessionTypes = t.sessionTypes!;
      await profileRepo.save(profile);
    }
    profiles.push(profile);
    // Top up open times only when the therapist has none left in the future.
    const future = await slotRepo.createQueryBuilder('s').where('s.therapistId = :id', { id: profile.id }).andWhere('s.startsAt > now()').getCount();
    if (future === 0) {
      const slots = upcomingSlots(i, profile.modes);
      await slotRepo.save(slots.map((s) => slotRepo.create({ ...s, therapistId: profile.id })));
    }
  }
  log.log(`${profiles.length} mock therapists with open times for the next two weeks.`);

  // ---------------------------------------------------------------- support groups
  for (const g of GROUPS) {
    const existing = await groupRepo.findOne({ where: { name: g.name } });
    if (existing) {
      existing.pricePerSession = g.pricePerSession;
      existing.capacity = g.capacity;
      existing.meetingDetails = g.meetingDetails;
      await groupRepo.save(existing);
      continue;
    }
    const { therapist, ...rest } = g;
    await groupRepo.save(groupRepo.create({ ...rest, therapistId: profiles[therapist].id, isActive: true }));
  }
  log.log(`${GROUPS.length} mock support groups.`);

  // ---------------------------------------------------------------- stories + comments
  const postRepo = db.getRepository(Post);
  const commentRepo = db.getRepository(Comment);
  let author = await db.getRepository(User).findOne({ where: { username: 'mock_storyteller' } });
  if (!author) author = await users.createUser({ username: 'mock_storyteller', password: `${randomBytes(24).toString('base64url')}1a` });
  let reader = await db.getRepository(User).findOne({ where: { username: 'mock_reader' } });
  if (!reader) reader = await users.createUser({ username: 'mock_reader', password: `${randomBytes(24).toString('base64url')}1a` });
  for (const [i, s] of STORIES.entries()) {
    if (await postRepo.findOne({ where: { title: s.title } })) continue;
    const post = await postRepo.save(
      postRepo.create({
        ...s,
        authorId: author.id,
        anonymous: true,
        language: 'en',
        status: PostStatus.PUBLISHED,
        flags: [],
        publishedAt: new Date(Date.now() - (i + 1) * 2 * 86_400_000),
      }),
    );
    const n = (i % 3) + 1;
    await commentRepo.save(
      COMMENTS.slice(0, n).map((body) =>
        commentRepo.create({ postId: post.id, parentId: null, authorId: reader!.id, anonymous: true, body, status: CommentStatus.VISIBLE, flags: [] }),
      ),
    );
  }
  log.log(`${STORIES.length} mock stories with comments.`);

  // ---------------------------------------------------------------- events
  const eventRepo = db.getRepository(PlatformEvent);
  for (const e of EVENTS) {
    if (await eventRepo.findOne({ where: { title: e.title } })) continue;
    const day = new Date();
    const startsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate() + e.days, 10, 0, 0);
    const { days, hours, ...rest } = e;
    void days;
    await eventRepo.save(
      eventRepo.create({
        ...rest,
        startsAt,
        endsAt: new Date(startsAt.getTime() + hours * 3_600_000),
        status: EventStatus.PUBLISHED,
        createdById: admin?.id ?? author.id,
        reviewNote: 'Mock data for testing.',
      }),
    );
  }
  log.log(`${EVENTS.length} mock events.`);

  // ---------------------------------------------------------------- support fund
  const fundRepo = db.getRepository(FundTransaction);
  if ((await fundRepo.count({ where: { reference: 'MOCK-1' } })) === 0) {
    const gifts = [
      { amount: 50000, donorName: 'Sample Foundation', method: 'BANK_TRANSFER', purpose: 'GENERAL' },
      { amount: 12000, donorName: 'Sample Community Group', method: 'BANK_TRANSFER', purpose: 'THERAPY' },
      { amount: 2500, donorName: null, method: 'MOBILE_MONEY', purpose: 'MEDICAL' },
      { amount: 800, donorName: null, method: 'MOBILE_MONEY', purpose: 'THERAPY' },
    ];
    await fundRepo.save(
      gifts.map((g, i) =>
        fundRepo.create({
          ...g,
          direction: FundDirection.IN,
          currency: 'ETB',
          status: FundTxStatus.CONFIRMED,
          reference: `MOCK-${i + 1}`,
          donorContact: null,
          applicationId: null,
          recordedById: admin?.id ?? null,
        }),
      ),
    );
    log.log('Mock contributions added to the support fund.');
  }

  // Earlier mock gifts get their purpose, so the Therapy fund has money in the demo.
  await fundRepo.update({ reference: 'MOCK-2' }, { purpose: 'THERAPY' });
  await fundRepo.update({ reference: 'MOCK-3' }, { purpose: 'MEDICAL' });
  await fundRepo.update({ reference: 'MOCK-4' }, { purpose: 'THERAPY' });

  // ---------------------------------------------------------------- institution profiles
  const instRepo = db.getRepository(Institution);
  const PROFILE: Record<string, { services: string[]; steps: string[]; cost: string }> = {
    WOMENS_AFFAIRS: {
      services: ['Listen to you and record your case', 'Connect you to a shelter', 'Free legal advice', 'Go with you to police or court'],
      steps: ['We read your report within 3 days', 'We message you here to agree how to reach you', 'We meet or call you, only if you want', 'We agree next steps together'],
      cost: 'Free',
    },
    POLICE: {
      services: ['Record a criminal case', 'Protect you from immediate danger', 'Refer you for medical care and evidence'],
      steps: ['An officer from the special unit reads your report', 'We message you to agree a safe time to talk', 'We open an investigation if you agree'],
      cost: 'Free',
    },
    NGO: {
      services: ['Counselling', 'Safe place to stay', 'Help with daily needs', 'Support for children'],
      steps: ['A case worker reads your report within 2 days', 'We message you here', 'We plan support with you'],
      cost: 'Free',
    },
    LEGAL_AID: {
      services: ['Free legal advice', 'Help with protection orders', 'Represent you in court'],
      steps: ['A lawyer reviews your report', 'We message you to arrange a call', 'We explain your options, in your language'],
      cost: 'Free for survivors',
    },
  };
  for (const inst of await instRepo.find()) {
    const prof = PROFILE[inst.type] ?? PROFILE.NGO;
    if (inst.afterReportSteps?.length) continue;
    inst.services = inst.services?.length ? inst.services : prof.services;
    inst.afterReportSteps = prof.steps;
    inst.cost = prof.cost;
    await instRepo.save(inst);
  }
  log.log('Mock institution profiles filled in.');

  // ---------------------------------------------------------------- donated services (approved, live)
  const offerRepo = db.getRepository(ServiceOffer);
  const OFFERS: Partial<ServiceOffer>[] = [
    { orgName: 'Sample Health Clinic', orgType: 'CLINIC', category: 'MEDICAL', title: 'Free medical check-up', description: 'A full check-up with a female doctor. Sample offer for testing.', quantity: 10, period: 'MONTH', city: 'Addis Ababa', region: 'Addis Ababa', address: 'Sample Health Clinic, Bole Road' },
    { orgName: 'Sample Hospital', orgType: 'HOSPITAL', category: 'MEDICAL', title: 'Post-rape care kit and follow-up', description: 'Emergency medicine and three follow-up visits. Sample offer for testing.', quantity: 5, period: 'MONTH', city: 'Adama', region: 'Oromia', address: 'Sample Hospital, Gate 2' },
    { orgName: 'Sample Safe House', orgType: 'SHELTER', category: 'SHELTER', title: 'Safe bed for up to 2 weeks', description: 'Meals and a counsellor on site. Sample offer for testing.', quantity: 3, period: 'MONTH', city: 'Addis Ababa', region: 'Addis Ababa', address: 'Kept private' },
    { orgName: 'Sample Legal Aid', orgType: 'LAWYER', category: 'LEGAL', title: '2 hours of free legal advice', description: 'Protection orders, divorce, custody. Sample offer for testing.', quantity: 8, period: 'MONTH', city: 'Bahir Dar', region: 'Amhara', address: 'Sample Legal Aid office, 1st floor' },
  ];
  for (const o of OFFERS) {
    if (await offerRepo.findOne({ where: { title: o.title } })) continue;
    await offerRepo.save(offerRepo.create({ ...o, contactName: 'Sample contact', contactPhone: '+251 900 000 000', status: 'APPROVED', reviewNote: 'Mock data for testing.', reviewedById: admin?.id ?? null }));
  }
  log.log(`${OFFERS.length} mock donated services (live).`);

  await app.close();
  log.log('Mock data ready. Usernames start with "mock_". Remove it before going live.');
}

run().catch((e) => {
  log.error((e as Error).stack ?? (e as Error).message);
  process.exit(1);
});
