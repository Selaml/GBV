import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AiService } from '../ai/ai.service';
import { BannedWord, ModerationFlag } from './community.entities';

const PHONE = /(?:\+?251[\s-]?|0)?9\d{2}[\s-]?\d{3}[\s-]?\d{3}\b|\b\d{9,13}\b/;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|org|net|et|io)\b/i;

const AI_SYSTEM = `You check community posts on a support platform for survivors of gender-based violence.
Reply with JSON only, no other text: {"abusive": boolean, "personalInfo": boolean, "reason": string}.
"abusive" = insults, harassment, threats, hate, victim-blaming, or sexual content aimed at a person.
"personalInfo" = details that could identify a real person: full names, exact addresses, workplaces, schools, phone numbers, social media handles.
Describing one's own experience without identifying details is NOT personal info. "reason" is one short sentence.`;

/**
 * Flags content for a human moderator. It never publishes or removes anything
 * by itself: the AI and word list only decide what a moderator looks at first.
 */
@Injectable()
export class ModerationService {
  private cache: { words: BannedWord[]; at: number } | null = null;

  constructor(
    @InjectRepository(BannedWord) private readonly words: Repository<BannedWord>,
    private readonly ai: AiService,
  ) {}

  invalidateWords() {
    this.cache = null;
  }

  private async bannedWords() {
    if (!this.cache || Date.now() - this.cache.at > 60_000) {
      this.cache = { words: await this.words.find(), at: Date.now() };
    }
    return this.cache.words;
  }

  async analyze(text: string, useAi = true): Promise<ModerationFlag[]> {
    const flags: ModerationFlag[] = [];
    const lower = text.toLowerCase();
    for (const w of await this.bannedWords()) {
      if (lower.includes(w.word.toLowerCase())) flags.push({ type: 'ABUSIVE_WORD', detail: w.word });
    }
    const phone = text.match(PHONE);
    if (phone) flags.push({ type: 'PHONE', detail: 'Looks like a phone number' });
    if (EMAIL.test(text)) flags.push({ type: 'EMAIL', detail: 'Looks like an email address' });
    if (LINK.test(text)) flags.push({ type: 'LINK', detail: 'Contains a link' });

    if (useAi && this.ai.enabled) {
      const out = await this.ai.complete(AI_SYSTEM, [{ role: 'user', content: text.slice(0, 8000) }], {
        maxTokens: 300,
        effort: 'low',
      });
      if (out) {
        try {
          const json = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)) as {
            abusive?: boolean;
            personalInfo?: boolean;
            reason?: string;
          };
          if (json.abusive) flags.push({ type: 'AI_ABUSE', detail: String(json.reason ?? 'Possibly abusive') });
          if (json.personalInfo) flags.push({ type: 'AI_PERSONAL_INFO', detail: String(json.reason ?? 'May identify someone') });
        } catch {
          // Unparseable answer: rely on the word list and patterns.
        }
      }
    }
    return flags;
  }
}
