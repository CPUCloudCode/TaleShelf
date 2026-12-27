import type {
  AnimePart,
  FuzzyDay,
  ImportEpisodeWatch,
  ImportPayload,
  ImportRewatch,
  ImportWatch,
  MediaList,
  MediaListEntry,
} from '@taleshelf/contracts';
import type { AnilistMedia } from '@taleshelf/metadata';
import { episodePairs, type AnimeMap, type AnimeTargets } from './anime-map.js';
import { finalizeEpisodes, hash } from './collect.js';

/** From this many titles on one day, the day says when the list was filled in, not watched. */
const LIST_DAY = 6;
/** Viewings one row may add for rewatches; far beyond any real list. */
const MAX_REWATCH_EPISODES = 20000;

type Status = ImportPayload['status'];
/** Films know neither "watching" nor "rewatching": one that is not finished stays planned. */
const movieStatus: Record<MediaListEntry['status'], Status> = {
  CURRENT: 'PLANNING',
  PLANNING: 'PLANNING',
  COMPLETED: 'COMPLETED',
  DROPPED: 'DROPPED',
  PAUSED: 'ON_HOLD',
  REPEATING: 'COMPLETED',
};
/** How many source episodes count as seen; everything once the entry was completed. */
const seenLimit = (part: Pick<AnimePart, 'status' | 'progress' | 'total'>) =>
  part.status === 'PLANNING'
    ? 0
    : part.status === 'COMPLETED' || part.status === 'REPEATING'
      ? Infinity
      : part.progress;
/** The last source episode to look at, needed for ranges without an end. */
const horizon = (part: Pick<AnimePart, 'progress' | 'total'>) =>
  Math.max(part.progress, part.total ?? 0);

/** Removes days that only tell when the list was filled in. */
export function plausibleDays(entries: MediaListEntry[]) {
  const perDay = (field: 'started' | 'finished') => {
    const days = new Map<string, number>();
    for (const { [field]: value } of entries)
      if (value) days.set(value.date, (days.get(value.date) ?? 0) + 1);
    return days;
  };
  const starts = perDay('started');
  const ends = perDay('finished');
  let dropped = 0;
  const result = entries.map((entry) => {
    const started =
      entry.started && starts.get(entry.started.date)! < LIST_DAY ? entry.started : undefined;
    // A whole season finished on the day it was added, without a start: entered afterwards.
    const enteredLater =
      !!entry.finished &&
      !entry.started &&
      !!entry.added &&
      entry.progress > 3 &&
      Math.abs(Date.parse(entry.finished.date) - Date.parse(entry.added)) <= 86400000;
    const finished =
      entry.finished && !enteredLater && ends.get(entry.finished.date)! < LIST_DAY
        ? entry.finished
        : undefined;
    if ((entry.started && !started) || (entry.finished && !finished)) dropped++;
    const kept = { ...entry };
    if (!started) delete kept.started;
    if (!finished) delete kept.finished;
    return kept;
  });
  return { entries: result, dropped };
}

const lastSource = (targets: Record<string, Record<string, string>>) =>
  Math.max(
    ...Object.values(targets).flatMap((ranges) =>
      Object.keys(ranges).map((range) => {
        const end = range.split('-').at(-1);
        return end ? Number(end) : Infinity;
      }),
    ),
  );
const seasonOf = (key: string) => Number(key.split(':')[1]);
/**
 * Film or show? Some entries exist as both. One episode or a source that says "Movie" is the film;
 * otherwise a regular season wins over the compilation films made from it.
 */
export function targetKind(targets: AnimeTargets | undefined, format?: string) {
  if (!targets) return null;
  if (targets.movies) {
    const regular = Object.entries(targets.shows ?? {}).filter(([key]) => seasonOf(key) > 0);
    const single = lastSource({ ...targets.movies, ...Object.fromEntries(regular) }) === 1;
    if (!regular.length || single || /^movie$/i.test(format ?? '')) return 'MOVIE' as const;
  }
  return targets.shows ? ('TV' as const) : targets.tvdb ? ('TVDB' as const) : null;
}

export const mapKey = (list: Pick<MediaList, 'source'>, id: number) =>
  (list.source === 'anilist' ? 'anilist:' : 'mal:') + id;
