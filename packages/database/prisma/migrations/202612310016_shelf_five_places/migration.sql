-- A board of the shelf holds five titles instead of four.
ALTER TABLE "ShelfItem" DROP CONSTRAINT "ShelfItem_place_check",
  ADD CONSTRAINT "ShelfItem_place_check" CHECK ("place" BETWEEN 0 AND 4);
