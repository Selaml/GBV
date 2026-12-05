import { Body, Controller, HttpCode, Injectable, Module, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Public } from '../../common/decorators';
import { ViolenceType } from '../../common/enums';
import { AiService } from '../ai/ai.service';
import { GuidanceModule, GuidanceService, PublicGuidance } from '../guidance/guidance.module';
import { InstitutionsModule } from '../institutions/institutions.module';
import { InstitutionsService } from '../institutions/institutions.service';
import { EmergencyContact, SettingsService } from '../settings/settings.module';
import { SupportServicesModule, SupportServicesService } from '../support-services/support-services.module';
import { TherapistsService } from '../therapy/therapists.service';
import { TherapyModule } from '../therapy/therapy.module';
import { detectCrisis, TOPIC_KEYWORDS } from './crisis';

class ChatTurnDto {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  content: string;
}

class ChatDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ChatTurnDto)
  messages: ChatTurnDto[];

  @IsIn(['en', 'am', 'om', 'ti'])
  language: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  region?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;
}

const LANGUAGE_NAMES: Record<string, string> = { en: 'English', am: 'Amharic', om: 'Afaan Oromo', ti: 'Tigrinya' };

const FALLBACK_TEXT: Record<string, { intro: string; generic: string; disclaimer: string }> = {
  en: {
    intro: 'Here is what our reviewed guidance says:',
    generic:
      'I can help you understand your options. Tell me a little about what happened, or choose a topic in Guidance. You can also report safely, find a hospital, or talk to a therapist.',
    disclaimer: 'I am an automated assistant, not a doctor, lawyer or counsellor.',
  },
  am: {
    intro: 'የተገመገመው መመሪያችን የሚለው ይህ ነው፦',
    generic: 'አማራጮችዎን እንዲረዱ ልረዳዎ እችላለሁ። ስለሆነው ትንሽ ይንገሩኝ ወይም ከመመሪያ ርዕስ ይምረጡ።',
    disclaimer: 'እኔ አውቶማቲክ ረዳት ነኝ እንጂ ሐኪም፣ ጠበቃ ወይም አማካሪ አይደለሁም።',
  },
  om: {
    intro: 'Qajeelfamni keenya inni ilaalame kana jedha:',
    generic: 'Filannoowwan kee akka hubattu si gargaaruu nan danda\'a. Waan ta\'e xiqqoo natti himi ykn mata-duree qajeelfamaa filadhu.',
    disclaimer: 'Ani gargaaraa ofumaan hojjetu malee ogeessa fayyaa, abukaatoo ykn gorsaa miti.',
  },
  ti: {
    intro: 'እቲ ዝተገምገመ መምርሒና ዝብሎ እዚ እዩ፦',
    generic: 'ኣማራጺታትኪ ንክትርድኢ ክሕግዘኪ እኽእል እየ። ብዛዕባ ዘጋጠመ ቁሩብ ንገርኒ ወይ ካብ መምርሒ ኣርእስቲ ምረጺ።',
    disclaimer: 'ኣነ ኣውቶማቲክ ሓጋዚ እየ፡ ሓኪም፡ ጠበቓ ወይ ኣማኻሪ ኣይኮንኩን።',
  },
};

@Injectable()
export class ChatbotService {
  constructor(
    private readonly ai: AiService,
    private readonly guidance: GuidanceService,
    private readonly institutions: InstitutionsService,
    private readonly services: SupportServicesService,
    private readonly therapists: TherapistsService,
    private readonly settings: SettingsService,
  ) {}

  private pickTopic(text: string, all: PublicGuidance[]): PublicGuidance | undefined {
    const lower = text.toLowerCase();
    let best: { g: PublicGuidance; score: number } | undefined;
    for (const g of all) {
      const words = TOPIC_KEYWORDS[g.category] ?? [];
      let score = words.filter((w) => lower.includes(w.toLowerCase())).length;
      if (lower.includes(g.title.toLowerCase())) score += 2;
      if (score > 0 && (!best || score > best.score)) best = { g, score };
    }
    return best?.g;
  }

