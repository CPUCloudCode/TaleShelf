import type { AnilistMedia } from '@taleshelf/metadata';
import type {
  BookImportCandidate,
  BookImportPayload,
  Locale,
  MediaList,
  MediaListEntry,
} from '@taleshelf/contracts';

/**
 * Manga lists count a whole series, the book catalogue holds single volumes. A series is therefore
 * matched to its first volume: that one gets status, rating and lists, and the progress in the
 * series goes into the private note, so nothing is invented for the other volumes.
 */

/** From here on, the first volume is certainly behind the reader. */
const FIRST_VOLUME_CHAPTERS = 10;
const statusOf: Record<MediaListEntry['status'], BookImportPayload['status']> = {
  CURRENT: 'READING',
  PLANNING: 'PLANNING',
  COMPLETED: 'COMPLETED',
  DROPPED: 'DROPPED',
  PAUSED: 'ON_HOLD',
  REPEATING: 'COMPLETED',
};
export function firstVolumeStatus(entry: MediaListEntry): BookImportPayload['status'] {
  const past = (entry.volumes ?? 0) >= 1 || entry.progress >= FIRST_VOLUME_CHAPTERS;
  return past && entry.status !== 'PLANNING' ? 'COMPLETED' : statusOf[entry.status];
}

const words: Record<
  Locale,
  Record<MediaListEntry['status'], string> & { chapters: string; volumes: string; series: string }
> = {
  de: {
    series: 'Ganze Reihe',
    chapters: 'Kapitel',
    volumes: 'Bände',
    CURRENT: 'lese ich',
    PLANNING: 'geplant',
    COMPLETED: 'fertig gelesen',
    DROPPED: 'abgebrochen',
    PAUSED: 'pausiert',
    REPEATING: 'lese ich noch einmal',
  },
  en: {
    series: 'Whole series',
    chapters: 'chapters',
    volumes: 'volumes',
    CURRENT: 'reading',
    PLANNING: 'planned',
    COMPLETED: 'finished',
    DROPPED: 'dropped',
    PAUSED: 'paused',
    REPEATING: 'rereading',
  },
  fr: {
    series: 'Série entière',
    chapters: 'chapitres',
    volumes: 'tomes',
    CURRENT: 'en cours',
    PLANNING: 'prévue',
    COMPLETED: 'terminée',
    DROPPED: 'abandonnée',
    PAUSED: 'en pause',
    REPEATING: 'en relecture',
  },
  es: {
    series: 'Serie completa',
    chapters: 'capítulos',
    volumes: 'tomos',
    CURRENT: 'leyendo',
    PLANNING: 'pendiente',
    COMPLETED: 'terminada',
    DROPPED: 'abandonada',
    PAUSED: 'en pausa',
    REPEATING: 'releyendo',
  },
  it: {
    series: 'Serie intera',
    chapters: 'capitoli',
    volumes: 'volumi',
    CURRENT: 'in lettura',
    PLANNING: 'pianificata',
    COMPLETED: 'finita',
    DROPPED: 'abbandonata',
    PAUSED: 'in pausa',
    REPEATING: 'in rilettura',
  },
};
function seriesNote(entry: MediaListEntry, source: MediaList['source'], locale: Locale) {
  const text = words[locale];
  const progress = [
    entry.volumes ? `${entry.volumes} ${text.volumes}` : '',
    entry.progress ? `${entry.progress} ${text.chapters}` : '',
  ].filter(Boolean);
  return (
    `${text.series} (${source === 'anilist' ? 'AniList' : 'MyAnimeList'}): ` +
    [text[entry.status], ...progress].join(', ')
  );
}

