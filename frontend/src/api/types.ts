export type Role =
  | 'USER'
  | 'THERAPIST'
  | 'FOCAL_PERSON'
  | 'ADMIN_REPRESENTATIVE'
  | 'INSTITUTION_MANAGER'
  | 'DIRECTORY_MANAGER'
  | 'CONTENT_EDITOR'
  | 'CONTENT_REVIEWER'
  | 'THERAPIST_MANAGER'
  | 'SOCIAL_WORKER'
  | 'DONATION_OFFICER'
  | 'MODERATOR'
  | 'EVENT_MANAGER'
  | 'ANALYST'
  | 'SUPER_ADMIN';

export const STAFF_ROLES: Role[] = [
  'FOCAL_PERSON',
  'ADMIN_REPRESENTATIVE',
  'INSTITUTION_MANAGER',
  'DIRECTORY_MANAGER',
  'CONTENT_EDITOR',
  'CONTENT_REVIEWER',
  'THERAPIST_MANAGER',
  'SOCIAL_WORKER',
  'DONATION_OFFICER',
  'MODERATOR',
  'EVENT_MANAGER',
  'ANALYST',
  'SUPER_ADMIN',
];

export type ViolenceType =
  | 'SEXUAL'
  | 'PHYSICAL'
  | 'DOMESTIC'
  | 'EMOTIONAL'
  | 'ECONOMIC'
  | 'CHILD_ABUSE'
  | 'ONLINE'
  | 'TRAFFICKING'
  | 'HARMFUL_PRACTICES'
  | 'OTHER';

export const VIOLENCE_TYPES: ViolenceType[] = [
  'SEXUAL',
  'PHYSICAL',
  'DOMESTIC',
  'EMOTIONAL',
  'ECONOMIC',
  'CHILD_ABUSE',
  'ONLINE',
  'TRAFFICKING',
  'HARMFUL_PRACTICES',
  'OTHER',
];

export type ReportStatus = 'SUBMITTED' | 'RECEIVED' | 'VERIFIED' | 'IN_PROGRESS' | 'CLOSED';
export const REPORT_STATUSES: ReportStatus[] = ['SUBMITTED', 'RECEIVED', 'VERIFIED', 'IN_PROGRESS', 'CLOSED'];
export type ReportSource = 'ANONYMOUS' | 'REGISTERED' | 'ASSISTED';

export type InstitutionType =
  | 'POLICE'
  | 'PROSECUTOR'
  | 'WOMENS_AFFAIRS'
  | 'HOTLINE'
  | 'NGO'
  | 'LEGAL_AID'
  | 'HEALTH'
  | 'OTHER';
export const INSTITUTION_TYPES: InstitutionType[] = [
  'POLICE',
  'PROSECUTOR',
  'WOMENS_AFFAIRS',
  'HOTLINE',
  'NGO',
  'LEGAL_AID',
  'HEALTH',
  'OTHER',
];

export type SupportServiceType = 'HOSPITAL' | 'SHELTER' | 'LEGAL_AID' | 'COUNSELLING';
export const SUPPORT_SERVICE_TYPES: SupportServiceType[] = ['HOSPITAL', 'SHELTER', 'LEGAL_AID', 'COUNSELLING'];

export type SessionMode = 'ONLINE' | 'IN_PERSON';
export type SessionType = 'VIDEO' | 'VOICE' | 'MASKED';
export type Lang = 'en' | 'am' | 'om' | 'ti';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

/** FULL: username + password. REFERENCE: made from an anonymous report; signs in with code + PIN. */
export type AccountKind = 'FULL' | 'REFERENCE';

export interface PublicUser {
  id: string;
  username: string;
  kind: AccountKind;
  roles: Role[];
  institutionId: string | null;
  twoFactorEnabled: boolean;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  language: string;
}

export interface Me extends PublicUser {
  email: string | null;
  phone: string | null;
  tfa: boolean;
  mustSetupTwoFactor: boolean;
  mustChangePassword: boolean;
}

export interface SessionResponse {
  accessToken: string;
  user: PublicUser;
  tfa: boolean;
  mustSetupTwoFactor: boolean;
  mustChangePassword: boolean;
}

export type LoginResponse = SessionResponse | { twoFactorRequired: true; challengeToken: string };

export interface Captcha {
  token: string;
  question: string;
}

export interface EmergencyContact {
  label: string;
  number: string;
}

export interface PublicSettings {
  emergencyContacts: EmergencyContact[];
  siteName: string;
}

export interface Institution {
  id: string;
  name: string;
  type: InstitutionType;
  description: string | null;
  services: string[];
  violenceTypes: ViolenceType[];
  region: string;
  city: string;
  address: string | null;
  phone: string | null;
  hotline: string | null;
  email: string | null;
  website: string | null;
  workingHours: string | null;
  languages: string[];
  /** What happens after you report here, step by step. */
  afterReportSteps: string[];
  cost: string | null;
  priority: number;
  acceptsReports: boolean;
  responseTimeDays: number;
  isVerified: boolean;
  isActive: boolean;
  lastCheckedAt: string | null;
}

