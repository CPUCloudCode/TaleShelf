import { headers } from 'next/headers';
import type { Metadata } from 'next';
import type { BookPreview, InvitePreview, MediaPreview } from '@taleshelf/contracts';
import { getLocale, pageTitle } from '../i18n/server';
import { bookMetadata, inviteMetadata, mediaMetadata } from './link-preview';

/**
 * Reads a preview inside the network, always as an anonymous visitor: whatever it returns may be
 * copied by a messenger. A page never fails or waits long because of its preview.
 */
async function preview<T>(path: string): Promise<T | null> {
  const origin = process.env.API_INTERNAL_URL;
  if (!origin) return null;
  const [locale, incoming] = await Promise.all([getLocale(), headers()]);
  // The API counts requests per visitor, not for all of them at the address of the web server.
  const visitor = incoming.get('x-forwarded-for');
  try {
    const response = await fetch(origin + '/api' + path, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
      headers: { 'accept-language': locale, ...(visitor ? { 'x-forwarded-for': visitor } : {}) },
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}
/** Route parameters may arrive encoded or not; the path gets them encoded exactly once. */
function segment(value: string) {
  try {
    return encodeURIComponent(decodeURIComponent(value));
  } catch {
    return encodeURIComponent(value);
  }
}

export async function invitePageMetadata(token: string): Promise<Metadata> {
  const [title, invite] = await Promise.all([
    pageTitle('invite.pageTitle'),
    preview<InvitePreview>('/invites/' + segment(token) + '/preview'),
  ]);
  return { ...title, ...(invite ? inviteMetadata(invite) : {}) };
}
export async function mediaPageMetadata(ref: string): Promise<Metadata> {
  const media = await preview<MediaPreview>('/refs/media/' + segment(ref) + '/preview');
  return media ? mediaMetadata(media, await getLocale()) : {};
}
export async function bookPageMetadata(ref: string): Promise<Metadata> {
  const book = await preview<BookPreview>('/refs/books/' + segment(ref) + '/preview');
  return book ? bookMetadata(book, await getLocale()) : pageTitle('books.kind');
}
