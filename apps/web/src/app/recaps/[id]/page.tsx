import { RecapPage } from '../../../components/recaps/recap-page';
import { pageTitle } from '../../../i18n/server';

export const generateMetadata = () => pageTitle('recap.title');

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecapPage id={id} />;
}
