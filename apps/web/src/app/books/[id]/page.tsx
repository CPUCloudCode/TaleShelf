import { Suspense } from 'react';
import { BookRoute } from '../../../components/catalog/ref-route';
import { PageFallback } from '../../../components/shared/feedback/page-fallback';
import { bookPageMetadata } from '../../../lib/link-preview-server';

type Props = { params: Promise<{ id: string }> };
export const generateMetadata = async ({ params }: Props) => bookPageMetadata((await params).id);

export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <Suspense fallback={<PageFallback />}>
      <BookRoute segment={id} />
    </Suspense>
  );
}
