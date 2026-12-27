import type { Locale } from './index.js';
import type { PartyKind } from './parties.js';

/**
 * What messengers and social networks may show next to a link. Previews are copied to servers
 * outside Taleshelf and stay there, so these types carry only what is fine to be public forever.
 */
export interface InvitePreview {
  host: string;
  /** The host's language and time zone: preview services rarely say who will read it. */
  locale: Locale;
  timezone: string;
  kind: PartyKind;
  title: string;
  /** The season they watch (0: specials); null: the whole title. */
  season: number | null;
  startsAt: string | null;
  /** The date is still being voted on. */
  poll: boolean;
  state: 'OPEN' | 'CANCELLED' | 'PAST';
  posterPath: string | null;
  backdropPath: string | null;
}
export interface MediaPreview {
  title: string;
  year: string | null;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
}
export interface BookPreview {
  title: string;
  authors: string[];
  description: string;
  coverUrl: string | null;
}
