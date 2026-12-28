import { RecapModeration } from '../../../components/recaps/recaps-page';
import { pageTitle } from '../../../i18n/server';

export const generateMetadata = () => pageTitle('recap.mod.title');

export default function Page() {
  return <RecapModeration />;
}
