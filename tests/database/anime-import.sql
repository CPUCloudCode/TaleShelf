-- Local database verification. Every fixture and role change is rolled back.
BEGIN;
CREATE TEMP TABLE anime_fixture (owner_id uuid, movie_id uuid, show_id uuid, import_id uuid, export_id uuid);
GRANT SELECT ON anime_fixture TO taleshelf_worker;
DO $$
DECLARE owner_id uuid := gen_random_uuid(); mod_id uuid := gen_random_uuid();
  movie_id uuid := gen_random_uuid(); show_id uuid := gen_random_uuid(); season_id uuid := gen_random_uuid();
  import_id uuid := gen_random_uuid(); export_id uuid := gen_random_uuid(); community_id uuid := gen_random_uuid();
  client_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO "User" (id,issuer,subject,username,"displayName","updatedAt") VALUES
    (owner_id,'https://test.invalid',owner_id::text,'an_'||substr(replace(owner_id::text,'-',''),1,18),'Anime fixture',now()),
    (mod_id,'https://test.invalid',mod_id::text,'an_'||substr(replace(mod_id::text,'-',''),1,18),'Anime moderator',now());
  INSERT INTO "Media" (id,type,title,"originalTitle",language,region,"runtimeMinutes") VALUES
    (movie_id,'MOVIE','Anime SQL film','Anime SQL film','de-DE','DE',100),
    (show_id,'TV','Anime SQL show','Anime SQL show','de-DE','DE',24);
  INSERT INTO "Season" (id,"mediaId",number,name,"episodeCount","airDate","episodesImportedAt")
    VALUES (season_id,show_id,1,'Season 1',3,'2020-01-01',now());
  INSERT INTO "Episode" (id,"mediaId","seasonId",number,title,"airDate")
    SELECT gen_random_uuid(),show_id,season_id,n,'Episode '||n,'2020-01-01' FROM generate_series(1,3) n;
  INSERT INTO "DataTransfer" (id,"userId",kind,status,filename,fingerprint,options,"expiresAt","updatedAt") VALUES
    (import_id,owner_id,'IMPORT','IMPORTING','anime-fixture.json',import_id::text,
      '{"source":"anilist","content":"anime","visibility":"PUBLIC"}',now()+interval '1 minute',now());
  INSERT INTO "ImportRow" (id,"transferId",position,status,"mediaId",payload) VALUES
    (gen_random_uuid(),import_id,0,'READY',movie_id,jsonb_build_object('title','Film','status','COMPLETED','favorite',false,
      'notes','','private',true,'lists',jsonb_build_array('Hidden list'),'watches',jsonb_build_array(
        jsonb_build_object('date','2021-02-03','key','2021-02-03:1'),
        jsonb_build_object('date',NULL,'key','undated:2','count',2),
        jsonb_build_object('date',NULL,'key','undated:3','count',3)))),
    (gen_random_uuid(),import_id,1,'READY',show_id,jsonb_build_object('title','Show','status','COMPLETED','favorite',false,
      'notes','','startedAt','2021-01-01','completedAt','2021-01-20','episodes',(SELECT jsonb_agg(jsonb_build_object(
        'season',1,'number',n,'date',NULL,'key','S1E'||n||':undated:1')) FROM generate_series(1,3) n),
      'rewatches',jsonb_build_array(
        jsonb_build_array(jsonb_build_object('season',1,'from',1,'to',3)),
        jsonb_build_array(jsonb_build_object('season',1,'from',1,'to',2)))));
  INSERT INTO "UserSanction" (id,"userId",kind,reason,note,"createdById")
    VALUES (gen_random_uuid(),owner_id,'MUTE','Told reason','Internal reasoning',mod_id);
  INSERT INTO "DeveloperToken" (id,"userId",name,scopes,"tokenHash",hint,"expiresAt")
    VALUES (gen_random_uuid(),owner_id,'My script',ARRAY['library:read'],repeat('h',43),'tsp_abcd',now()+interval '1 day');
  INSERT INTO "Community" (id,slug,name,"creatorId",access,"passwordHash","updatedAt")
    VALUES (community_id,'an_'||substr(replace(owner_id::text,'-',''),1,12),'Anime SQL club',owner_id,'PASSWORD','secret-join-hash',now());
  INSERT INTO "CommunityBan" ("communityId","userId",reason,"createdById")
    VALUES (community_id,owner_id,'Ban reason',mod_id);
  INSERT INTO anime_fixture VALUES (owner_id,movie_id,show_id,import_id,export_id);
