import { appleAppSiteAssociation } from '@taleshelf/contracts';

export const dynamic = 'force-dynamic';

/** The same check for iOS; 404 until APPLE_TEAM_ID is set (docs/APPS.md, app links). */
export function GET() {
  const association = appleAppSiteAssociation(process.env.APPLE_TEAM_ID);
  return association ? Response.json(association) : new Response(null, { status: 404 });
}