/** Public profile: the institution plus its usual time to open a report (null until there are enough reports). */
export interface InstitutionProfile extends Institution {
  typicalReplyHours: number | null;
}

export interface SupportService {
  id: string;
  type: SupportServiceType;
  name: string;
  description: string | null;
  region: string;
  city: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  openingHours: string | null;
  postRapeCare: boolean;
  isFree: boolean;
  services: string[];
  languages: string[];
  isVerified: boolean;
  isActive: boolean;
  lastCheckedAt: string | null;
}

export interface GuidanceContent {
  title: string;
  summary: string;
  urgentSteps: string[];
  whatToDo: string[];
  whatNotToDo: string[];
  evidenceTips: string[];
  rights: string[];
  whoToContact: string;
}

export interface PublicGuidance extends GuidanceContent {
  id: string;
  category: ViolenceType;
  language: string;
  lastReviewedAt: string | null;
  isFallback: boolean;
}

export interface GuidanceArticle {
  id: string;
  category: ViolenceType;
  language: string;
  draft: GuidanceContent;
  published: GuidanceContent | null;
  status: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'REJECTED';
  lastEditorId: string | null;
  reviewerId: string | null;
  reviewNote: string | null;
  publishedAt: string | null;
  lastReviewedAt: string | null;
  updatedAt: string;
}

export interface ShareSettings {
  description: boolean;
  location: boolean;
  perpetrator: boolean;
  evidence: boolean;
  contact: boolean;
}

export interface TimelineEvent {
  id: string;
  status: ReportStatus;
  note: string | null;
  createdAt: string;
}

export interface ReportMessage {
  id: string;
  sender: 'SURVIVOR' | 'INSTITUTION';
  body: string;
  createdAt: string;
  /** When the other side saw it. */
  readAt: string | null;
  attachment: { name: string; mimeType: string; size: number } | null;
}

/** One chat in My space → Messages: a report + one institution. */
export interface Conversation {
  reportId: string;
  recipientId: string;
  institution: { id: string; name: string; type: InstitutionType };
  violenceType: ViolenceType | null;
  status: ReportStatus;
  lastMessage: ReportMessage | null;
  lastActivityAt: string;
  unread: number;
}

export interface EvidenceFile {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  sha256: string;
  createdAt: string;
}

export interface ReportFields {
  violenceType?: ViolenceType | null;
  incidentDate?: string | null;
  region?: string | null;
  city?: string | null;
  locationDetail?: string | null;
  description?: string | null;
  perpetratorDetails?: string | null;
  contactInfo?: string | null;
  involvesMinor?: boolean;
}

export interface ReportView extends ReportFields {
  id: string;
  source: ReportSource;
  isDraft: boolean;
  consentStatement: string | null;
  submittedAt: string | null;
  createdAt: string;
  evidence: EvidenceFile[];
  recipients: {
    id: string;
    status: ReportStatus;
    share: ShareSettings;
    consentAt: string;
    openedAt: string | null;
    institution: Pick<Institution, 'id' | 'name' | 'type' | 'phone' | 'hotline' | 'email' | 'address' | 'workingHours'>;
    events: TimelineEvent[];
    messages: ReportMessage[];
    unread: number;
    contactCard: ContactCard | null;
    contactSharedAt: string | null;
    meetings: Meeting[];
  }[];
}

export type ContactMode = 'CALL' | 'TEXT' | 'CALL_OR_TEXT';

export interface ContactCard {
  phone: string;
  mode: ContactMode;
  safeTimes: string | null;
  codeWord: string | null;
  ifSomeoneElseAnswers: string | null;
}

export type MeetingPlace = 'INSTITUTION_OFFICE' | 'SURVIVOR_CHOICE' | 'PHONE_CALL';
export type MeetingStatus = 'PROPOSED' | 'ACCEPTED' | 'DECLINED' | 'REPLACED' | 'CANCELLED';

export interface Meeting {
  id: string;
  proposedBy: 'SURVIVOR' | 'INSTITUTION';
  startsAt: string;
  place: MeetingPlace;
  placeDetail: string | null;
  note: string | null;
  status: MeetingStatus;
  respondedAt: string | null;
  createdAt: string;
}

export interface MeetingProposal {
  startsAt: string;
  place: MeetingPlace;
  placeDetail?: string;
  note?: string;
}

export interface SubmitResponse {
  report: ReportView;
  /** Set when an anonymous report created its private account. */
  session: SessionResponse | null;
}

