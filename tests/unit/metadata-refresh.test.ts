import { describe, expect, it, vi } from 'vitest';
import { TmdbError } from '../../packages/metadata/dist/index.js';
import { backfillAvailability } from '../../apps/worker/src/calendar.js';
import { refreshMetadata } from '../../apps/worker/src/metadata-refresh.js';

const zodError = () => Object.assign(new Error('format'), { name: 'ZodError' });
function setup(fail: Record<string, Error> = {}) {
  const update = vi.fn().mockResolvedValue({});
  const answer = (_type: string, id: string) =>
    fail[id] ? Promise.reject(fail[id]) : Promise.resolve({ id });
  const rows = ['1', '2', '3'].map((id) => ({
    id: 'm' + id,
    mediaId: 'm' + id,
    type: 'MOVIE',
    externalId: id,
  }));
  const log = { warn: vi.fn(), info: vi.fn() };
  const context = {
    db: {
      externalReference: { findMany: vi.fn().mockResolvedValue(rows) },
      media: { update },
      $queryRaw: vi.fn().mockResolvedValue(rows),
    },
    provider: {
      fullDetail: vi.fn(answer),
      watchProviderResults: vi.fn((type: string, id: string) => answer(type, id).then(() => ({}))),
    },
    log,
    language: 'de-DE',
    region: 'DE',
    tvmaze: false,
  };
  const persist = vi.fn().mockResolvedValue(undefined);
  const postponed = () => update.mock.calls.map(([args]) => args.where.id);
  return { context: context as never, persist: persist as never, stored: persist, postponed, log };
}

describe('metadata refresh', () => {
  it('goes on after a title that TMDB deleted and moves it to the end of the line', async () => {
    const { context, persist, stored, postponed, log } = setup({ 1: new TmdbError(404) });
    expect(await refreshMetadata(context, persist)).toEqual({ updated: 2, gone: 1, failed: 0 });
    expect(stored.mock.calls.map((call) => call[2].id)).toEqual(['2', '3']);
    expect(postponed()).toEqual(['m1']);
    expect(log.warn).not.toHaveBeenCalled();
  });
  it('goes on after a title that cannot be read or stored, and reports it', async () => {
    const { context, persist, stored, postponed, log } = setup({ 1: zodError() });
    stored.mockRejectedValueOnce(new Error('value too long'));
    expect(await refreshMetadata(context, persist)).toEqual({ updated: 1, gone: 0, failed: 2 });
    expect(postponed()).toEqual(['m1', 'm2']);
    expect(log.warn).toHaveBeenCalledTimes(2);
  });
  it.each([new TmdbError(401), new TmdbError(429), new TmdbError(503), new TypeError('fetch')])(
    'stops and keeps every place when TMDB is not available (%s)',
    async (error) => {
      const { context, persist, postponed } = setup({ 1: error });
      await expect(refreshMetadata(context, persist)).rejects.toBe(error);
      expect(postponed()).toEqual([]);
    },
  );
});

describe('availability backfill', () => {
  it('asks for a deleted title again after a week only and keeps its snapshot', async () => {
    const { context, log } = setup({ 1: new TmdbError(404), 2: new TmdbError(503) });
    const { update } = (context as { db: { media: { update: ReturnType<typeof vi.fn> } } }).db
      .media;
    expect(await backfillAvailability(context)).toEqual({ candidates: 3, updated: 1, gone: 1 });
    expect(update.mock.calls[0]![0]).toEqual({
      where: { id: 'm1' },
      data: { watchProvidersAt: expect.any(Date) },
    });
    // An outage is no reason to wait a week.
    expect(update.mock.calls.map(([args]) => args.where.id)).toEqual(['m1', 'm3']);
    expect(log.warn).toHaveBeenCalledTimes(1);
  });
});
