import { readFile } from 'node:fs/promises';
import { createDatabase } from '../packages/database/dist/index.js';
const subjects = JSON.parse(
  await readFile(process.argv[2] ?? '/tmp/taleshelf-e2e-subjects.json', 'utf8'),
);
if (
  !Array.isArray(subjects) ||
  !subjects.every((id) => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id))
)
  throw new Error('Expected exact E2E fixture subject IDs.');
const issuer = process.env.E2E_ISSUER ?? 'http://localhost:4181/realms/taleshelf';
if (!['localhost', '127.0.0.1'].includes(new URL(issuer).hostname))
  throw new Error('Cleanup is restricted to local test identities.');
const db = createDatabase(process.env.DATABASE_URL);
/**
 * The tests delete their accounts through the app, and the proposals go with them. Nothing links a
 * book to its test anymore, so it takes all of these: the title says E2E, only test authors wrote
 * it and nobody uses it.
 */
async function removeTestBooks(tx) {
  const testAuthor = (name) => /^(E2E Autorin|Erika Testerin)( |$)/.test(name);
  const unused = await tx.bookWork.findMany({
    where: {
      OR: [{ title: { contains: 'E2E ' } }, { title: { contains: 'E2E-' } }],
      entries: { none: {} },
      reviews: { none: {} },
      contributions: { none: {} },
      listItems: { none: {} },
      publicListItems: { none: {} },
      shelfItems: { none: {} },
      adaptations: { none: {} },
      communityReferences: { none: {} },
    },
    select: { id: true, authors: true },
  });
  const ids = unused
    .filter((work) => work.authors.length && work.authors.every(testAuthor))
    .map((work) => work.id);
  await tx.bookEdition.deleteMany({ where: { workId: { in: ids } } });
  await tx.bookWorkRedirect.deleteMany({ where: { targetId: { in: ids } } });
  const { count } = await tx.bookWork.deleteMany({ where: { id: { in: ids } } });
  const authors = await tx.bookAuthor.findMany({
    where: { works: { none: {} }, contributions: { none: {} } },
    select: { id: true, name: true },
  });
  await tx.bookAuthor.deleteMany({
    where: { id: { in: authors.filter(({ name }) => testAuthor(name)).map(({ id }) => id) } },
  });
  return count;
}
try {
  const result = await db.$transaction(async (tx) => {
    const where = { issuer, subject: { in: subjects } };
    const fixtures = await tx.user.findMany({ where, select: { id: true } });
    const supportFixtureIds = fixtures.map((fixture) => fixture.id);
    const editorial = await tx.staffAudit.findMany({
      where: {
        actorId: { in: supportFixtureIds },
        action: { in: ['faq.create', 'faq.category.create', 'roadmap.create'] },
      },
      select: { action: true, target: true },
    });
    await tx.supportFaq.deleteMany({
      where: {
        id: { in: editorial.filter((e) => e.action === 'faq.create').map((e) => e.target) },
        category: { name: { startsWith: 'E2E' } },
        question: { startsWith: 'E2E' },
      },
    });
    await tx.supportFaqCategory.deleteMany({
      where: {
        id: {
          in: editorial.filter((e) => e.action === 'faq.category.create').map((e) => e.target),
        },
        name: { startsWith: 'E2E' },
        faqs: { none: {} },
      },
    });
    await tx.roadmapItem.deleteMany({
      where: {
        id: { in: editorial.filter((e) => e.action === 'roadmap.create').map((e) => e.target) },
        title: { startsWith: 'E2E' },
      },
    });
    // Only exact local test identities; remove their public proposals as well as private tickets.
    await tx.supportTicket.deleteMany({ where: { requesterId: { in: supportFixtureIds } } });
    await tx.improvementIdea.deleteMany({ where: { authorId: { in: supportFixtureIds } } });
    await tx.staffAudit.deleteMany({ where: { actorId: { in: supportFixtureIds } } });
    await tx.community.deleteMany({ where: { creatorId: { in: supportFixtureIds } } });
    // Remove threads belonging to fixture-owned reviews before deleting several authors
    // together. Otherwise the author SET NULL and review CASCADE actions can touch the
    // same comment in the opposite order and violate its immediate review foreign key.
    // Comments on anybody else's review remain subject to the normal tombstone rules.
    await tx.reviewComment.deleteMany({
      where: { review: { authorId: { in: fixtures.map((fixture) => fixture.id) } } },
    });
    const users = await tx.user.deleteMany({ where });
    const books = await removeTestBooks(tx);
    return { count: users.count, books };
  });
  console.log(
    `Removed ${result.count} local E2E application profiles and ${result.books} test books.`,
  );
} finally {
  await db.$disconnect();
}