export interface DraftResponse {
  referenceCode: string;
  report: ReportView;
}

export interface ReportSummary {
  id: string;
  source: ReportSource;
  violenceType: ViolenceType | null;
  isDraft: boolean;
  createdAt: string;
  submittedAt: string | null;
  recipients: { id: string; institutionName: string; status: ReportStatus }[];
}

export interface InboxItem {
  id: string;
  status: ReportStatus;
  receivedAt: string;
  openedAt: string | null;
  lastStatusAt: string | null;
  source: ReportSource;
  violenceType: ViolenceType | null;
  region: string | null;
  city: string | null;
  involvesMinor: boolean;
}

export interface InstitutionReportView extends ReportFields {
  id: string;
  status: ReportStatus;
  share: ShareSettings;
  consentAt: string;
  receivedAt: string;
  openedAt: string | null;
  source: ReportSource;
  submittedAt: string | null;
  consentStatement: string | null;
  evidence: EvidenceFile[];
  events: TimelineEvent[];
  messages: ReportMessage[];
  unread: number;
  hasContactCard: boolean;
  contactSharedAt: string | null;
  meetings: Meeting[];
}

export interface OverdueAlert {
  id: string;
  sentAt: string;
  daysWaiting: number;
  responseTimeDays: number;
  followedUpAt: string | null;
  followUpNote: string | null;
  institution: { id: string; name: string; phone: string | null; email: string | null };
}

export interface Therapist {
  id: string;
  displayName: string;
  bio: string;
  specialties: string[];
  languages: string[];
  gender: string;
  pricePerSession: number;
  offersFreeSessions: boolean;
  donatedSessionsPerMonth?: number;
  modes: SessionMode[];
  sessionTypes: SessionType[];
  region: string | null;
  city: string | null;
  verified: boolean;
  nextAvailable?: string | null;
}

export interface Slot {
  id: string;
  startsAt: string;
  endsAt: string;
  mode: SessionMode;
  isBooked?: boolean;
}

export interface TherapistDetail extends Therapist {
  slots: Slot[];
  donatedLeftThisMonth: number;
}

export interface TherapistProfile {
  id: string;
  userId: string;
  displayName: string;
  bio: string;
  specialties: string[];
  languages: string[];
  gender: string;
  pricePerSession: number;
  offersFreeSessions: boolean;
  donatedSessionsPerMonth?: number;
  modes: SessionMode[];
  sessionTypes: SessionType[];
  region: string | null;
  city: string | null;
  practiceAddress: string | null;
  licenseNumber: string;
  licenseDocKey: string | null;
  idDocKey: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
  createdAt: string;
}

export interface Booking {
  id: string;
  status: 'BOOKED' | 'CANCELLED' | 'COMPLETED';
  nickname: string;
  sessionType: SessionType;
  mode: SessionMode;
  startsAt: string;
  endsAt: string;
  sharedNote: string | null;
  payment?: 'PAID' | 'DONATED_TIME' | 'THERAPY_FUND';
  safeContact?: string | null;
  cancelReason: string | null;
  therapist?: { id: string; displayName: string; practiceAddress: string | null; city: string | null };
  createdAt: string;
}

export interface JoinInfo {
  bookingId: string;
  sessionType: SessionType;
  startsAt: string;
  endsAt: string;
  iceServers: RTCIceServer[];
}

export interface SupportGroup {
  id: string;
  name: string;
  description: string;
  language: string;
  mode: SessionMode;
  schedule: string;
  capacity: number;
  pricePerSession: number;
  members: number;
  therapist: { id: string; displayName: string };
}

/** One live meeting of a support group. */
export interface GroupSessionInfo {
  id: string;
  groupId: string;
  startsAt: string;
  endsAt: string;
  status: 'SCHEDULED' | 'CANCELLED' | 'ENDED';
}

export interface GroupJoinInfo {
  sessionId: string;
  groupName: string;
  therapist: string;
  role: 'host' | 'member';
  startsAt: string;
  endsAt: string;
  capacity: number;
  iceServers: RTCIceServer[];
}

export interface MyGroup {
  id: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'LEFT';
  sessions: GroupSessionInfo[];
  freeAccess: boolean;
  group: {
    id: string;
    name: string;
    schedule: string;
    mode: SessionMode;
    language: string;
    therapist: string;
    pricePerSession: number;
    meetingDetails: string | null;
  };
}

export interface TherapistGroup {
  id: string;
  name: string;
  description: string;
  language: string;
  mode: SessionMode;
  schedule: string;
  meetingDetails: string | null;
  capacity: number;
  isActive: boolean;
  sessions: GroupSessionInfo[];
  pricePerSession: number;
  members: { id: string; status: string; message: string | null; username: string; createdAt: string; freeAccess: boolean }[];
}

