'use client';
import { useEffect, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { Button } from '@taleshelf/ui';
import { useI18n } from '../../../i18n';
import { useToast } from '../feedback/toast';

/** Shortens a text to a width in the current font of the canvas. */
export function ellipsis(ctx: CanvasRenderingContext2D, text: string, width: number) {
  if (ctx.measureText(text).width <= width) return text;
  let value = text;
  while (value.length > 1 && ctx.measureText(value + '…').width > width) value = value.slice(0, -1);
  return value.trimEnd() + '…';
}

/**
 * A picture drawn in the browser, with a preview and buttons to save and share it. Nothing is
 * uploaded. `draw` has to be stable (useCallback): a new one draws the picture again.
 */
export function ShareImage({
  draw,
  file: name,
  alt,
  title,
}: {
  draw: (canvas: HTMLCanvasElement, font: string) => void | Promise<void>;
  /** File name with its ending, .png. */
  file: string;
  alt: string;
  /** Subject for the share sheet of the system. */
  title: string;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    let cancelled = false;
    void document.fonts.ready.then(async () => {
      if (cancelled) return;
      await draw(element, font);
      if (cancelled) return;
      element.toBlob((result) => {
        if (cancelled || !result) return;
        setBlob(result);
        setPreview((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(result);
        });
      }, 'image/png');
    });
    return () => {
      cancelled = true;
    };
  }, [draw]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const file = blob ? new File([blob], name, { type: 'image/png' }) : null;
  const canShareFile =
    !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });
  return (
    <>
      <canvas ref={canvas} hidden />
      <div className="share-preview">
        {preview ? (
          <img src={preview} alt={alt} />
        ) : (
          <div className="skeleton share-preview-skeleton" />
        )}
      </div>
      <div className="button-row">
        {preview && (
          <Button asChild variant="secondary">
            <a href={preview} download={name}>
              <Download size={15} /> {t('share.download')}
            </a>
          </Button>
        )}
        {canShareFile && (
          <Button
            onClick={() =>
              void navigator.share({ files: [file], title }).catch((failure: unknown) => {
                if ((failure as Error)?.name !== 'AbortError') toast(t('share.failed'), 'error');
              })
            }
          >
            <Share2 size={15} /> {t('share.shareImage')}
          </Button>
        )}
      </div>
    </>
  );
}