/** TVDB shows that need a lookup at TMDB before planning. */
export function tvdbShows(list: MediaList, map: AnimeMap): string[] {
  const ids = new Set<string>();
  for (const entry of list.entries) {
    const targets = map[mapKey(list, entry.id)];
    if (targetKind(targets, entry.format) === 'TVDB')
      for (const key of Object.keys(targets!.tvdb!)) ids.add(key.split(':')[0]!);
  }
  return [...ids];
}
/** Entries the mapping does not know; their titles have to be looked up. */
export const unknownEntries = (list: MediaList, map: AnimeMap, tvdb: Map<string, string>) =>
  list.entries.filter((entry) => {
    const targets = map[mapKey(list, entry.id)];
    const kind = targetKind(targets, entry.format);
    return (
      !kind ||
      (kind === 'TVDB' && !Object.keys(targets!.tvdb!).some((key) => tvdb.has(key.split(':')[0]!)))
    );
  });

const undated = (count?: number): ImportWatch => ({
  date: null,
  key: 'undated:' + (count ?? 1),
  ...(count ? { count } : {}),
});
/** Viewings of a film: the known day (or none) and one undated viewing per rewatch. */
function filmWatches(day: FuzzyDay | undefined, repeat: number): ImportWatch[] {
  return [
    day ? { ...day, key: day.date + ':1' } : undated(),
    ...Array.from({ length: Math.min(repeat, 50) }, (_, index) => undated(index + 2)),
  ];
}

/**
 * Turns a list into one row per TMDB title. Seasons that are entries of their own at the source
 * become parts of the same show; `finishAnime` turns them into episodes after matching.
 */
