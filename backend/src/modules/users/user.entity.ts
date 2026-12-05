import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { encryptedText } from '../../common/crypto/field-crypto';
import { AccountKind, Role } from '../../common/enums';

@Entity('users')
export class User extends BaseEntity {
  /** Nickname is fine. Stored lower-case. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 40 })
  username: string;

  /** Password hash, or the PIN hash for a reference account. */
  @Column({ type: 'varchar', select: false })
  passwordHash: string;

  @Column({ type: 'enum', enum: AccountKind, default: AccountKind.FULL })
  kind: AccountKind;

  /** Reference accounts only: SHA-256 of the report reference code. The code itself is never stored. */
  @Index({ unique: true, where: '"referenceHash" IS NOT NULL' })
  @Column({ type: 'varchar', length: 64, nullable: true, select: false })
  referenceHash: string | null;

  /** Optional, for account recovery only. Encrypted. */
  @Column({ type: 'text', nullable: true, select: false, transformer: encryptedText })
  email: string | null;

  /** Optional, for account recovery only. Encrypted. */
  @Column({ type: 'text', nullable: true, select: false, transformer: encryptedText })
  phone: string | null;

  @Column({ type: 'enum', enum: Role, array: true, default: `{${Role.USER}}` })
  roles: Role[];

  /** For focal persons: the institution they act for. */
  @Column({ type: 'uuid', nullable: true })
  institutionId: string | null;

  @Column({ type: 'text', nullable: true, select: false, transformer: encryptedText })
  twoFactorSecret: string | null;

  @Column({ type: 'boolean', default: false })
  twoFactorEnabled: boolean;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'boolean', default: false })
  mustChangePassword: boolean;

  @Column({ type: 'int', default: 0 })
  failedLogins: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;
}
