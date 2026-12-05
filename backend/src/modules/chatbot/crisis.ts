/**
 * Phrases that suggest immediate danger or self-harm. When any matches, the
 * assistant shows emergency contacts FIRST, before anything else.
 *
 * The Amharic, Afaan Oromo and Tigrinya lists are a starting point and MUST be
 * reviewed and extended by native speakers and crisis professionals.
 */
export const CRISIS_PHRASES: Record<string, string[]> = {
  en: [
    'kill myself',
    'end my life',
    'suicide',
    'want to die',
    'hurt myself',
    'self harm',
    'self-harm',
    'he will kill me',
    'going to kill me',
    'trying to kill me',
    'in danger',
    'he is here',
    'he is outside',
    'help me now',
    'being attacked',
    'locked me',
    'emergency',
    'bleeding',
  ],
  am: ['ራሴን ልገድል', 'ራሴን ማጥፋት', 'መሞት እፈልጋለሁ', 'ሊገድለኝ', 'አደጋ ላይ ነኝ', 'እርዱኝ', 'ደም እየፈሰሰኝ'],
  om: ['of ajjeesuu', 'du\'uu barbaada', 'na ajjeesuu', 'balaa keessa jira', 'na gargaaraa'],
  ti: ['ነብሰይ ክቐትል', 'ክሞት ደልየ', 'ክቐትለኒ', 'ኣብ ሓደጋ', 'ሓግዙኒ'],
};

export function detectCrisis(text: string): boolean {
  const lower = text.toLowerCase();
  return Object.values(CRISIS_PHRASES).some((list) => list.some((p) => lower.includes(p.toLowerCase())));
}

/** Simple keyword → violence type mapping used to pick guidance when the AI is off. */
export const TOPIC_KEYWORDS: Record<string, string[]> = {
  SEXUAL: ['rape', 'raped', 'sexual', 'assault', 'harass', 'touched', 'forced sex', 'አስገድዶ', 'ጾታዊ', 'gudeeda', 'ዓመጽ'],
  PHYSICAL: ['hit', 'beat', 'beaten', 'punch', 'kick', 'slap', 'injur', 'መታኝ', 'reebe', 'ወቕዓኒ'],
  DOMESTIC: ['husband', 'partner', 'boyfriend', 'home', 'marriage', 'family', 'ባሌ', 'abbaa manaa', 'ሰብኣየይ'],
  EMOTIONAL: ['insult', 'threat', 'control', 'humiliat', 'scared', 'afraid', 'ይሰድበኛል', 'doorsisa'],
  ECONOMIC: ['money', 'salary', 'job', 'property', 'inherit', 'ገንዘብ', 'maallaq'],
  CHILD_ABUSE: ['child', 'my daughter', 'my son', 'student', 'girl under', 'ልጅ', 'daa\'ima', 'ቆልዓ'],
  ONLINE: ['online', 'photo', 'video', 'facebook', 'telegram', 'tiktok', 'blackmail', 'hack', 'ፎቶ'],
  TRAFFICKING: ['traffick', 'abroad', 'passport', 'sold', 'broker', 'arab', 'ደላላ'],
  HARMFUL_PRACTICES: ['forced marriage', 'early marriage', 'abduct', 'fgm', 'cutting', 'ጠለፋ', 'ግርዛት'],
};