export function planAnime(
  source: MediaList,
  map: AnimeMap,
  /** TVDB show → TMDB show */
  tvdb: Map<string, string>,
  /** Titles of entries without a mapping, by source ID */
  names: Map<number, AnilistMedia>,
): { rows: ImportPayload[]; warnings: string[] } {
  const { entries, dropped } = plausibleDays(source.entries);
  const rows = new Map<string, ImportPayload>();
  const favourites = new Map<ImportPayload, number>();
  const row = (type: 'MOVIE' | 'TV', key: string, entry: MediaListEntry, tmdbId?: string) => {
    let payload = rows.get(type + key);
    if (!payload) {
      payload = {
        // Replaced by the TMDB title while matching.
        title:
          names.get(entry.id)?.titles[0] ??
          entry.title ??
          (source.source === 'anilist' ? 'AniList ' : 'MyAnimeList ') + entry.id,
        year: names.get(entry.id)?.year ?? null,
        type,
        ...(tmdbId ? { tmdbId } : {}),
        sourceKey: hash(type + ':' + key),
        status: 'PLANNING',
        favorite: false,
        notes: '',
        providedFields: ['status'],
        reviews: [],
        watches: [],
        lists: [],
        anime: {
          source: source.source,
          id: entry.id,
          ...(tmdbId ? { tmdbId } : {}),
          parts: [],
        },
      };
      rows.set(type + key, payload);
    }
    if (entry.favourite) {
      payload.favorite = true;
      favourites.set(payload, Math.min(favourites.get(payload) ?? Infinity, entry.favourite));
    }
    if (entry.private) payload.private = true;
    for (const name of entry.lists ?? [])
      if (!payload.lists.includes(name)) payload.lists.push(name);
    return payload;
  };
  const film = (entry: MediaListEntry, key: string, seen: boolean, tmdbId?: string) => {
    const payload = row('MOVIE', key, entry, tmdbId);
    const status = seen ? 'COMPLETED' : movieStatus[entry.status];
    // Two entries for the same film: the one that was seen counts.
    if (payload.status === 'PLANNING' || status === 'COMPLETED') payload.status = status;
    if (entry.score && entry.status !== 'PLANNING') payload.rating ??= entry.score;
    if (entry.notes)
      payload.notes = [payload.notes, entry.notes].filter(Boolean).join('\n\n').slice(0, 10000);
    const watches = seen ? filmWatches(entry.finished ?? entry.started, entry.repeat ?? 0) : [];
    if (watches.length > payload.watches.length) payload.watches = watches;
  };
  const show = (
    entry: MediaListEntry,
    key: string,
    seasons: AnimePart['seasons'],
    tmdbId?: string,
  ) => {
    const { id, status, progress, total, score, repeat, notes, started, finished } = entry;
    const year = names.get(id)?.year;
    row('TV', key, entry, tmdbId).anime!.parts.push({
      id,
      status,
      progress,
      ...(total ? { total } : {}),
      ...(score ? { score } : {}),
      ...(repeat ? { repeat } : {}),
      ...(notes ? { notes } : {}),
      ...(started ? { started } : {}),
      ...(finished ? { finished } : {}),
      seasons,
      ...(year ? { year } : {}),
    });
  };
  for (const entry of entries) {
    const key = mapKey(source, entry.id);
    const targets = map[key];
    const kind = targetKind(targets, entry.format);
    if (kind === 'MOVIE') {
      // One entry can hold several films (a film per episode); films for the same episode are
      // alternatives, the first one is taken.
      const taken = new Set<number>();
      for (const [tmdbId, ranges] of Object.entries(targets!.movies!)) {
        const pairs = episodePairs(ranges, Math.max(1, horizon(entry)));
        if (!pairs.length || pairs.every((pair) => taken.has(pair.to))) continue;
        for (const pair of pairs) taken.add(pair.to);
        const last = Math.max(...pairs.map((pair) => pair.to));
        film(entry, tmdbId, last <= seenLimit(entry), tmdbId);
      }
      continue;
    }
    const shows = new Map<string, AnimePart['seasons']>();
    if (kind)
      for (const [target, ranges] of Object.entries(
        (kind === 'TV' ? targets!.shows : targets!.tvdb)!,
      )) {
        const id = target.split(':')[0]!;
        const tmdbId = kind === 'TV' ? id : tvdb.get(id);
        if (!tmdbId) continue;
        const seasons = shows.get(tmdbId) ?? [];
        seasons.push({ season: seasonOf(target), ranges });
        shows.set(tmdbId, seasons);
      }
    const [found] = shows;
    if (found) show(entry, found[0], found[1], found[0]);
    // Unknown to the mapping: searched by title, checked in the preview.
    else if (/^movie$/i.test(names.get(entry.id)?.format ?? entry.format ?? ''))
      film(entry, key, seenLimit(entry) >= 1);
    else show(entry, key, []);
  }
  for (const type of ['MOVIE', 'TV'] as const)
    [...favourites]
      .filter(([payload]) => payload.type === type)
      .sort((a, b) => a[1] - b[1])
      .forEach(([payload], index) => {
        payload.favoritePosition = index + 1;
        payload.providedFields!.push('favorite');
      });
  const warnings: string[] = [];
  if (dropped)
    warnings.push(
      `${dropped} Einträge haben einen Tag, an dem nur die Liste ausgefüllt wurde (viele Titel auf einmal oder eine ganze Staffel ohne Beginn). Sie zählen als gesehen, aber ohne Datum.`,
    );
  if (source.looseFavourites)
    warnings.push(
      `${source.looseFavourites} Favoriten stehen in keiner Liste und haben keinen Status. Sie werden nicht übernommen.`,
    );
  // Planned entries carry no episodes, so their status can be shown before matching.
  for (const payload of rows.values())
    if (payload.type === 'TV') payload.status = mergedStatus(payload.anime!.parts, false);
  return { rows: [...rows.values()], warnings };
}

/** The status of a show whose seasons are entries of their own. */
function mergedStatus(parts: Pick<AnimePart, 'status'>[], everythingSeen: boolean): Status {
  const has = (status: MediaListEntry['status']) => parts.some((part) => part.status === status);
  if (has('CURRENT')) return 'WATCHING';
  if (has('REPEATING')) return 'REWATCHING';
  if (has('PAUSED')) return 'ON_HOLD';
  if (has('DROPPED')) return 'DROPPED';
  if (!has('COMPLETED')) return 'PLANNING';
  return everythingSeen ? 'COMPLETED' : 'WATCHING';
}

