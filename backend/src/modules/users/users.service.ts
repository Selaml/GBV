import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { ArrayContains, EntityManager, ILike, Repository } from 'typeorm';
import { AccountKind, Role, STAFF_ROLES } from '../../common/enums';
import { Page, pageArgs } from '../../common/pagination';
import { CreateStaffDto, UserListQueryDto } from './users.dto';
import { User } from './user.entity';

export type PublicUser = Pick<
  User,
  'id' | 'username' | 'kind' | 'roles' | 'institutionId' | 'twoFactorEnabled' | 'isActive' | 'createdAt' | 'lastLoginAt' | 'language'
>;

export function toPublicUser(u: User): PublicUser {
  return {
    id: u.id,
    username: u.username,
    kind: u.kind,
    roles: u.roles,
    institutionId: u.institutionId,
    twoFactorEnabled: u.twoFactorEnabled,
    isActive: u.isActive,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    language: u.language,
  };
}

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  async getById(id: string): Promise<User> {
    const u = await this.findById(id);
    if (!u) throw new NotFoundException('User not found.');
    return u;
  }

  findByUsernameWithSecrets(username: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect(['u.passwordHash', 'u.twoFactorSecret'])
      .where('u.username = :username', { username: username.trim().toLowerCase() })
      .getOne();
  }

  findByReferenceHashWithSecrets(referenceHash: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect(['u.passwordHash', 'u.referenceHash'])
      .where('u.referenceHash = :h', { h: referenceHash })
      .andWhere('u.kind = :kind', { kind: AccountKind.REFERENCE })
      .getOne();
  }

  async referenceAccountExists(referenceHash: string) {
    return (await this.repo.count({ where: { referenceHash } })) > 0;
  }

  /**
   * A private account made from a reference code. It has no name, email or phone.
   * Its username is random and never shown or used to sign in.
   */
  async createReferenceAccount(referenceHash: string, pin: string, em?: EntityManager): Promise<User> {
    const repo = em ? em.getRepository(User) : this.repo;
    if ((await repo.count({ where: { referenceHash } })) > 0) {
      throw new ConflictException('This reference code already has an account. Sign in with your code and PIN.');
    }
    const user = repo.create({
      username: `ref_${randomBytes(8).toString('hex')}`,
      passwordHash: await bcrypt.hash(pin, 12),
      kind: AccountKind.REFERENCE,
      referenceHash,
      roles: [Role.USER],
    });
    return repo.save(user);
  }

  findByIdWithSecrets(id: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect(['u.passwordHash', 'u.twoFactorSecret', 'u.email', 'u.phone'])
      .where('u.id = :id', { id })
      .getOne();
  }

  async usernameTaken(username: string) {
    return (await this.repo.count({ where: { username: username.toLowerCase() } })) > 0;
  }

  async createUser(params: {
    username: string;
    password: string;
    roles?: Role[];
    institutionId?: string | null;
    email?: string | null;
    phone?: string | null;
    language?: string;
    mustChangePassword?: boolean;
  }): Promise<User> {
    if (await this.usernameTaken(params.username)) throw new ConflictException('That username is taken.');
    const user = this.repo.create({
      username: params.username.toLowerCase(),
      passwordHash: await bcrypt.hash(params.password, 12),
      roles: params.roles ?? [Role.USER],
      institutionId: params.institutionId ?? null,
      email: params.email || null,
      phone: params.phone || null,
      language: params.language ?? 'en',
      mustChangePassword: params.mustChangePassword ?? false,
    });
    return this.repo.save(user);
  }

  async createStaff(dto: CreateStaffDto): Promise<User> {
    const bad = dto.roles.filter((r) => !STAFF_ROLES.includes(r));
    if (bad.length) throw new BadRequestException(`These roles cannot be given to staff accounts: ${bad.join(', ')}`);
    if (dto.roles.includes(Role.FOCAL_PERSON) && !dto.institutionId) {
      throw new BadRequestException('A focal person must be linked to an institution.');
    }
    return this.createUser({
      username: dto.username,
      password: dto.temporaryPassword,
      roles: dto.roles,
      institutionId: dto.institutionId ?? null,
      mustChangePassword: true,
    });
  }

  async list(q: UserListQueryDto): Promise<Page<PublicUser>> {
    const { skip, take, page, limit } = pageArgs(q);
    const qb = this.repo.createQueryBuilder('u').orderBy('u.createdAt', 'DESC').skip(skip).take(take);
    if (q.search) qb.andWhere('u.username ILIKE :s', { s: `%${q.search}%` });
    if (q.role) qb.andWhere(':role = ANY(u.roles)', { role: q.role });
    if (q.staffOnly) qb.andWhere('u.roles && :staff', { staff: STAFF_ROLES });
    const [items, total] = await qb.getManyAndCount();
    return { items: items.map(toPublicUser), total, page, limit };
  }

  async updateRoles(id: string, roles: Role[], institutionId?: string | null) {
    const user = await this.getById(id);
    if (roles.includes(Role.FOCAL_PERSON) && !(institutionId ?? user.institutionId)) {
      throw new BadRequestException('A focal person must be linked to an institution.');
    }
    user.roles = roles;
    if (institutionId !== undefined) user.institutionId = institutionId;
    return this.repo.save(user);
  }

  async addRole(id: string, role: Role) {
    const user = await this.getById(id);
    if (!user.roles.includes(role)) {
      user.roles = [...user.roles, role];
      await this.repo.save(user);
    }
    return user;
  }

  async setActive(id: string, isActive: boolean) {
    const user = await this.getById(id);
    user.isActive = isActive;
    return this.repo.save(user);
  }

  async resetPassword(id: string, temporaryPassword: string) {
    const user = await this.getById(id);
    await this.repo.update(user.id, {
      passwordHash: await bcrypt.hash(temporaryPassword, 12),
      mustChangePassword: true,
      failedLogins: 0,
      lockedUntil: null,
    });
  }

  async resetTwoFactor(id: string) {
    await this.getById(id);
    await this.repo.update(id, { twoFactorEnabled: false, twoFactorSecret: null });
  }

  save(user: User) {
    return this.repo.save(user);
  }

  update(id: string, patch: Partial<User>) {
    return this.repo.update(id, patch);
  }

  async remove(id: string) {
    await this.repo.delete(id);
  }

  idsWithRole(role: Role) {
    return this.repo
      .find({ where: { roles: ArrayContains([role]), isActive: true }, select: { id: true } })
      .then((r) => r.map((u) => u.id));
  }

  /** Active focal person accounts for the given institutions. */
  focalPersonIds(institutionIds: string[]) {
    if (!institutionIds.length) return Promise.resolve([] as string[]);
    return this.repo
      .createQueryBuilder('u')
      .select('u.id', 'id')
      .where('u.institutionId IN (:...ids)', { ids: institutionIds })
      .andWhere(':role = ANY(u.roles)', { role: Role.FOCAL_PERSON })
      .andWhere('u.isActive = true')
      .getRawMany<{ id: string }>()
      .then((rows) => rows.map((r) => r.id));
  }

  searchUsernames(term: string) {
    return this.repo.find({ where: { username: ILike(`%${term}%`) }, take: 10 });
  }
}
