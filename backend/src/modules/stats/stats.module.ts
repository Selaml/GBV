import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Roles } from '../../common/decorators';
import { Role } from '../../common/enums';

/** Counts between 1 and 4 are hidden so small groups cannot be re-identified. */
const MIN_CELL = 5;

function suppress(n: number): number | '<5' {
  return n > 0 && n < MIN_CELL ? '<5' : n;
}

@Injectable()
export class StatsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private async rows<T>(sql: string): Promise<T[]> {
    return this.db.query(sql) as Promise<T[]>;
  }

  async dashboard() {
    const [byType, byRegion, byStatus, response, totals, monthly] = await Promise.all([
      this.rows<{ key: string; n: string }>(
        `SELECT "violenceType" AS key, COUNT(*) AS n FROM reports WHERE "isDraft" = false GROUP BY 1 ORDER BY 2 DESC`,
      ),
      this.rows<{ key: string; n: string }>(
        `SELECT COALESCE(region, 'Not given') AS key, COUNT(*) AS n FROM reports WHERE "isDraft" = false GROUP BY 1 ORDER BY 2 DESC`,
      ),
      this.rows<{ key: string; n: string }>(`SELECT status AS key, COUNT(*) AS n FROM report_recipients GROUP BY 1`),
      this.rows<{ median_hours: string | null; avg_hours: string | null; opened: string; waiting: string }>(
        `SELECT
           percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM ("openedAt" - "createdAt")) / 3600) AS median_hours,
           AVG(EXTRACT(EPOCH FROM ("openedAt" - "createdAt")) / 3600) AS avg_hours,
           COUNT("openedAt") AS opened,
           COUNT(*) FILTER (WHERE "openedAt" IS NULL) AS waiting
         FROM report_recipients`,
      ),
      this.rows<{ reports: string; users: string; sessions: string; supported: string; posts: string }>(
        `SELECT
           (SELECT COUNT(*) FROM reports WHERE "isDraft" = false) AS reports,
           (SELECT COUNT(*) FROM users WHERE 'USER' = ANY(roles)) AS users,
           (SELECT COUNT(*) FROM bookings WHERE status = 'COMPLETED') AS sessions,
           (SELECT COUNT(*) FROM donation_applications WHERE status = 'PAID') AS supported,
           (SELECT COUNT(*) FROM posts WHERE status = 'PUBLISHED') AS posts`,
      ),
      this.rows<{ month: string; n: string }>(
        `SELECT to_char(date_trunc('month', "submittedAt"), 'YYYY-MM') AS month, COUNT(*) AS n
         FROM reports WHERE "isDraft" = false AND "submittedAt" > NOW() - INTERVAL '12 months'
         GROUP BY 1 ORDER BY 1`,
      ),
    ]);
    const cells = (list: { key: string; n: string }[]) => list.map((r) => ({ key: r.key, count: suppress(Number(r.n)) }));
    const r = response[0];
    const t = totals[0];
    return {
      generatedAt: new Date(),
      totals: {
        reports: Number(t?.reports ?? 0),
        users: Number(t?.users ?? 0),
        completedSessions: Number(t?.sessions ?? 0),
        peopleSupported: Number(t?.supported ?? 0),
        publishedStories: Number(t?.posts ?? 0),
      },
      reportsByType: cells(byType),
      reportsByRegion: cells(byRegion),
      recipientsByStatus: cells(byStatus),
      reportsByMonth: monthly.map((m) => ({ key: m.month, count: suppress(Number(m.n)) })),
      response: {
        medianHoursToOpen: r?.median_hours ? Math.round(Number(r.median_hours) * 10) / 10 : null,
        averageHoursToOpen: r?.avg_hours ? Math.round(Number(r.avg_hours) * 10) / 10 : null,
        opened: Number(r?.opened ?? 0),
        waiting: Number(r?.waiting ?? 0),
      },
    };
  }
}

@Controller('admin/stats')
class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get()
  @Roles(Role.ANALYST, Role.SUPER_ADMIN, Role.INSTITUTION_MANAGER)
  dashboard() {
    return this.stats.dashboard();
  }
}

@Module({
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
