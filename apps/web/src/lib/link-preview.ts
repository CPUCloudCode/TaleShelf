import type { Metadata } from 'next';
import {
  isBookCoverUrl,
  SHARE_IMAGE,
  tmdbLanguages,
  type BookPreview,
  type InvitePreview,
  type Locale,
  type MediaPreview,
} from '@taleshelf/contracts';
import { createTranslator, intlLocales } from '../i18n/core';
import { createFormat, tmdbImage } from './format';

type Picture = { url: string; width?: number; height?: number; alt: string; type?: string };

/**
 * Link preview of a page. Next.js replaces the whole `openGraph` object of the layout, so every
 * page with a preview of its own goes through here. Wide pictures get the large card, posters and
 * covers the small one, where they are not cropped.
 */
export function sharePreview(
  locale: Locale,
  own: { title?: string; description?: string; wide?: Picture | null; tall?: Picture | null } = {},
): Pick<Metadata, 'openGraph' | 'twitter'> {
  const { path, ...image } = SHARE_IMAGE;
  const picture = own.wide ?? own.tall ?? { url: path, ...image };
  const text = {
    ...(own.title ? { title: own.title } : {}),
    ...(own.description ? { description: own.description } : {}),
  };
  return {
    openGraph: {
      type: 'website',
      siteName: 'Taleshelf',
      locale: tmdbLanguages[locale].replace('-', '_'),
      images: [picture],
      ...text,
    },
    twitter: { card: !own.wide && own.tall ? 'summary' : 'summary_large_image', ...text },
  };
}

/** One paragraph, cut at a word: messengers show two or three lines. */
export function previewText(text: string, max = 200) {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  return line.slice(0, max).replace(/[\s,;:.–-]*\s\S*$/, '') + ' …';
}

/** Sizes stay far below the limit above which WhatsApp drops a picture. */
function titlePictures(media: {
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
}) {
  const wide = tmdbImage(media.backdropPath, 'w780');
  const tall = tmdbImage(media.posterPath, 'w500');
  return {
    wide: wide ? { url: wide, width: 780, height: 439, alt: media.title } : null,
    tall: tall ? { url: tall, width: 500, height: 750, alt: media.title } : null,
  };
}

/** "Mira invites you: Dark · Season 2", in the language and time zone of the host. */
export function inviteMetadata(invite: InvitePreview): Metadata {
  const { t } = createTranslator(invite.locale);
  const season =
    invite.season === null
      ? null
      : invite.season === 0
        ? t('season.specials')
        : t('season.label', { number: invite.season });
  const when = createFormat(intlLocales[invite.locale], t, invite.timezone).dateTime(
    invite.startsAt,
  );
  const about = [t(`invite.kind.${invite.kind}`), when ?? (invite.poll ? null : t('invite.noDate'))]
    .filter(Boolean)
    .join(' · ');
  const description =
    invite.state === 'CANCELLED'
      ? t('invite.cancelled')
      : invite.state === 'PAST'
        ? t('invite.past')
        : about + ' – ' + t(invite.poll ? 'invite.previewPoll' : 'invite.previewAnswer');
  return sharePreview(invite.locale, {
    title: t('invite.previewTitle', {
      name: invite.host,
      title: [invite.title, season].filter(Boolean).join(' · '),
    }),
    description,
    ...titlePictures(invite),
  });
}

export function mediaMetadata(media: MediaPreview, locale: Locale): Metadata {
  const title = media.title + (media.year ? ' (' + media.year + ')' : '');
  const description = previewText(media.overview);
  return {
    title,
    ...(description ? { description } : {}),
    ...sharePreview(locale, { title, description, ...titlePictures(media) }),
  };
}

export function bookMetadata(book: BookPreview, locale: Locale): Metadata {
  const title = [book.title, book.authors.slice(0, 2).join(', ')].filter(Boolean).join(' – ');
  // Descriptions hide spoilers inline as ||text||; a preview cannot hide anything.
  const description = previewText(book.description.replace(/\|\|[\s\S]+?\|\|/g, '…'));
  const cover = book.coverUrl && isBookCoverUrl(book.coverUrl) ? book.coverUrl : null;
  return {
    title,
    ...(description ? { description } : {}),
    ...sharePreview(locale, {
      title,
      description,
      tall: cover ? { url: cover, alt: book.title } : null,
    }),
  };
}
