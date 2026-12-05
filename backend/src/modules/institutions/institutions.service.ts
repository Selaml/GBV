import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Page, pageArgs } from '../../common/pagination';
import { Institution } from './institution.entity';
import {
  CreateInstitutionDto,
  InstitutionQueryDto,
  SuggestQueryDto,
  UpdateInstitutionDto,
} from './institutions.dto';

@Injectable()
export class InstitutionsService {
  constructor(
    @InjectRepository(Institution) private readonly repo: Repository<Institution>,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  /**
   * Public profile: the institution plus how fast it usually opens new reports,
   * from the last 6 months. Only shown once there are at least 3 reports, so a
   * single case can never be identified from it.
   */
  async profile(id: string) {
    const inst = await this.get(id);
    const [row] = await this.db.query(
      `SELECT count(*)::int AS n,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM ("openedAt" - "createdAt")) / 3600) AS median_hours
         FROM report_recipients
        WHERE "institutionId" = $1 AND "openedAt" IS NOT NULL AND "createdAt" > now() - interval '6 months'`,
      [id],
    );
    const enough = row && row.n >= 3;
    return {
      ...inst,
      typicalReplyHours: enough ? Math.max(1, Math.round(Number(row.median_hours))) : null,
    };
  }

  async list(q: InstitutionQueryDto, includeInactive = false): Promise<Page<Institution>> {
    const { skip, take, page, limit } = pageArgs(q);
    const qb = this.repo
      .createQueryBuilder('i')
      .orderBy('i.priority', 'ASC')
      .addOrderBy('i.name', 'ASC')
      .skip(skip)
      .take(take);
    if (!includeInactive) qb.andWhere('i.isActive = true');
    if (q.search) qb.andWhere('(i.name ILIKE :s OR i.city ILIKE :s OR i.description ILIKE :s)', { s: `%${q.search}%` });
    if (q.type) qb.andWhere('i.type = :type', { type: q.type });
    if (q.region) qb.andWhere('i.region ILIKE :region', { region: q.region });
    if (q.city) qb.andWhere('i.city ILIKE :city', { city: q.city });
    if (q.violenceType) qb.andWhere(':vt = ANY(i.violenceTypes)', { vt: q.violenceType });
    if (q.acceptsReports !== undefined) qb.andWhere('i.acceptsReports = :ar', { ar: q.acceptsReports });
    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit };
  }

  /**
   * Where to report, in priority order: institutions that handle this type of
   * violence, closest first (same city, then same region), then by priority.
   */
  async suggest(q: SuggestQueryDto) {
    const qb = this.repo
      .createQueryBuilder('i')
      .where('i.isActive = true')
      .andWhere(':vt = ANY(i.violenceTypes)', { vt: q.violenceType })
      .addSelect(
        `(CASE WHEN LOWER(i.city) = LOWER(:city) THEN 0 WHEN LOWER(i.region) = LOWER(:region) THEN 1 ELSE 2 END)`,
        'distance_rank',
      )
      .setParameters({ city: q.city ?? '', region: q.region ?? '' })
      .orderBy('distance_rank', 'ASC')
      .addOrderBy('i.acceptsReports', 'DESC')
      .addOrderBy('i.priority', 'ASC')
      .take(q.limit ?? 10);
    return qb.getMany();
  }

  async get(id: string, includeInactive = false): Promise<Institution> {
    const inst = await this.repo.findOne({ where: { id } });
    if (!inst || (!includeInactive && !inst.isActive)) throw new NotFoundException('Institution not found.');
    return inst;
  }

  findByIds(ids: string[]) {
    return ids.length ? this.repo.find({ where: { id: In(ids) } }) : Promise.resolve([]);
  }

  create(dto: CreateInstitutionDto) {
    return this.repo.save(this.repo.create({ ...dto, lastCheckedAt: new Date() }));
  }

  async update(id: string, dto: UpdateInstitutionDto) {
    const inst = await this.get(id, true);
    Object.assign(inst, dto);
    return this.repo.save(inst);
  }

  /** "Verify" = a staff member checked the details are correct today. */
  async verify(id: string) {
    const inst = await this.get(id, true);
    inst.isVerified = true;
    inst.lastCheckedAt = new Date();
    return this.repo.save(inst);
  }
}
