import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { loadEnvFile } from '../config/load-env';
import { ContentStatus, InstitutionType, Role, SupportServiceType, ViolenceType } from '../common/enums';
import { BannedWord } from '../modules/community/community.entities';
import { GuidanceArticle } from '../modules/guidance/guidance.entity';
import { Institution } from '../modules/institutions/institution.entity';
import { DEFAULT_SETTINGS, SiteSetting } from '../modules/settings/settings.module';
import { SupportService } from '../modules/support-services/support-service.entity';
import { UsersService } from '../modules/users/users.service';
import { SEED_GUIDANCE } from './seed-guidance';

const log = new Logger('Seed');
const ALL_TYPES = Object.values(ViolenceType);

/** Sample directory entries. Names say "Sample" so nobody mistakes them for real records. */
const SAMPLE_INSTITUTIONS: Partial<Institution>[] = [
  {
    name: 'Sample Police Station — Women & Children Unit',
    type: InstitutionType.POLICE,
    violenceTypes: ALL_TYPES,
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    phone: '[phone]',
    workingHours: '24 hours',
    languages: ['am', 'en'],
    priority: 10,
    acceptsReports: true,
    services: ['Receive reports', 'Investigation', 'Protection'],
  },
  {
    name: "Sample Women's Affairs Office",
    type: InstitutionType.WOMENS_AFFAIRS,
    violenceTypes: ALL_TYPES,
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    phone: '[phone]',
    workingHours: 'Mon–Fri 8:30–17:30',
    languages: ['am', 'om', 'en'],
    priority: 20,
    acceptsReports: true,
    services: ['Case follow-up', 'Referral', 'Mediation (never forced)'],
  },
  {
    name: 'Sample Legal Aid Centre',
    type: InstitutionType.LEGAL_AID,
    violenceTypes: ALL_TYPES,
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    phone: '[phone]',
    workingHours: 'Mon–Fri 9:00–17:00',
    languages: ['am', 'en'],
    priority: 30,
    acceptsReports: true,
    services: ['Free legal advice', 'Court representation'],
  },
  {
    name: 'Sample Regional Police — Bahir Dar',
    type: InstitutionType.POLICE,
    violenceTypes: ALL_TYPES,
    region: 'Amhara',
    city: 'Bahir Dar',
    phone: '[phone]',
    workingHours: '24 hours',
    languages: ['am'],
    priority: 10,
    acceptsReports: false,
    services: ['Receive reports'],
  },
  {
    name: "Sample Women's Affairs Office — Adama",
    type: InstitutionType.WOMENS_AFFAIRS,
    violenceTypes: ALL_TYPES,
    region: 'Oromia',
    city: 'Adama',
    phone: '[phone]',
    workingHours: 'Mon–Fri 8:30–17:30',
    languages: ['om', 'am'],
    priority: 20,
    acceptsReports: true,
    services: ['Case follow-up', 'Referral'],
  },
  {
    name: 'Sample Support NGO — Mekelle',
    type: InstitutionType.NGO,
    violenceTypes: [ViolenceType.SEXUAL, ViolenceType.DOMESTIC, ViolenceType.TRAFFICKING, ViolenceType.HARMFUL_PRACTICES],
    region: 'Tigray',
    city: 'Mekelle',
    phone: '[phone]',
    workingHours: 'Mon–Sat 8:00–18:00',
    languages: ['ti', 'am'],
    priority: 40,
    acceptsReports: true,
    services: ['Psychosocial support', 'Referral', 'Shelter referral'],
  },
];

const SAMPLE_SERVICES: Partial<SupportService>[] = [
  {
    type: SupportServiceType.HOSPITAL,
    name: 'Sample General Hospital — One-Stop Centre',
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    address: '[address]',
    phone: '[phone]',
    openingHours: '24 hours',
    postRapeCare: true,
    isFree: true,
    services: ['Emergency care', 'PEP', 'Emergency contraception', 'Medical certificate'],
    languages: ['am', 'en'],
  },
  {
    type: SupportServiceType.HOSPITAL,
    name: 'Sample Health Centre — Adama',
    region: 'Oromia',
    city: 'Adama',
    address: '[address]',
    phone: '[phone]',
    openingHours: 'Mon–Sun 8:00–20:00',
    postRapeCare: true,
    services: ['PEP', 'Emergency contraception'],
    languages: ['om', 'am'],
  },
  {
    type: SupportServiceType.SHELTER,
    name: 'Sample Safe House',
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    address: 'Never shown publicly',
    phone: '[phone]',
    openingHours: 'Call first, 24 hours',
    services: ['Emergency accommodation', 'Counselling'],
    languages: ['am'],
  },
  {
    type: SupportServiceType.LEGAL_AID,
    name: 'Sample University Legal Aid Clinic',
    region: 'Addis Ababa',
    city: 'Addis Ababa',
    address: '[address]',
    phone: '[phone]',
    openingHours: 'Mon–Fri 9:00–16:00',
    isFree: true,
    services: ['Legal advice', 'Document preparation'],
    languages: ['am', 'en'],
  },
  {
    type: SupportServiceType.COUNSELLING,
    name: 'Sample Counselling Centre',
    region: 'Amhara',
    city: 'Bahir Dar',
    address: '[address]',
    phone: '[phone]',
    openingHours: 'Mon–Fri 9:00–17:00',
    services: ['Individual counselling', 'Group support'],
    languages: ['am'],
  },
];

