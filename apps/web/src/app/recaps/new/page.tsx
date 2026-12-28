import { Suspense } from 'react';
import { RecapEditor } from '../../../components/recaps/recap-editor';
import { PageFallback } from '../../../components/shared/feedback/page-fallback';
import { pageTitle } from '../../../i18n/server';

export const generateMetadata = () => pageTitle('recap.write');

const uuid = (value: unknown) =>
  typeof value === 'string' && /^[0-9a-f-]{36}$/.test(value) ? value : null;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Partial<Record<'from' | 'title' | 'season', string | string[]>>>;
}) {
  const { from, title, season } = await searchParams;
  return (
    <Suspense fallback={<PageFallback />}>
      <RecapEditor
        from={uuid(from)}
        title={uuid(title)}
        season={typeof season === 'string' && /^[1-9]\d{0,2}$/.test(season) ? Number(season) : null}
      />
    </Suspense>
  );
}