  private guidanceDigest(g: PublicGuidance) {
    const list = (label: string, items: string[]) => (items.length ? `${label}:\n- ${items.join('\n- ')}` : '');
    return [
      `## ${g.title} [category ${g.category}]`,
      g.summary,
      list('Urgent steps', g.urgentSteps),
      list('What to do', g.whatToDo),
      list('What not to do', g.whatNotToDo),
      list('Keeping evidence', g.evidenceTips),
      list('Your rights', g.rights),
      `Who to contact: ${g.whoToContact}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  async chat(dto: ChatDto) {
    const lang = dto.language;
    const lastUser = [...dto.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const allText = dto.messages.filter((m) => m.role === 'user').map((m) => m.content).join('\n');
    const crisis = detectCrisis(lastUser);
    const emergencyContacts = await this.settings.get<EmergencyContact[]>('emergencyContacts');

    const allGuidance = await this.guidance.listPublished(lang);
    const topic = this.pickTopic(allText, allGuidance);
    const category = topic?.category ?? ViolenceType.OTHER;

    const [institutions, hospitals, therapists] = await Promise.all([
      this.institutions.suggest({ violenceType: category, region: dto.region, city: dto.city, limit: 4 }),
      this.services
        .list({ type: undefined, region: dto.region, city: dto.city, postRapeCare: category === ViolenceType.SEXUAL, page: 1, limit: 3 })
        .then((p) => p.items.filter((s) => s.type === 'HOSPITAL')),
      this.therapists.browse({ language: lang }).then((l) => l.slice(0, 3)),
    ]);

    const suggestions = {
      guidance: topic ? [{ category: topic.category, title: topic.title }] : [],
      institutions: institutions.map((i) => ({ id: i.id, name: i.name, phone: i.phone, city: i.city })),
      hospitals: hospitals.map((h) => ({ id: h.id, name: h.name, phone: h.phone, city: h.city, postRapeCare: h.postRapeCare })),
      therapists: therapists.map((t) => ({ id: t.id, displayName: t.displayName })),
    };

    let reply: string | null = null;
    if (this.ai.enabled) {
      const context = [
        '# Approved guidance (the ONLY source you may use for advice)',
        ...allGuidance.map((g) => this.guidanceDigest(g)),
        '# Directory suggestions for this person',
        ...suggestions.institutions.map((i) => `- Institution: ${i.name} (${i.city}) ${i.phone ?? ''}`),
        ...suggestions.hospitals.map((h) => `- Hospital: ${h.name} (${h.city}) ${h.phone ?? ''}${h.postRapeCare ? ' — offers post-rape care' : ''}`),
        ...suggestions.therapists.map((t) => `- Therapist on this platform: ${t.displayName}`),
        '# Emergency contacts',
        ...emergencyContacts.map((c) => `- ${c.label}: ${c.number}`),
      ].join('\n\n');
      const system = `You are a calm, warm support assistant on a website for survivors of gender-based violence.
Reply in ${LANGUAGE_NAMES[lang] ?? 'English'}, in short, simple sentences.
Rules:
- Use ONLY the approved guidance and directory below. If the answer is not there, say you don't know and suggest contacting one of the listed institutions or a therapist.
- Never guess medical or legal facts. Never invent phone numbers, places or names.
- If the person may be in immediate danger or mentions self-harm, start your reply with the emergency contacts.
- Believe the person. Never blame them. Never pressure them to report; explain options and let them choose.
- You are not a doctor, lawyer or counsellor; say so briefly when giving advice.
- Do not ask for names, addresses or other identifying details.
${crisis ? 'IMPORTANT: this message may describe immediate danger or self-harm. Lead with emergency contacts.' : ''}

${context}`;
      reply = await this.ai.complete(system, dto.messages.slice(-12), { maxTokens: 1200, effort: 'low' });
    }

    if (!reply) {
      const t = FALLBACK_TEXT[lang] ?? FALLBACK_TEXT.en;
      if (topic) {
        const steps = [...topic.urgentSteps, ...topic.whatToDo].slice(0, 5);
        reply = `${t.intro}\n\n**${topic.title}**\n${topic.summary}\n\n${steps.map((s) => `• ${s}`).join('\n')}\n\n${t.disclaimer}`;
      } else {
        reply = `${t.generic}\n\n${t.disclaimer}`;
      }
    }

    // Nothing from this conversation is stored.
    return { reply, crisis, emergencyContacts: crisis ? emergencyContacts : [], suggestions, aiPowered: this.ai.enabled };
  }
}

@Controller('chat')
class ChatbotController {
  constructor(private readonly chatbot: ChatbotService) {}

  @Post()
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60 * 60_000 } })
  chat(@Body() dto: ChatDto) {
    return this.chatbot.chat(dto);
  }
}

@Module({
  imports: [GuidanceModule, InstitutionsModule, SupportServicesModule, TherapyModule],
  controllers: [ChatbotController],
  providers: [ChatbotService],
})
export class ChatbotModule {}
