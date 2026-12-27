import { InvitePage } from '../../../components/parties/invite';
import { invitePageMetadata } from '../../../lib/link-preview-server';

type Props = { params: Promise<{ token: string }> };
export async function generateMetadata({ params }: Props) {
  // The link is a key: keep it out of search engines and referrers.
  return {
    ...(await invitePageMetadata((await params).token)),
    robots: { index: false, follow: false },
  };
}
export default async function Page({ params }: Props) {
  return <InvitePage token={(await params).token} />;
}