export interface KnownSeason {
  number: number;
  year: number | null;
  /** Aired regular episodes, as far as TMDB says. */
  aired: number;
  /** Loaded episode numbers; empty until the season was needed. */
  episodes: number[];
}
/**
 * Without a mapping, or after another show was chosen: the season that started in the release year
 * of the entry, or the only regular season. Several entries need years to tell them apart.
 */
export function guessSeasons(parts: AnimePart[], seasons: KnownSeason[]): AnimePart[] {
  const regular = seasons.filter((season) => season.number > 0);
  return parts.map((part) => {
    const byYear = part.year ? regular.filter((season) => season.year === part.year) : [];
    const season =
      byYear.length === 1
        ? byYear[0]
        : regular.length === 1 && parts.length === 1
          ? regular[0]
          : undefined;
    const last = season ? Math.max(season.aired, part.progress, part.total ?? 0) : 0;
    return {
      ...part,
      seasons:
        season && last ? [{ season: season.number, ranges: { ['1-' + last]: '1-' + last } }] : [],
    };
  });
}

function rangesOf(episodes: { season: number; number: number }[]): ImportRewatch[] {
  const sorted = [...episodes].sort((a, b) => a.season - b.season || a.number - b.number);
  const result: ImportRewatch[] = [];
  for (const { season, number } of sorted) {
    const last = result.at(-1);
    if (last?.season === season && number <= last.to + 1) last.to = Math.max(last.to, number);
    else result.push({ season, from: number, to: number });
  }
  return result;
}
const mean = (values: { score: number; weight: number }[]) => {
  const weight = values.reduce((sum, value) => sum + value.weight, 0);
  return Math.min(
    100,
    Math.max(1, Math.round(values.reduce((sum, v) => sum + v.score * v.weight, 0) / weight)),
  );
};

