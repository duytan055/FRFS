export interface ReviewRatingItem {
  rating: number;
}

export interface RankedPostResult<T> {
  post: T;
  reviewCount: number; // v: số lượng đánh giá hợp lệ của bài đăng
  avgRating: number; // R: điểm trung bình sao của bài đăng (0 nếu chưa có đánh giá)
  bayesScore: number; // Điểm trung bình Bayes
}

export interface RankPostsOptions {
  minReviewsWeight?: number; // m: trọng số ngưỡng đánh giá (mặc định 5 khi test, có thể đổi 10-20)
  defaultGlobalAvg?: number; // C dự phòng khi hệ thống chưa có review nào
}

export function computeGlobalAverageRating(
  reviews: ReviewRatingItem[],
  fallback = 4.0,
): number {
  const valid = reviews.filter(
    (r) => Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5,
  );
  if (valid.length === 0) return fallback;

  const sum = valid.reduce((acc, r) => acc + r.rating, 0);
  return sum / valid.length;
}

export function calculateBayesianScore(
  reviewCount: number,
  avgRating: number,
  globalAvgRating: number,
  minReviewsWeight = 5,
): number {
  const v = Math.max(0, reviewCount);
  const m = Math.max(1, minReviewsWeight);
  const C = globalAvgRating > 0 ? globalAvgRating : 4.0;
  const R = v > 0 ? avgRating : C;

  const rawScore = (v * R + m * C) / (v + m);
  return Number(rawScore.toFixed(2));
}

export function rankPostsByBayesianAverage<
  T extends { reviews?: ReviewRatingItem[] },
>(posts: T[], options: RankPostsOptions = {}): RankedPostResult<T>[] {
  const m = options.minReviewsWeight ?? 5;
  const fallbackAvg = options.defaultGlobalAvg ?? 4.0;

  const allValidReviews = posts.flatMap((p) =>
    (p.reviews ?? []).filter(
      (r) => Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5,
    ),
  );
  const C = computeGlobalAverageRating(allValidReviews, fallbackAvg);

  const scored = posts.map((post) => {
    const postReviews = (post.reviews ?? []).filter(
      (r) => Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5,
    );
    const v = postReviews.length;
    const sum = postReviews.reduce((acc, r) => acc + r.rating, 0);
    const avgRating = v > 0 ? Number((sum / v).toFixed(2)) : 0;
    const bayesScore = calculateBayesianScore(v, avgRating, C, m);

    return {
      post,
      reviewCount: v,
      avgRating,
      bayesScore,
    };
  });

  scored.sort((a, b) => {
    if (b.bayesScore !== a.bayesScore) return b.bayesScore - a.bayesScore;
    if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
    return b.avgRating - a.avgRating;
  });

  return scored;
}
