CREATE TABLE "food_schema"."post_review_likes" (
    "review_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_review_likes_pkey" PRIMARY KEY ("review_id", "user_id"),
    CONSTRAINT "post_review_likes_review_id_fkey"
        FOREIGN KEY ("review_id")
        REFERENCES "food_schema"."post_reviews"("id")
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE INDEX "idx_post_review_likes_user_id"
    ON "food_schema"."post_review_likes"("user_id");
