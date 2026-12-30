import { androidAssetLinks } from '@taleshelf/contracts';

export const dynamic = 'force-static';

/** Android checks here that the app may open links to this site (docs/APPS.md, app links). */
export const GET = () => Response.json(androidAssetLinks());
