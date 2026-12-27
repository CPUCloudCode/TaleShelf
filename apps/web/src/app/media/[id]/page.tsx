import { Suspense } from 'react';
import { MediaRoute } from '../../../components/catalog/ref-route';
import { PageFallback } from '../../../components/shared/feedback/page-fallback';
import { mediaPageMetadata } from '../../../lib/link-preview-server';

type Props = { params: Promise<{ id: string }> };
export const generateMetadata = async ({ params }: Props) => mediaPageMetadata((await params).id);
/** Older addresses (`/media/<id>`); the page moves the address to `/movies/…` or `/shows/…`. */
export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <Suspense fallback={<PageFallback />}>
      <MediaRoute segment={id} />
    </Suspense>
  );
}