END $$;
-- Applying twice must not add anything the second time.
SET LOCAL ROLE taleshelf_worker;
SELECT taleshelf_transfer_apply(r.id) FROM anime_fixture f JOIN "ImportRow" r ON r."transferId"=f.import_id;
RESET ROLE;
DO $$
DECLARE f record; entry record;
BEGIN
  SELECT * INTO STRICT f FROM anime_fixture;
  ASSERT (SELECT count(*) FROM "WatchEvent" WHERE "userId"=f.owner_id AND "mediaId"=f.movie_id)=3, 'Film rewatches missing';
  ASSERT (SELECT count(*) FROM "WatchEvent" WHERE "userId"=f.owner_id AND "mediaId"=f.movie_id AND NOT backfill)=1, 'Undated rewatch got a day';
  ASSERT (SELECT visibility FROM "UserMediaEntry" WHERE "userId"=f.owner_id AND "mediaId"=f.movie_id)='PRIVATE', 'Hidden entry became visible';
  ASSERT (SELECT visibility FROM "CustomList" WHERE "userId"=f.owner_id AND name='Hidden list')='PRIVATE', 'List of a hidden entry became visible';
  SELECT * INTO STRICT entry FROM "UserMediaEntry" WHERE "userId"=f.owner_id AND "mediaId"=f.show_id;
  ASSERT entry.visibility='PUBLIC' AND entry."rewatchCount"=2, 'Rewatches or visibility of the show wrong';
  ASSERT entry."startedAt"='2021-01-01' AND entry."completedAt"='2021-01-20', 'First or last day wrong';
  ASSERT (SELECT count(*) FROM "WatchEvent" WHERE "userId"=f.owner_id AND "mediaId"=f.show_id)=8, 'Show viewings wrong';
  UPDATE "ImportRow" SET status='READY' WHERE "transferId"=f.import_id;
END $$;
CREATE TEMP TABLE anime_first AS SELECT r.id, r.changes FROM anime_fixture f JOIN "ImportRow" r ON r."transferId"=f.import_id;
SET LOCAL ROLE taleshelf_worker;
SELECT taleshelf_transfer_apply(r.id) FROM anime_fixture f JOIN "ImportRow" r ON r."transferId"=f.import_id;
RESET ROLE;
DO $$
DECLARE f record;
BEGIN
  SELECT * INTO STRICT f FROM anime_fixture;
  ASSERT (SELECT count(*) FROM "WatchEvent" WHERE "userId"=f.owner_id)=11, 'Second import added viewings';
  UPDATE "ImportRow" r SET changes=first.changes FROM anime_first first WHERE first.id=r.id;
  UPDATE "DataTransfer" SET status='UNDOING' WHERE id=f.import_id;
END $$;
SET LOCAL ROLE taleshelf_worker;
SELECT taleshelf_transfer_undo(r.id) FROM anime_fixture f JOIN "ImportRow" r ON r."transferId"=f.import_id ORDER BY r.position DESC;
RESET ROLE;
DO $$
DECLARE f record;
BEGIN
  SELECT * INTO STRICT f FROM anime_fixture;
  ASSERT NOT EXISTS (SELECT FROM "WatchEvent" WHERE "userId"=f.owner_id), 'Undo left viewings';
  ASSERT NOT EXISTS (SELECT FROM "UserMediaEntry" WHERE "userId"=f.owner_id), 'Undo left entries';
  ASSERT NOT EXISTS (SELECT FROM "CustomList" WHERE "userId"=f.owner_id), 'Undo left a list';
  UPDATE "DataTransfer" SET status='UNDONE' WHERE id=f.import_id;
  INSERT INTO "DataTransfer" (id,"userId",kind,filename,fingerprint,"expiresAt","updatedAt")
    VALUES (f.export_id,f.owner_id,'EXPORT','anime-fixture.zip',f.export_id::text,now()+interval '1 minute',now());
END $$;
-- The archive names what concerns the person, without hashes or other people.
SET LOCAL ROLE taleshelf_worker;
DO $$
DECLARE result jsonb; f record;
BEGIN
  SELECT * INTO STRICT f FROM anime_fixture;
  result := taleshelf_transfer_export(f.export_id);
  IF NOT result->'UserSanction' @> '[{"reason":"Told reason","kind":"MUTE"}]' THEN RAISE EXCEPTION 'Sanction missing'; END IF;
  IF NOT result->'DeveloperToken' @> '[{"name":"My script"}]' THEN RAISE EXCEPTION 'Developer token missing'; END IF;
  IF NOT result->'CommunityBan' @> '[{"community":"Anime SQL club","reason":"Ban reason"}]' THEN RAISE EXCEPTION 'Community ban missing'; END IF;
  IF jsonb_typeof(result->'VerificationRequest')<>'array' OR jsonb_typeof(result->'DeveloperGrant')<>'array'
    OR jsonb_typeof(result->'CommunityModLog')<>'array' THEN RAISE EXCEPTION 'Section missing'; END IF;
  IF result::text LIKE '%Internal reasoning%' OR result::text LIKE '%secret-join-hash%'
    OR result::text LIKE '%'||repeat('h',43)||'%' OR result::text LIKE '%createdById%' THEN
    RAISE EXCEPTION 'Secret or internal value exported';
  END IF;
END $$;
ROLLBACK;