const DEMO_ROLES: Role[] = [
  Role.INSTITUTION_MANAGER,
  Role.DIRECTORY_MANAGER,
  Role.CONTENT_EDITOR,
  Role.CONTENT_REVIEWER,
  Role.THERAPIST_MANAGER,
  Role.SOCIAL_WORKER,
  Role.DONATION_OFFICER,
  Role.MODERATOR,
  Role.EVENT_MANAGER,
  Role.ANALYST,
  Role.ADMIN_REPRESENTATIVE,
];

async function run() {
  loadEnvFile();
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  const db = app.get(DataSource);
  const users = app.get(UsersService);

  // Super admin
  const adminName = (process.env.SEED_SUPERADMIN_USERNAME ?? 'superadmin').toLowerCase();
  const adminPass = process.env.SEED_SUPERADMIN_PASSWORD ?? '';
  if (!(await users.usernameTaken(adminName))) {
    if (adminPass.length < 10) throw new Error('Set SEED_SUPERADMIN_PASSWORD (at least 10 characters) in .env');
    await users.createUser({ username: adminName, password: adminPass, roles: [Role.SUPER_ADMIN], mustChangePassword: true });
    log.log(`Created super admin "${adminName}" (must change password at first sign-in).`);
  }

  // Settings
  const settings = db.getRepository(SiteSetting);
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (!(await settings.findOne({ where: { key } }))) await settings.save({ key, value });
  }

  // Directory
  const instRepo = db.getRepository(Institution);
  let firstInstitutionId: string | null = null;
  if ((await instRepo.count()) === 0) {
    const saved = await instRepo.save(SAMPLE_INSTITUTIONS.map((i) => instRepo.create({ ...i, isVerified: false, lastCheckedAt: new Date() })));
    firstInstitutionId = saved[0].id;
    log.log(`Added ${saved.length} SAMPLE institutions. Replace them with real, verified entries.`);
  } else {
    firstInstitutionId = (await instRepo.findOne({ where: {}, order: { priority: 'ASC' } }))?.id ?? null;
  }
  const svcRepo = db.getRepository(SupportService);
  if ((await svcRepo.count()) === 0) {
    await svcRepo.save(SAMPLE_SERVICES.map((s) => svcRepo.create({ ...s, lastCheckedAt: new Date() })));
    log.log(`Added ${SAMPLE_SERVICES.length} SAMPLE support services.`);
  }

  // Guidance (English starter content)
  const gRepo = db.getRepository(GuidanceArticle);
  for (const [category, content] of Object.entries(SEED_GUIDANCE) as [ViolenceType, (typeof SEED_GUIDANCE)[ViolenceType]][]) {
    if (await gRepo.findOne({ where: { category, language: 'en' } })) continue;
    await gRepo.save(
      gRepo.create({
        category,
        language: 'en',
        draft: content,
        published: content,
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date(),
        publishedVersion: 1,
        reviewNote: 'Starter content — must be reviewed by medical and legal professionals before launch.',
      }),
    );
  }
  log.log('Guidance starter content is in place (English). Have it reviewed before launch.');

  // Banned words (examples; moderators extend the list in every language)
  const wRepo = db.getRepository(BannedWord);
  if ((await wRepo.count()) === 0) {
    const examples = ['liar', 'slut', 'whore', 'deserved it', 'asked for it', 'stupid woman'];
    await wRepo.save(examples.map((word) => wRepo.create({ word, language: 'en' })));
  }

  // Optional demo staff accounts, one per role, for trying the portal locally.
  if (process.env.SEED_DEMO_ACCOUNTS === 'true') {
    const demoPass = process.env.SEED_DEMO_PASSWORD ?? '';
    if (demoPass.length < 10) throw new Error('Set SEED_DEMO_PASSWORD (at least 10 characters) to create demo accounts.');
    for (const role of DEMO_ROLES) {
      const name = `demo_${role.toLowerCase()}`;
      if (await users.usernameTaken(name)) continue;
      await users.createUser({ username: name, password: demoPass, roles: [role] });
    }
    if (firstInstitutionId && !(await users.usernameTaken('demo_focal_person'))) {
      await users.createUser({
        username: 'demo_focal_person',
        password: demoPass,
        roles: [Role.FOCAL_PERSON],
        institutionId: firstInstitutionId,
      });
    }
    log.log('Demo staff accounts created (usernames start with "demo_"). Never enable this in production.');
  }

  await app.close();
  log.log('Seed finished.');
}

run().catch((e) => {
  log.error((e as Error).message);
  process.exit(1);
});
