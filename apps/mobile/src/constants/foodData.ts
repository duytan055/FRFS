export interface ReviewItem {
  id: string;
  user: string;
  comment: string;
  likes: number;
}

export interface FoodItem {
  id: string;
  name: string;
  category: string; // 'Hải sản' | 'Món nước' | 'Ăn vặt' | 'Đồ uống' | 'Đặc sản' | 'Món khô'
  rating: number;
  reviewCount: number;
  likesText: string;
  likesNum: number;
  distanceKm: number;
  isHot?: boolean;
  image: string;
  reviews: ReviewItem[];
}

export const CATEGORIES = [
  { id: "Hải sản", label: "Hải sản", icon: "🦐" },
  { id: "Món nước", label: "Món nước", icon: "🍜" },
  { id: "Ăn vặt", label: "Ăn vặt", icon: "🍢" },
  { id: "Đồ uống", label: "Đồ uống", icon: "🥤" },
  { id: "Đặc sản", label: "Đặc sản", icon: "🥞" },
];

export const FOOD_ITEMS: FoodItem[] = [
  {
    id: "hs-1",
    name: "Hải sản ông A",
    category: "Hải sản",
    rating: 5,
    reviewCount: 3,
    likesText: "1.5k lượt thích",
    likesNum: 1500,
    distanceKm: 1.2,
    isHot: true,
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600",
    reviews: [
      {
        id: "r1",
        user: "Nguyen Van A",
        comment:
          "Tôm tươi, bánh giòn, nước chấm rất ngon. Đáng thử khi đến Quy Nhơn!",
        likes: 12,
      },
      {
        id: "r2",
        user: "Tran Thi B",
        comment: "Món ngon, phần ăn vừa phải. Quán hơi đông vào buổi tối.",
        likes: 4,
      },
    ],
  },
  {
    id: "hs-2",
    name: "Buffe hải sản",
    category: "Hải sản",
    rating: 4,
    reviewCount: 8,
    likesText: "890 lượt thích",
    likesNum: 890,
    distanceKm: 2.5,
    image: "https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=600",
    reviews: [
      {
        id: "r3",
        user: "Le Minh C",
        comment: "Nhiều loại ốc và ghẹ tươi sống, lên món nhanh.",
        likes: 7,
      },
    ],
  },
  {
    id: "hs-3",
    name: "Hải sản tươi sống",
    category: "Hải sản",
    rating: 5,
    reviewCount: 5,
    likesText: "640 lượt thích",
    likesNum: 640,
    distanceKm: 3.1,
    image: "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=600",
    reviews: [
      {
        id: "r4",
        user: "Pham Quoc D",
        comment: "Hải sản bắt tại hồ chế biến liền nên rất ngọt thịt.",
        likes: 9,
      },
    ],
  },
  {
    id: "nb-1",
    name: "Bánh xèo tôm nhảy",
    category: "Đặc sản",
    rating: 5,
    reviewCount: 3,
    likesText: "1.2k lượt thích",
    likesNum: 1200,
    distanceKm: 0.8,
    isHot: true,
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=600",
    reviews: [
      {
        id: "r5",
        user: "Nguyen Van A",
        comment:
          "Tôm tươi, bánh giòn, nước chấm rất ngon. Đáng thử khi đến Quy Nhơn!",
        likes: 12,
      },
      {
        id: "r6",
        user: "Tran Thi B",
        comment: "Món ngon, phần ăn vừa phải. Quán hơi đông vào buổi tối.",
        likes: 4,
      },
    ],
  },
  {
    id: "nb-2",
    name: "Bún chả cá",
    category: "Món nước",
    rating: 5,
    reviewCount: 6,
    likesText: "750 lượt thích",
    likesNum: 750,
    distanceKm: 1.5,
    image: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=600",
    reviews: [
      {
        id: "r7",
        user: "Vo Thi E",
        comment: "Nước dùng thanh ngọt từ cá, chả cá dai ngon.",
        likes: 6,
      },
    ],
  },
  {
    id: "nb-3",
    name: "Bún đậu mắm tôm",
    category: "Ăn vặt",
    rating: 4,
    reviewCount: 11,
    likesText: "1k lượt thích",
    likesNum: 1000,
    distanceKm: 2.0,
    image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600",
    reviews: [
      {
        id: "r8",
        user: "Doan Van F",
        comment: "Mắm tôm pha vừa miệng, đậu rán giòn rụm.",
        likes: 8,
      },
    ],
  },
  {
    id: "nb-4",
    name: "Bánh canh cua",
    category: "Món nước",
    rating: 4,
    reviewCount: 4,
    likesText: "540 lượt thích",
    likesNum: 540,
    distanceKm: 1.9,
    image: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600",
    reviews: [],
  },
  {
    id: "nb-5",
    name: "Cơm gà xối mỡ",
    category: "Đặc sản",
    rating: 5,
    reviewCount: 9,
    likesText: "900 lượt thích",
    likesNum: 900,
    distanceKm: 1.1,
    image: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600",
    reviews: [],
  },
];
