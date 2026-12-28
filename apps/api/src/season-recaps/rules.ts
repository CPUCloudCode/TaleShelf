import type { SeasonRecapItem } from '@taleshelf/contracts';

/**
 * The recap for a reader: their language, then English, then the newest. One they may already
 * read comes before one that is still withheld, whatever its language.
 */
export function bestRecap(published: SeasonRecapItem[], language: string): SeasonRecapItem | null {
  const rank = (recap: SeasonRecapItem) =>
    recap.language === language ? 0 : recap.language === 'en' ? 1 : 2;
  const sorted = [...published].sort((a, b) => rank(a) - rank(b));
  return sorted.find((recap) => !recap.gate) ?? sorted[0] ?? null;
}
