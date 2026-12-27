import {
  MEDIA_LIST_CHARS,
  MediaListError,
  readMediaLists,
  type MediaList,
  type MediaListContent,
  type MediaListSource,
} from '@taleshelf/contracts';

export type FileLists = Record<MediaListContent, MediaList | null>;

/**
 * Reads an AniList or MyAnimeList export in the browser. Only the lists found here are uploaded:
 * the AniList file also holds the e-mail address, messages and the whole activity.
 */
export async function readListFile(source: MediaListSource, file: File): Promise<FileLists> {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const packed = head[0] === 0x1f && head[1] === 0x8b;
  const stream = packed
    ? file.stream().pipeThrough(new DecompressionStream('gzip'))
    : file.stream();
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      if (text.length > MEDIA_LIST_CHARS) throw new MediaListError('size');
    }
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    // A damaged archive ends the stream with a type error.
    throw error instanceof MediaListError ? error : new MediaListError('format');
  }
  const lists = readMediaLists(source, text + decoder.decode());
  const filled = (list: MediaList | null) => (list?.entries.length ? list : null);
  const result = { anime: filled(lists.anime), manga: filled(lists.manga) };
  if (!result.anime && !result.manga) throw new MediaListError('empty');
  return result;
}
