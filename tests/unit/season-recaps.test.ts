import { describe, expect, it } from 'vitest';
import {
  auraBreakdown,
  editorDraft,
  SEASON_RECAP_LIMITS,
  seasonRecapCreateInput,
  seasonRecapUpdateInput,
  seasonRecapVoteInput,
  tidyRecap,
  type SeasonRecapItem,
  type SpoilerGate,
} from '../../packages/contracts/src/index.js';
import { bestRecap } from '../../apps/api/src/season-recaps/rules.js';
import { clearsMark, reachedIn, type SeenEpisode } from '../../apps/api/src/spoilers/rules.js';
import { seasonRecapMessages } from '../../apps/web/src/i18n/messages/season-recaps.js';

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const text = 'Walter und Jesse '.repeat(8);
const input = { mediaId: id(1), season: 1, episode: 7, language: 'de', text };

describe('season recap input', () => {
  it('keeps paragraphs and tidies the rest', () => {
    expect(tidyRecap('  Eins \r\n\r\n\r\n\n Zwei\t\n')).toBe('Eins\n\n Zwei');
    expect(seasonRecapCreateInput.parse(input).text).toBe(text.trim());
    expect(seasonRecapCreateInput.parse(input).draftId).toBeNull();
  });
  it('checks the length of what is left, not of what was typed', () => {
    const accepts = (value: string) =>
      seasonRecapCreateInput.safeParse({ ...input, text: value }).success;
    const { minText, maxText } = SEASON_RECAP_LIMITS;
    expect(accepts('x'.repeat(minText))).toBe(true);
    expect(accepts('x' + ' '.repeat(minText))).toBe(false);
    expect(accepts('x'.repeat(maxText) + '\n\n')).toBe(true);
    expect(accepts('x'.repeat(maxText + 1))).toBe(false);
  });
  it('only takes regular seasons and the languages of the app', () => {
    const accepts = (value: object) =>
      seasonRecapCreateInput.safeParse({ ...input, ...value }).success;
    expect(accepts({ season: 0 })).toBe(false);
    expect(accepts({ episode: 0 })).toBe(false);
    expect(accepts({ language: 'nl' })).toBe(false);
  });
  it('cannot move to another season afterwards', () => {
    const { mediaId, season, ...rest } = input;
    expect(seasonRecapUpdateInput.safeParse({ ...rest, revision: 1 }).success).toBe(true);
    expect(seasonRecapUpdateInput.safeParse({ ...rest, revision: 1, season }).success).toBe(false);
    expect(seasonRecapUpdateInput.safeParse({ ...rest, revision: 1, mediaId }).success).toBe(false);
  });
  it('asks for a reason for everything but an approval', () => {
    const accepts = (value: object) =>
      seasonRecapVoteInput.safeParse({ revision: 1, currentId: null, ...value }).success;
    expect(accepts({ verdict: 'APPROVE' })).toBe(true);
    expect(accepts({ verdict: 'APPROVE', currentId: id(2) })).toBe(true);
    expect(accepts({ verdict: 'REJECT' })).toBe(false);
    expect(accepts({ verdict: 'REJECT', comment: 'Zu kurz' })).toBe(true);
    expect(accepts({ verdict: 'APPROVE', other: 1 })).toBe(false);
  });
  it('may be unfinished as a draft', () => {
    const draft = { kind: 'RECAP', mediaId: null, season: null, episode: null, language: 'de' };
    expect(editorDraft.parse(draft)).toEqual({ ...draft, text: '', proposal: null });
  });
});

describe('how far a member can write', () => {
  const series = (marks: Record<number, string>): SeenEpisode[] =>
    Object.entries(marks).flatMap(([season, seen]) =>
      [...seen].map((mark, index) => ({
        season: Number(season),
        episode: index + 1,
        watched: mark === 'x',
      })),
    );
  it('ends with the last episode seen without a gap', () => {
    const seen = series({ 1: 'xxx', 2: 'xx-x' });
    expect(reachedIn(seen, [], 1, false)).toBe(3);
    expect(reachedIn(seen, [], 2, false)).toBe(2);
    expect(reachedIn(series({ 1: 'xx-', 2: 'xxx' }), [], 2, false)).toBeNull();
    expect(reachedIn(series({ 1: '--' }), [], 1, false)).toBeNull();
  });
  it('covers everything once an ended series is completed', () => {
    expect(reachedIn(series({ 1: 'x--' }), [], 1, true)).toBe(3);
  });
  it('is never beyond what the spoiler rule lets through', () => {
    const seen = series({ 1: 'xx', 2: 'xx', 3: 'x-' });
    for (const missing of [[], [1], [2], [3], [4]])
      for (const season of [1, 2, 3]) {
        const episode = reachedIn(seen, missing, season, false);
        if (episode !== null)
          expect(clearsMark(seen, missing, { season, episode }, false)).toBe(true);
      }
    expect(reachedIn(seen, [2], 1, false)).toBe(2);
    expect(reachedIn(seen, [2], 3, false)).toBeNull();
  });
});

describe('the recap a reader gets', () => {
  const gate = { until: { season: 1, episode: 7 } } as SpoilerGate;
  const recap = (language: string, value: Partial<SeasonRecapItem> = {}) =>
    ({ id: language, language, gate: null, ...value }) as SeasonRecapItem;
  it('is in their language, then in English, then the newest', () => {
    const all = [recap('fr'), recap('en'), recap('de')];
    expect(bestRecap(all, 'de')?.id).toBe('de');
    expect(bestRecap(all, 'it')?.id).toBe('en');
    expect(bestRecap([recap('fr'), recap('es')], 'it')?.id).toBe('fr');
    expect(bestRecap([], 'de')).toBeNull();
  });
  it('is rather one they may read than one in their language', () => {
    expect(bestRecap([recap('de', { gate }), recap('en')], 'de')?.id).toBe('en');
    expect(bestRecap([recap('en', { gate }), recap('de', { gate })], 'de')?.id).toBe('de');
  });
});

describe('season recaps elsewhere', () => {
  it('count towards Aura up to a cap', () => {
    expect(auraBreakdown({ recaps: 2 }).points).toBe(30);
    expect(auraBreakdown({ recaps: 500 }).points).toBe(1500);
  });
  it('have singular and plural in every language', () => {
    for (const messages of Object.values(seasonRecapMessages))
      for (const key of ['recap.earlier', 'recap.characters'] as const)
        expect(messages[key].split('|')).toHaveLength(2);
  });
});
