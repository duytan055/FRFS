ALTER TABLE "food_schema"."food_posts"
    ADD COLUMN "image_urls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "food_schema"."food_posts"
SET "image_urls" = ARRAY["image_url"]
WHERE "image_url" IS NOT NULL AND "image_url" <> '';