/** Episodes, ratings, status and notes of a show from its parts and the episodes TMDB knows. */
export function finishAnime(
  payload: ImportPayload,
  parts: AnimePart[],
  seasons: KnownSeason[],
): { payload: ImportPayload; message: string | null } {
  const known = new Map(seasons.map((season) => [season.number, new Set(season.episodes)]));
  const regularSeasons = seasons.filter((season) => season.number > 0 && season.aired > 0);
  let missing = 0;
  const done = parts.map((part) => {
    const limit = seenLimit(part);
    const covered = new Set<number>();
    const wanted = new Set<number>();
    const episodes: { season: number; number: number; source: number }[] = [];
    // Alternatives for the same episodes: the later season wins, specials come last.
    const ordered = [...part.seasons].sort(
      (a, b) => Number(a.season === 0) - Number(b.season === 0) || b.season - a.season,
    );
    for (const { season, ranges } of ordered) {
      const now = new Set<number>();
      for (const pair of episodePairs(ranges, horizon(part))) {
        if (pair.to > limit) continue;
        wanted.add(pair.to);
        if (covered.has(pair.to) || !known.get(season)?.has(pair.number)) continue;
        now.add(pair.to);
        episodes.push({ season, number: pair.number, source: pair.to });
      }
      for (const source of now) covered.add(source);
    }
    missing += wanted.size - covered.size;
    episodes.sort((a, b) => a.source - b.source);
    const regular = episodes.length
      ? episodes.some((episode) => episode.season > 0)
      : part.seasons.some((season) => season.season > 0) || !part.seasons.length;
    return { part, episodes, regular, last: Math.max(0, ...wanted) };
  });
  const main = done.some((item) => item.regular) ? done.filter((item) => item.regular) : done;

  const watched = new Map<string, ImportEpisodeWatch>();
  for (const { part, episodes, last } of done) {
    const single = episodes.length === 1;
    episodes.forEach((episode, index) => {
      const day =
        episode.source === last && part.finished
          ? part.finished
          : (index === 0 && episode.source === 1) || single
            ? part.started
            : undefined;
      const key = episode.season + 'x' + episode.number;
      const earlier = watched.get(key);
      if (!earlier || (!earlier.date && day))
        watched.set(key, {
          season: episode.season,
          number: episode.number,
          ...(day ?? { date: null }),
          key: '',
        });
    });
  }
  const seenIn = (season: number) =>
    [...watched.values()].filter((episode) => episode.season === season).length;
  // A few episodes counted differently must not turn a finished show into a running one.
  const everythingSeen =
    regularSeasons.length > 0 &&
    regularSeasons.every((season) => seenIn(season.number) >= Math.ceil(season.aired * 0.85));
  const status = mergedStatus(
    main.map((item) => item.part),
    everythingSeen,
  );

  const rewatches: ImportRewatch[][] = [];
  let rewatched = 0;
  for (let round = 1; round <= 50; round++) {
    const again = done
      .filter((item) => (item.part.repeat ?? 0) >= round)
      .flatMap((item) => item.episodes);
    rewatched += again.length;
    if (!again.length || rewatched > MAX_REWATCH_EPISODES) break;
    rewatches.push(rangesOf(again));
  }

  const rated = main.flatMap(({ part, episodes, regular }) =>
    regular && part.score && part.status !== 'PLANNING'
      ? [{ score: part.score, weight: Math.max(1, episodes.length), episodes }]
      : [],
  );
  const seasonRatings =
    regularSeasons.length > 1
      ? regularSeasons.flatMap(({ number }) => {
          const values = rated.flatMap(({ score, episodes }) => {
            const weight = episodes.filter((episode) => episode.season === number).length;
            return weight ? [{ score, weight }] : [];
          });
          return values.length ? [{ season: number, rating: mean(values) }] : [];
        })
      : [];
  const specials = done.filter((item) => !item.regular && item.part.score);
  const episodeRatings = specials.flatMap(({ part, episodes }) =>
    episodes.length === 1
      ? [{ season: episodes[0]!.season, number: episodes[0]!.number, rating: part.score! }]
      : [],
  );
  const lostRatings = specials.length - episodeRatings.length;

  const label = (item: (typeof done)[number]) => {
    const numbers = [
      ...new Set(
        (item.episodes.length ? item.episodes : item.part.seasons).map((value) => value.season),
      ),
    ].sort((a, b) => a - b);
    return numbers.map((number) => 'S' + number).join(', ');
  };
  const noted = done.filter((item) => item.part.notes);
  const notes = noted
    .map((item) => {
      const prefix = done.length > 1 ? label(item) : '';
      return (prefix ? prefix + ': ' : '') + item.part.notes;
    })
    .join('\n\n')
    .slice(0, 10000);

  const starts = main.flatMap(({ part }) =>
    part.started && !part.started.precision && part.status !== 'PLANNING'
      ? [part.started.date]
      : [],
  );
  const ends = main.flatMap(({ part }) =>
    part.finished && !part.finished.precision ? [part.finished.date] : [],
  );
  const startedAt = starts.sort()[0];
  const completedAt = status === 'COMPLETED' ? ends.sort().at(-1) : undefined;

  const result: ImportPayload = {
    ...payload,
    status,
    notes,
    episodes: [...watched.values()],
    episodeRatings,
    seasonRatings,
    rewatches,
    ...(startedAt && !(completedAt && startedAt > completedAt) ? { startedAt } : {}),
    ...(completedAt ? { completedAt } : {}),
    ...(rated.length ? { rating: mean(rated) } : {}),
  };
  // A row can be matched again: values of an earlier choice must not stay.
  if (!rated.length) delete result.rating;
  if (!startedAt || (completedAt && startedAt > completedAt)) delete result.startedAt;
  if (!completedAt) delete result.completedAt;
  finalizeEpisodes(result);
  const unplaced = parts.some((part) => !part.seasons.length && part.status !== 'PLANNING');
  const messages = [
    unplaced
      ? 'Zu welcher Staffel der Eintrag gehört, ist nicht bekannt. Status, Bewertung und Notizen werden übernommen, einzelne Folgen nicht.'
      : '',
    missing
      ? `${missing} Folgen sind bei TMDB unter dieser Staffel/Nummer nicht bekannt und werden übersprungen.`
      : '',
    lostRatings
      ? 'Eine Bewertung für Specials mit mehreren Folgen hat bei Taleshelf keinen Platz und wird ausgelassen.'
      : '',
  ].filter(Boolean);
  return { payload: result, message: messages.join(' ') || null };
}