export type DonationStatus = 'SUBMITTED' | 'ASSIGNED' | 'VERIFIED' | 'NOT_VERIFIED' | 'APPROVED' | 'REJECTED' | 'PAID';
export type DonationCategory = 'MEDICAL' | 'RENT' | 'TRANSPORT' | 'LEGAL' | 'FOOD' | 'OTHER';
export const DONATION_CATEGORIES: DonationCategory[] = ['MEDICAL', 'RENT', 'TRANSPORT', 'LEGAL', 'FOOD', 'OTHER'];
export const PAYMENT_METHODS = ['TELEBIRR', 'CBE_BIRR', 'BANK_TRANSFER', 'CARD', 'CASH', 'OTHER'];

export interface MyApplication {
  id: string;
  /** THERAPY, MEDICAL, SHELTER, LEGAL and/or MONEY. */
  needs: string[];
  preferredArea: string | null;
  category: DonationCategory;
  amountRequested: number;
  amountApproved: number | null;
  currency: string;
  reason: string;
  payeeDetails: string | null;
  status: DonationStatus;
  institutionVerified: boolean;
  decisionReason: string | null;
  createdAt: string;
  documents?: { id: string; originalName: string; size: number; createdAt: string }[];
}

export interface StaffApplication extends Omit<MyApplication, 'documents'> {
  applicantUsername: string;
  region: string | null;
  socialWorkerId: string | null;
  socialWorkerNote: string | null;
  approvals: { officerId: string; at: string }[];
  approvalsRequired: number;
  hasLinkedReport: boolean;
  documents: { id: string; originalName: string; mimeType: string; size: number; sha256: string; createdAt?: string }[];
}

export interface FundSummary {
  currency: string;
  received: number;
  disbursed: number;
  balance: number;
  peopleSupported: number;
  byPurpose: Record<string, { received: number; spent: number }>;
  recent: { direction: 'IN' | 'OUT'; purpose?: string; amount: number; donor: string | null; date: string }[];
}

export interface FundTransaction {
  id: string;
  direction: 'IN' | 'OUT';
  amount: number;
  currency: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  method: string;
  purpose: string;
  reference: string | null;
  donorName: string | null;
  applicationId: string | null;
  createdAt: string;
}

export interface PostSummary {
  id: string;
  title: string;
  excerpt: string;
  author: string | null;
  language: string;
  publishedAt: string;
  comments: number;
}

export interface PostDetail {
  id: string;
  title: string;
  body: string;
  status: string;
  author: string | null;
  language: string;
  publishedAt: string | null;
  isMine: boolean;
  comments: { id: string; parentId: string | null; body: string; author: string | null; isMine: boolean; createdAt: string }[];
}

export interface MyPost {
  id: string;
  title: string;
  status: 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'REMOVED';
  anonymous: boolean;
  moderationNote: string | null;
  createdAt: string;
  publishedAt: string | null;
}

export interface ModerationFlag {
  type: string;
  detail: string;
}

export interface ModPost {
  id: string;
  title: string;
  body: string;
  anonymous: boolean;
  language: string;
  status: string;
  flags: ModerationFlag[];
  authorId: string;
  authorUsername: string | null;
  createdAt: string;
}

export interface ModComment {
  id: string;
  postId: string;
  body: string;
  status: string;
  flags: ModerationFlag[];
  authorId: string;
  authorUsername: string | null;
  createdAt: string;
}

export interface ContentReportItem {
  id: string;
  targetType: 'POST' | 'COMMENT';
  targetId: string;
  reason: string;
  createdAt: string;
  content: string;
  authorId: string | null;
}

export interface PlatformEvent {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
  onlineLink: string | null;
  organizer: string;
  isPartner: boolean;
  status: 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'CANCELLED';
  capacity: number | null;
  reviewNote?: string | null;
  registered?: number;
  isRegistered?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  reply: string;
  crisis: boolean;
  emergencyContacts: EmergencyContact[];
  aiPowered: boolean;
  suggestions: {
    guidance: { category: ViolenceType; title: string }[];
    institutions: { id: string; name: string; phone: string | null; city: string }[];
    hospitals: { id: string; name: string; phone: string | null; city: string; postRapeCare: boolean }[];
    therapists: { id: string; displayName: string }[];
  };
}

export interface StatCell {
  key: string;
  count: number | '<5';
}

export interface Stats {
  generatedAt: string;
  totals: { reports: number; users: number; completedSessions: number; peopleSupported: number; publishedStories: number };
  reportsByType: StatCell[];
  reportsByRegion: StatCell[];
  recipientsByStatus: StatCell[];
  reportsByMonth: StatCell[];
  response: { medianHoursToOpen: number | null; averageHoursToOpen: number | null; opened: number; waiting: number };
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  actorUsername: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

export interface BannedWord {
  id: string;
  word: string;
  language: string;
}
