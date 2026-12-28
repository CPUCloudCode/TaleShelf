-- Local database verification. Every fixture and role change is rolled back.
BEGIN;
CREATE TEMP TABLE recap_fixture (owner_id uuid, peer_id uuid, media_id uuid, draft_id uuid, job_id uuid);
GRANT SELECT ON recap_fixture TO taleshelf_worker, taleshelf_support;
DO $$
DECLARE owner_id uuid := gen_random_uuid(); peer_id uuid := gen_random_uuid();
  media_id uuid := gen_random_uuid(); draft_media uuid := gen_random_uuid();
  first_id uuid := gen_random_uuid(); second_id uuid := gen_random_uuid(); job_id uuid := gen_random_uuid();
  body text := repeat('Own words. ', 12);
BEGIN
  INSERT INTO "User" (id,issuer,subject,username,"displayName","updatedAt") VALUES
    (owner_id,'https://test.invalid',owner_id::text,'sr_'||substr(replace(owner_id::text,'-',''),1,18),'Recap fixture',now()),
    (peer_id,'https://test.invalid',peer_id::text,'sr_'||substr(replace(peer_id::text,'-',''),1,18),'Recap peer',now());
  INSERT INTO "Media" (id,type,title,"originalTitle",language,region) VALUES
    (media_id,'TV','Recap SQL series','Recap SQL series','de-DE','DE'),
    (draft_media,'TV','Recap SQL draft','Recap SQL draft','de-DE','DE');
  INSERT INTO "SeasonRecap" (id,"authorId","mediaId",season,episode,language,text,status,"publishedAt",version,"replacesId") VALUES
    (first_id,owner_id,media_id,1,7,'de',body||'old','SUPERSEDED',now(),1,NULL),
    (second_id,owner_id,media_id,1,7,'de',body||'new','APPROVED',now(),2,first_id);
  INSERT INTO "SeasonRecap" (id,"authorId","mediaId",season,episode,language,text) VALUES
    (gen_random_uuid(),owner_id,media_id,2,3,'de',body||'own open proposal'),
    (gen_random_uuid(),peer_id,media_id,1,7,'de',body||'foreign open proposal');
  INSERT INTO "SeasonRecapReview" ("recapId","reviewerId",revision,verdict) VALUES (second_id,peer_id,1,'APPROVE');
  -- One published recap per season and language; other languages have their own.
  BEGIN
    INSERT INTO "SeasonRecap" (id,"authorId","mediaId",season,episode,language,text,status,"publishedAt")
      VALUES (gen_random_uuid(),peer_id,media_id,1,5,'de',body,'APPROVED',now());
    RAISE EXCEPTION 'Two recaps published for one season and language';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  INSERT INTO "SeasonRecap" (id,"authorId","mediaId",season,episode,language,text,status,"publishedAt")
    VALUES (gen_random_uuid(),peer_id,media_id,1,5,'en',body,'APPROVED',now());
  BEGIN
    INSERT INTO "SeasonRecap" (id,"authorId","mediaId",season,episode,language,text)
      VALUES (gen_random_uuid(),peer_id,media_id,0,1,'de',body);
    RAISE EXCEPTION 'A recap of the specials was accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO "SeasonRecap" (id,"authorId","mediaId",season,episode,language,text)
      VALUES (gen_random_uuid(),peer_id,media_id,1,1,'de','Too short');
    RAISE EXCEPTION 'An empty recap was accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO "SeasonRecapReview" ("recapId","reviewerId",revision,verdict) VALUES (second_id,owner_id,1,'REJECT');
    RAISE EXCEPTION 'A rejection without a reason was accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;

  -- An own update counts once; proposals do not count.
  ASSERT (SELECT recaps FROM "UserAuraSignal" WHERE "userId" = owner_id) = 1, 'Wrong Aura recap count';
  ASSERT (SELECT recaps FROM "UserAuraSignal" WHERE "userId" = peer_id) = 1, 'Proposal counted for Aura';
  UPDATE "SeasonRecap" SET "authorId" = peer_id WHERE id = second_id;
  ASSERT (SELECT recaps FROM "UserAuraSignal" WHERE "userId" = owner_id) = 1, 'Superseded recap lost';
  UPDATE "SeasonRecap" SET "authorId" = owner_id WHERE id = second_id;

  INSERT INTO "EditorDraft" (id,"userId",kind,content) VALUES (gen_random_uuid(),owner_id,'RECAP',
    jsonb_build_object('kind','RECAP','mediaId',draft_media,'season',1,'episode',1,'language','de','text','draft'));
  INSERT INTO "DataTransfer" (id,"userId",kind,status,filename,fingerprint,summary,"expiresAt","updatedAt") VALUES
    (job_id,owner_id,'EXPORT','QUEUED','recap.zip',repeat('e',64),'{}',now()+interval '1 hour',now());
  INSERT INTO recap_fixture VALUES (owner_id,peer_id,media_id,draft_media,job_id);
END $$;

SET LOCAL ROLE taleshelf_worker;
DO $$
DECLARE result jsonb; fixture record;
BEGIN
  ASSERT NOT has_table_privilege(current_user, '"SeasonRecap"', 'SELECT')
    AND NOT has_table_privilege(current_user, '"SeasonRecapReview"', 'SELECT'), 'Worker can read recaps';
  SELECT * INTO STRICT fixture FROM recap_fixture;
  result := taleshelf_transfer_export(fixture.job_id);
  ASSERT jsonb_array_length(result->'SeasonRecap') = 3, 'Own recaps missing from the export';
  ASSERT result::text NOT LIKE '%foreign open proposal%', 'Foreign proposal leaked';
  ASSERT result->'Media' @> jsonb_build_array(jsonb_build_object('id', fixture.media_id),
    jsonb_build_object('id', fixture.draft_id)), 'Series of recaps or drafts missing from the export';
END $$;
RESET ROLE;

-- The staff panel reads reported recaps and takes them down, but never rewrites one.
SET LOCAL ROLE taleshelf_support;
DO $$
DECLARE series uuid := (SELECT media_id FROM recap_fixture);
BEGIN
  ASSERT (SELECT count(*) FROM "SeasonRecap" WHERE "mediaId" = series AND length(text) > 0) = 5, 'Recaps hidden from staff';
  ASSERT (SELECT title FROM "Media" WHERE id = series) = 'Recap SQL series', 'Name of the series hidden from staff';
  UPDATE "SeasonRecap" SET status = 'ARCHIVED', "updatedAt" = now()
    WHERE "mediaId" = series AND language = 'en';
  BEGIN
    UPDATE "SeasonRecap" SET text = text || '!' WHERE "mediaId" = series;
    RAISE EXCEPTION 'Staff panel can rewrite recaps';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

DO $$
DECLARE fixture record;
BEGIN
  SELECT * INTO STRICT fixture FROM recap_fixture;
  DELETE FROM "User" WHERE id = fixture.owner_id;
  ASSERT NOT EXISTS (SELECT FROM "SeasonRecap" WHERE "mediaId" = fixture.media_id AND season = 2), 'Open proposal retained';
  ASSERT (SELECT count(*) FROM "SeasonRecap" WHERE "mediaId" = fixture.media_id AND language = 'de'
    AND "publishedAt" IS NOT NULL AND "authorId" IS NULL) = 2, 'Published recap deleted with the account';
  ASSERT EXISTS (SELECT FROM "SeasonRecap" WHERE "authorId" = fixture.peer_id AND "publishedAt" IS NULL), 'Foreign proposal deleted';
END $$;
ROLLBACK;
