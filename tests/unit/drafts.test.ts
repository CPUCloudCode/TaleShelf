import { describe, expect, it } from 'vitest';
import {
  editorDraftCreateInput,
  editorDraftTitle,
  publishedListCreateInput,
  viewingRouteCreateInput,
} from '../../packages/contracts/src/index.js';
import { draftMessages } from '../../apps/web/src/i18n/messages/drafts';

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const list = { kind: 'LIST', language: 'de', texts: {}, listKind: 'COMMUNITY', items: [] };
const route = { kind: 'ROUTE', language: 'de', texts: {}, goal: null, steps: [] };
const accepts = (content: object) => editorDraftCreateInput.safeParse({ content }).success;

describe('Drafts of lists and routes', () => {
  it('may be as unfinished as they were left', () => {
    expect(accepts(list)).toBe(true);
    expect(accepts(route)).toBe(true);
    // Too short a name, no English version, half an address: fine for later, not for submitting.
    const texts = { de: { title: 'A', description: '', sourceUrl: 'https:' } };
    expect(accepts({ ...list, texts, items: [{ kind: 'media', id: id(1) }] })).toBe(true);
    expect(accepts({ ...route, texts, goal: { mediaId: id(1), notes: { de: 'x' } } })).toBe(true);
    const { kind, listKind, ...content } = { ...list, texts };
    expect(publishedListCreateInput.safeParse({ ...content, kind: listKind }).success).toBe(false);
    expect(kind).toBe('LIST');
  });
  it('hold nothing larger or other than a proposal could', () => {
    const entry = { kind: 'media', id: id(1) };
    expect(accepts({ ...list, items: [entry, entry] })).toBe(false);
    expect(
      accepts({
        ...list,
        items: Array.from({ length: 501 }, (_, index) => ({ kind: 'media', id: id(index) })),
      }),
    ).toBe(false);
    expect(accepts({ ...list, texts: { de: { title: 'x'.repeat(81) } } })).toBe(false);
    expect(accepts({ ...list, note: 'x' })).toBe(false);
    expect(accepts({ ...route, steps: [{ kind: 'movie' }] })).toBe(false);
    expect(accepts({ ...list, kind: 'ROUTE' })).toBe(false);
  });
  it('take their name from the original language, then from any other', () => {
    const text = (title: string) => ({ title, description: '', sourceUrl: null });
    expect(editorDraftTitle({ language: 'de', texts: { en: text('E'), de: text('D') } })).toBe('D');
    expect(editorDraftTitle({ language: 'de', texts: { en: text('E'), de: text(' ') } })).toBe('E');
    expect(editorDraftTitle({ language: 'de', texts: {} })).toBe('');
  });
  it('can be named when something is submitted', () => {
    const texts = { en: { title: 'Name' } };
    const items = [1, 2].map((n) => ({ kind: 'media', id: id(n) }));
    const input = { language: 'en', texts, kind: 'COMMUNITY', items };
    expect(publishedListCreateInput.parse(input).draftId).toBeNull();
    expect(publishedListCreateInput.parse({ ...input, draftId: id(9) }).draftId).toBe(id(9));
    const steps = [{ kind: 'movie', mediaId: id(2) }];
    const way = { language: 'en', texts, goal: { mediaId: id(1) }, steps, draftId: id(9) };
    expect(viewingRouteCreateInput.parse(way).draftId).toBe(id(9));
  });
  it('have singular and plural in every language', () => {
    for (const messages of Object.values(draftMessages))
      for (const key of ['drafts.waiting', 'drafts.missing'] as const)
        expect(messages[key].split('|')).toHaveLength(2);
  });
});
