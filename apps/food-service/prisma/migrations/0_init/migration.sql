-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "food_schema";

-- CreateTable
CREATE TABLE "food_schema"."food_posts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "author_name" VARCHAR(100),
    "name" VARCHAR(150) NOT NULL,
    "category" VARCHAR(60) NOT NULL DEFAULT 'Món ăn',
    "caption" TEXT,
    "price" INTEGER,
    "rating" SMALLINT,
    "image_url" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "address" TEXT NOT NULL,
    "moderation_status" VARCHAR(20) NOT NULL DEFAULT 'APPROVED',
    "moderation_note" TEXT,
    "moderated_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "food_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_schema"."post_reviews" (
    "id" UUID NOT NULL,
    "post_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "author_name" VARCHAR(100),
    "rating" SMALLINT,
    "comment" TEXT,
    "image_url" TEXT,
    "parent_id" UUID,
    "moderation_status" VARCHAR(20) NOT NULL DEFAULT 'APPROVED',
    "moderation_note" TEXT,
    "moderated_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_schema"."notifications" (
    "id" UUID NOT NULL,
    "recipient_user_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "actor_name" VARCHAR(120),
    "post_id" UUID NOT NULL,
    "post_name" VARCHAR(200) NOT NULL,
    "review_id" UUID,
    "type" VARCHAR(40) NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_food_posts_moderation_created" ON "food_schema"."food_posts"("moderation_status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_food_posts_created_at" ON "food_schema"."food_posts"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_food_posts_lat_lng" ON "food_schema"."food_posts"("latitude", "longitude");

-- CreateIndex
CREATE INDEX "idx_food_posts_user_id_created" ON "food_schema"."food_posts"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_post_reviews_post_created" ON "food_schema"."post_reviews"("post_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_post_reviews_post_user" ON "food_schema"."post_reviews"("post_id", "user_id");

-- CreateIndex
CREATE INDEX "idx_post_reviews_moderation_created" ON "food_schema"."post_reviews"("moderation_status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_notifications_recipient_created" ON "food_schema"."notifications"("recipient_user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_notifications_recipient_read" ON "food_schema"."notifications"("recipient_user_id", "is_read");

-- AddForeignKey
ALTER TABLE "food_schema"."post_reviews" ADD CONSTRAINT "post_reviews_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "food_schema"."food_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_schema"."post_reviews" ADD CONSTRAINT "post_reviews_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "food_schema"."post_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_schema"."notifications" ADD CONSTRAINT "notifications_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "food_schema"."food_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
