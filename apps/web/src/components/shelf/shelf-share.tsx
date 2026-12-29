'use client';
import { useCallback } from 'react';
import { Dialog } from '@taleshelf/ui';
import {
  SHELF_PLACES,
  type PublicProfile,
  type PublishedListTitle,
  type ShelfBoard,
  type ShelfStyle,
} from '@taleshelf/contracts';
import { useI18n } from '../../i18n';
import { tmdbImage } from '../../lib/format';
import { bookCoverAt } from '../../lib/links';
import { titleName } from '../lists/list-parts';
import { ShareImage, ellipsis } from '../shared/media/share-image';

const W = 1080;
const PAD = 84;
const TOP = 216;
const BOTTOM = 116;
/** Name of a board above its titles, and the board below them. */
const FRAME = 116;
const GAP = 20;
const COVER = Math.floor((W - PAD * 2 - GAP * (SHELF_PLACES - 1)) / SHELF_PLACES);

/** Wall, top and front edge of the board per design; flat versions of `shelf-styles.css`. */
const materials: Record<ShelfStyle, { wall: [string, string]; top: string; front: string }> = {
  glow: { wall: ['#1b1d24', '#0f1014'], top: '#343844', front: '#4a4f5e' },
  wood: { wall: ['#2a2420', '#171310'], top: '#7a5233', front: '#a06f45' },
  glass: { wall: ['#1a2329', '#0d1215'], top: '#6f8f9c', front: '#b9d3dc' },
  retro: { wall: ['#33241f', '#1a1210'], top: '#b8622f', front: '#dd8a4c' },
  cinema: { wall: ['#2b1013', '#120709'], top: '#5b1a20', front: '#c39a4a' },
};

/** Covers allow other origins to read them, or the picture could not be saved. */
function loadCover(title: PublishedListTitle) {
  const url =
    title.kind === 'media'
      ? tmdbImage(title.media.posterPath, 'w342')
      : bookCoverAt(title.book.coverUrl, 'L');
  if (!url) return Promise.resolve(null);
  return new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    const done = (value: HTMLImageElement | null) => {
      window.clearTimeout(timer);
      resolve(value);
    };
    // A slow server must not hold the picture back: its title stands in for the cover.
    const timer = window.setTimeout(() => done(null), 8000);
    image.crossOrigin = 'anonymous';
    // Open Library answers a missing cover with an image of one pixel.
    image.onload = () => done(image.naturalWidth > 1 ? image : null);
    image.onerror = () => done(null);
    // TMDB only allows it when asked with an origin. The page has already cached the plain answer
    // for the same address, so the picture needs an address of its own.
    image.src = url + (url.includes('?') ? '&' : '?') + 'share';
  });
}

/** Up to five lines of a title, for places without a cover. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 5).map((value) => ellipsis(ctx, value, width));
}

async function drawShelf(
  canvas: HTMLCanvasElement,
  font: string,
  data: { heading: string; footer: string; style: ShelfStyle },
  boards: { name: string; titles: PublishedListTitle[] }[],
) {
  const covers = await Promise.all(boards.map(({ titles }) => Promise.all(titles.map(loadCover))));
  // As tall as the boards need with covers that fill the width; three get slightly smaller ones.
  const H = Math.min(1350, TOP + BOTTOM + boards.length * (COVER * 1.5 + FRAME));
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { wall, top, front } = materials[data.style];
  const paint = ctx.createLinearGradient(0, 0, 0, H);
  paint.addColorStop(0, wall[0]);
  paint.addColorStop(1, wall[1]);
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = `750 60px ${font}`;
  ctx.fillText(ellipsis(ctx, data.heading, W - PAD * 2), PAD, 140);

  const row = (H - TOP - BOTTOM) / boards.length;
  const width = Math.min(COVER, (row - FRAME) / 1.5);
  const height = width * 1.5;
  boards.forEach(({ name, titles }, index) => {
    const base = TOP + row * index + (row - FRAME - height) / 2 + 50 + height;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = `600 28px ${font}`;
    ctx.fillText(name, PAD, base - height - 20);
    // The board: its top seen from slightly above, then the front edge.
    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.moveTo(PAD - 14, base - 12);
    ctx.lineTo(W - PAD + 14, base - 12);
    ctx.lineTo(W - PAD + 34, base + 12);
    ctx.lineTo(PAD - 34, base + 12);
    ctx.fill();
    ctx.fillStyle = front;
    ctx.fillRect(PAD - 34, base + 12, W - PAD * 2 + 68, 12);
    // The titles share the width, however many there are.
    const step = (W - PAD * 2 - width) / (SHELF_PLACES - 1);
    const start = PAD + (step * (SHELF_PLACES - titles.length)) / 2;
    titles.forEach((title, place) => {
      const x = start + place * step;
      const y = base - height;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = '#2b2e37';
      ctx.fillRect(x, y, width, height);
      ctx.restore();
      const cover = covers[index]![place];
      if (cover) {
        // Like object-fit: cover; book covers come in any proportion.
        const scale = Math.max(width / cover.naturalWidth, height / cover.naturalHeight);
        const [cutWidth, cutHeight] = [width / scale, height / scale];
        ctx.drawImage(
          cover,
          (cover.naturalWidth - cutWidth) / 2,
          (cover.naturalHeight - cutHeight) / 2,
          cutWidth,
          cutHeight,
          x,
          y,
          width,
          height,
        );
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = `650 24px ${font}`;
        wrap(ctx, titleName(title), width - 32).forEach((line, number) =>
          ctx.fillText(line, x + 16, y + 44 + number * 30),
        );
      }
    });
  });

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 28px ${font}`;
  ctx.fillText(ellipsis(ctx, data.footer, W - PAD * 2 - 200), PAD, H - 52);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = `600 28px ${font}`;
  ctx.fillText('Taleshelf', W - PAD, H - 52);
  ctx.textAlign = 'left';
}

/** The own shelf as a picture, without the texts on the backs. */
export function ShelfShare({
  profile,
  boards,
  onClose,
}: {
  profile: PublicProfile;
  boards: ShelfBoard[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { displayName, username, shelfStyle } = profile;
  const draw = useCallback(
    (canvas: HTMLCanvasElement, font: string) =>
      drawShelf(
        canvas,
        font,
        {
          heading: t('shelf.imageHeading', { name: displayName }),
          footer: '@' + username,
          style: shelfStyle,
        },
        boards
          .filter(({ items }) => items.length)
          .map(({ kind, items }) => ({
            name: t(`shelf.board.${kind}`),
            titles: items.map(({ title }) => title),
          })),
      ),
    [boards, displayName, username, shelfStyle, t],
  );
  const heading = t('shelf.imageHeading', { name: displayName });
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('shelf.imageTitle')}
      description={t('shelf.imageText')}
      closeLabel={t('common.close')}
    >
      <div className="share-block">
        <ShareImage
          draw={draw}
          file={'taleshelf-shelf-' + username + '.png'}
          alt={heading}
          title={heading}
        />
      </div>
    </Dialog>
  );
}
