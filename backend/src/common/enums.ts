export enum Role {
  USER = 'USER',
  THERAPIST = 'THERAPIST',
  FOCAL_PERSON = 'FOCAL_PERSON',
  ADMIN_REPRESENTATIVE = 'ADMIN_REPRESENTATIVE',
  INSTITUTION_MANAGER = 'INSTITUTION_MANAGER',
  DIRECTORY_MANAGER = 'DIRECTORY_MANAGER',
  CONTENT_EDITOR = 'CONTENT_EDITOR',
  CONTENT_REVIEWER = 'CONTENT_REVIEWER',
  THERAPIST_MANAGER = 'THERAPIST_MANAGER',
  SOCIAL_WORKER = 'SOCIAL_WORKER',
  DONATION_OFFICER = 'DONATION_OFFICER',
  MODERATOR = 'MODERATOR',
  EVENT_MANAGER = 'EVENT_MANAGER',
  ANALYST = 'ANALYST',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

/** Roles that are created by admins only and need two-step login. */
export const STAFF_ROLES: Role[] = Object.values(Role).filter(
  (r) => r !== Role.USER && r !== Role.THERAPIST,
);

/** Roles that must use two-step login (staff + therapists). */
export const TWO_FACTOR_ROLES: Role[] = [...STAFF_ROLES, Role.THERAPIST];

/** FULL: username + password. REFERENCE: made from an anonymous report, signs in with reference code + PIN. */
export enum AccountKind {
  FULL = 'FULL',
  REFERENCE = 'REFERENCE',
}

export enum ViolenceType {
  SEXUAL = 'SEXUAL',
  PHYSICAL = 'PHYSICAL',
  DOMESTIC = 'DOMESTIC',
  EMOTIONAL = 'EMOTIONAL',
  ECONOMIC = 'ECONOMIC',
  CHILD_ABUSE = 'CHILD_ABUSE',
  ONLINE = 'ONLINE',
  TRAFFICKING = 'TRAFFICKING',
  HARMFUL_PRACTICES = 'HARMFUL_PRACTICES',
  OTHER = 'OTHER',
}

export enum Language {
  AM = 'am',
  OM = 'om',
  TI = 'ti',
  EN = 'en',
}

export enum ReportSource {
  ANONYMOUS = 'ANONYMOUS',
  REGISTERED = 'REGISTERED',
  ASSISTED = 'ASSISTED',
}

export enum ReportStatus {
  SUBMITTED = 'SUBMITTED',
  RECEIVED = 'RECEIVED',
  VERIFIED = 'VERIFIED',
  IN_PROGRESS = 'IN_PROGRESS',
  CLOSED = 'CLOSED',
}

export const REPORT_STATUS_ORDER: ReportStatus[] = [
  ReportStatus.SUBMITTED,
  ReportStatus.RECEIVED,
  ReportStatus.VERIFIED,
  ReportStatus.IN_PROGRESS,
  ReportStatus.CLOSED,
];

export enum MessageSender {
  SURVIVOR = 'SURVIVOR',
  INSTITUTION = 'INSTITUTION',
}

/** How the survivor is happy to be reached by phone. */
export enum ContactMode {
  CALL = 'CALL',
  TEXT = 'TEXT',
  CALL_OR_TEXT = 'CALL_OR_TEXT',
}

export enum MeetingPlace {
  INSTITUTION_OFFICE = 'INSTITUTION_OFFICE',
  SURVIVOR_CHOICE = 'SURVIVOR_CHOICE',
  PHONE_CALL = 'PHONE_CALL',
}

export enum MeetingStatus {
  PROPOSED = 'PROPOSED',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  REPLACED = 'REPLACED',
  CANCELLED = 'CANCELLED',
}

export enum InstitutionType {
  POLICE = 'POLICE',
  PROSECUTOR = 'PROSECUTOR',
  WOMENS_AFFAIRS = 'WOMENS_AFFAIRS',
  HOTLINE = 'HOTLINE',
  NGO = 'NGO',
  LEGAL_AID = 'LEGAL_AID',
  HEALTH = 'HEALTH',
  OTHER = 'OTHER',
}

export enum SupportServiceType {
  HOSPITAL = 'HOSPITAL',
  SHELTER = 'SHELTER',
  LEGAL_AID = 'LEGAL_AID',
  COUNSELLING = 'COUNSELLING',
}

export enum ContentStatus {
  DRAFT = 'DRAFT',
  IN_REVIEW = 'IN_REVIEW',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
}

export enum ApplicationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum SessionMode {
  ONLINE = 'ONLINE',
  IN_PERSON = 'IN_PERSON',
}

export enum SessionType {
  VIDEO = 'VIDEO',
  VOICE = 'VOICE',
  MASKED = 'MASKED',
}

export enum BookingStatus {
  BOOKED = 'BOOKED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

export enum MembershipStatus {
  REQUESTED = 'REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  LEFT = 'LEFT',
}

export enum DonationCategory {
  MEDICAL = 'MEDICAL',
  RENT = 'RENT',
  TRANSPORT = 'TRANSPORT',
  LEGAL = 'LEGAL',
  FOOD = 'FOOD',
  OTHER = 'OTHER',
}

export enum DonationStatus {
  SUBMITTED = 'SUBMITTED',
  ASSIGNED = 'ASSIGNED',
  VERIFIED = 'VERIFIED',
  NOT_VERIFIED = 'NOT_VERIFIED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  PAID = 'PAID',
}

export enum FundDirection {
  IN = 'IN',
  OUT = 'OUT',
}

export enum FundTxStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export enum PostStatus {
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
  REMOVED = 'REMOVED',
}

export enum CommentStatus {
  VISIBLE = 'VISIBLE',
  PENDING = 'PENDING',
  REMOVED = 'REMOVED',
}

export enum ContentTarget {
  POST = 'POST',
  COMMENT = 'COMMENT',
}

export enum EventStatus {
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}