export function planManga(
  list: MediaList,
  /** Titles and authors by the ID of the source */
  names: Map<number, AnilistMedia>,
  locale: Locale,
): { rows: BookImportPayload[]; warnings: string[] } {
  const warnings: string[] = [];
  let nameless = 0;
  const rows = list.entries.flatMap((entry): BookImportPayload[] => {
    const known = names.get(entry.id);
    const titles = [
      ...new Set([...(known?.titles ?? []), entry.title].filter((title) => !!title)),
    ] as string[];
    if (!titles.length) {
      nameless++;
      return [];
    }
    return [
      {
        title: titles[0]!,
        author: known?.authors[0] ?? '',
        year: null,
        sourceKey: `${list.source}:${entry.id}`,
        isbns: [],
        status: firstVolumeStatus(entry),
        ...(entry.score && entry.status !== 'PLANNING' ? { rating: entry.score } : {}),
        totalPages: null,
        ...(entry.repeat ? { rereadCount: entry.repeat } : {}),
        // The last day belongs to the series, only the first one also to volume 1.
        completedAt: null,
        startedAt:
          entry.started && !entry.started.precision && entry.status !== 'PLANNING'
            ? entry.started.date
            : null,
        addedAt: null,
        notes: [entry.notes, seriesNote(entry, list.source, locale)]
          .filter(Boolean)
          .join('\n\n')
          .slice(0, 10000),
        review: '',
        spoiler: false,
        shelves: entry.lists ?? [],
        ...(entry.private ? { private: true } : {}),
        manga: {
          titles: titles.slice(0, 20),
          authors: known?.authors ?? [],
          country: known?.country ?? null,
        },
      },
    ];
  });
  if (nameless)
    warnings.push(`${nameless} Einträge gibt es bei AniList nicht mehr. Sie werden ausgelassen.`);
  return { rows, warnings };
}

const plain = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^\p{L}\p{N}]/gu, '');
/** Family name first or last, and "Ooba", "Ohba" or "Ōba", are the same person. */
const person = (value: string) =>
  value
    .split(/[\s,]+/)
    .map((word) =>
      plain(word)
        .replace(/ou|oo|oh(?=[^aeiou]|$)/g, 'o')
        .replace(/uu/g, 'u'),
    )
    .filter(Boolean)
    .sort()
    .join(' ');
/** 2: names volume 1 of the series, 1: carries the series title without a number, 0: neither. */
export function mangaVolumeMatch(
  manga: NonNullable<BookImportPayload['manga']>,
  candidate: Pick<BookImportCandidate, 'title' | 'subtitle' | 'authors'> & {
    preferredEdition?: { title: string } | null;
  },
): 0 | 1 | 2 {
  const authors = new Set(manga.authors.map(person));
  if (!candidate.authors.some((author) => authors.has(person(author)))) return 0;
  const names = manga.titles.map(plain).filter((title) => title.length > 1);
  let best: 0 | 1 = 0;
  for (const title of [
    candidate.subtitle ? candidate.title + ' ' + candidate.subtitle : '',
    candidate.title,
    candidate.preferredEdition?.title ?? '',
  ].map(plain))
    for (const name of names) {
      if (title === name) best = 1;
      else if (
        title.startsWith(name) &&
        /^(?:volume|vol|v|band|bd|tome|tomo|t|teil|book|no|nr|n)?0*1(?!\d|st)/.test(
          title.slice(name.length),
        )
      )
        return 2;
    }
  return best;
}
/** The one candidate to take without asking: volume 1 by name, else a single unnumbered book. */
export function mangaPick<
  T extends Parameters<typeof mangaVolumeMatch>[1] & { bookId: string | null },
>(manga: NonNullable<BookImportPayload['manga']>, candidates: T[]) {
  const rated = candidates.map((candidate) => ({
    candidate,
    match: mangaVolumeMatch(manga, candidate),
  }));
  const first = rated.filter((item) => item.match === 2).map((item) => item.candidate);
  const plainTitle = rated.filter((item) => item.match === 1).map((item) => item.candidate);
  return {
    pick:
      first.find((candidate) => candidate.bookId) ??
      first[0] ??
      (plainTitle.length === 1 ? plainTitle[0] : undefined),
    ranked: [...first, ...plainTitle],
  };
}
