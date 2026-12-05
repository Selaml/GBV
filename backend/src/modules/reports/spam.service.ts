import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Not, Repository } from 'typeorm';
import { sha256 } from '../../common/crypto/field-crypto';
import { Report } from './entities/report.entity';

/**
 * Automatic spam checks only. The platform never judges whether a story is
 * true: that is the institution's job.
 */
@Injectable()
export class SpamService {
  constructor(@InjectRepository(Report) private readonly reports: Repository<Report>) {}

  contentHash(description: string): string {
    return sha256(description.toLowerCase().replace(/\s+/g, ' ').trim());
  }

  async check(report: Report, honeypot?: string): Promise<string> {
    if (honeypot) throw new BadRequestException('Your report could not be sent.');
    const text = (report.description ?? '').trim();
    if (!report.violenceType) throw new BadRequestException('Choose what happened.');
    if (text.length < 20) {
      throw new BadRequestException('Please describe what happened in a few words (at least 20 characters).');
    }
    const links = text.match(/https?:\/\/|www\./gi)?.length ?? 0;
    if (links > 2) throw new BadRequestException('Please remove the links from your description.');
    if (/(.)\1{14,}/.test(text)) throw new BadRequestException('Your description looks like random text.');
    const letters = text.replace(/[\s\d\p{P}]/gu, '').length;
    if (letters < text.length * 0.4) throw new BadRequestException('Your description looks like random text.');

    const hash = this.contentHash(text);
    const duplicate = await this.reports.count({
      where: {
        contentHash: hash,
        isDraft: false,
        submittedAt: MoreThan(new Date(Date.now() - 24 * 3600_000)),
        id: Not(report.id),
      },
    });
    if (duplicate) {
      throw new BadRequestException(
        'This report was already sent in the last 24 hours. Use your reference code to follow it.',
      );
    }
    return hash;
  }
}
