-- Local database verification. Every fixture and role change is rolled back.
BEGIN;
CREATE TEMP TABLE draft_fixture (owner_id uuid, media_id uuid, work_id uuid, job_id uuid);
GRANT SELECT ON draft_fixture TO taleshelf_worker;
DO $$
DECLARE owner_id uuid := gen_random_uuid(); peer_id uuid := gen_random_uuid();
  goal_id uuid := gen_random_uuid(); step_id uuid := gen_random_uuid(); listed_id uuid := gen_random_uuid();
  work_id uuid := gen_random_uuid(); job_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO "User" (id,issuer,subject,username,"displayName","updatedAt") VALUES
    (owner_id,'https://test.invalid',owner_id::text,'dr_'||substr(replace(owner_id::text,'-',''),1,18),'Draft fixture',now()),
    (peer_id,'https://test.invalid',peer_id::text,'dr_'||substr(replace(peer_id::text,'-',''),1,18),'Draft peer',now());
  INSERT INTO "Media" (id,type,title,"originalTitle",language,region) VALUES
    (goal_id,'MOVIE','Draft SQL goal','Draft SQL goal','de-DE','DE'),
    (step_id,'MOVIE','Draft SQL step','Draft SQL step','de-DE','DE'),
    (listed_id,'MOVIE','Draft SQL listed','Draft SQL listed','de-DE','DE');
  INSERT INTO "BookWork" (id,title,authors,subjects) VALUES (work_id,'Draft SQL book','{}','{}');
  INSERT INTO "EditorDraft" (id,"userId",kind,content) VALUES
    (gen_random_uuid(),owner_id,'LIST',jsonb_build_object('kind','LIST','texts','{}'::jsonb,'items',
      jsonb_build_array(jsonb_build_object('kind','media','id',listed_id),jsonb_build_object('kind','book','id',work_id)))),
    (gen_random_uuid(),owner_id,'ROUTE',jsonb_build_object('kind','ROUTE','goal',jsonb_build_object('mediaId',goal_id),
      'steps',jsonb_build_array(jsonb_build_object('kind','movie','mediaId',step_id)))),
    -- Nothing chosen yet.
    (gen_random_uuid(),owner_id,'ROUTE','{"kind":"ROUTE","goal":null,"steps":[]}'),
    (gen_random_uuid(),peer_id,'LIST','{"kind":"LIST","items":[],"reason":"foreign draft"}');
  BEGIN
    INSERT INTO "EditorDraft" (id,"userId",kind,content) VALUES (gen_random_uuid(),owner_id,'REVIEW','{}');
    RAISE EXCEPTION 'Unknown kind of draft accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO "DataTransfer" (id,"userId",kind,status,filename,fingerprint,summary,"expiresAt","updatedAt") VALUES
    (job_id,owner_id,'EXPORT','QUEUED','draft.zip',repeat('d',64),'{}',now()+interval '1 hour',now());
  INSERT INTO draft_fixture VALUES (owner_id,goal_id,work_id,job_id);
END $$;

SET LOCAL ROLE taleshelf_worker;
DO $$
DECLARE result jsonb; job uuid := (SELECT job_id FROM draft_fixture);
BEGIN
  result := taleshelf_transfer_export(job);
  ASSERT jsonb_array_length(result->'EditorDraft') = 3, 'Own drafts missing from the export';
  ASSERT result::text NOT LIKE '%foreign draft%', 'Foreign draft in the export';
  ASSERT (SELECT count(*) = 3 FROM jsonb_array_elements(result->'Media') m WHERE m->>'title' LIKE 'Draft SQL%'),
    'Titles of drafts missing from the export';
  ASSERT result->'PublicListBook' @> '[{"title":"Draft SQL book"}]', 'Books of drafts missing from the export';
END $$;
RESET ROLE;

DO $$
DECLARE owner uuid := (SELECT owner_id FROM draft_fixture);
BEGIN
  DELETE FROM "User" WHERE id = owner;
  ASSERT NOT EXISTS (SELECT FROM "EditorDraft" WHERE "userId" = owner), 'Drafts survive their account';
END $$;
ROLLBACK;
