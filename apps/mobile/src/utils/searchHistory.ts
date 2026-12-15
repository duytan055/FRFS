import AsyncStorage from "@react-native-async-storage/async-storage";

const SEARCH_HISTORY_KEY_PREFIX = "food_search_history_5d_v1";
const USER_ID_STORAGE_KEY = "userId";
const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
const MAX_HISTORY_ITEMS = 20;

export interface SearchHistoryItem {
  query: string;
  savedAt: number;
}

async function getHistoryStorageKey(
  explicitUserId?: string | null,
): Promise<string> {
  try {
    const rawUserId =
      explicitUserId !== undefined
        ? explicitUserId
        : await AsyncStorage.getItem(USER_ID_STORAGE_KEY);
    const cleanUserId = String(rawUserId || "").trim();
    return `${SEARCH_HISTORY_KEY_PREFIX}:${cleanUserId || "guest"}`;
  } catch {
    return `${SEARCH_HISTORY_KEY_PREFIX}:guest`;
  }
}

function pruneExpired(items: SearchHistoryItem[]): SearchHistoryItem[] {
  const cutoff = Date.now() - FIVE_DAYS_MS;
  return items.filter(
    (entry) =>
      entry &&
      typeof entry.query === "string" &&
      entry.query.trim().length > 0 &&
      typeof entry.savedAt === "number" &&
      Number.isFinite(entry.savedAt) &&
      entry.savedAt >= cutoff,
  );
}

export async function loadSearchHistory5Days(
  userId?: string | null,
): Promise<string[]> {
  try {
    const key = await getHistoryStorageKey(userId);
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid = pruneExpired(parsed);
    if (valid.length !== parsed.length) {
      await AsyncStorage.setItem(key, JSON.stringify(valid));
    }
    return valid.map((item) => item.query);
  } catch {
    return [];
  }
}

export async function addSearchHistory5Days(
  keyword: string,
  userId?: string | null,
): Promise<string[]> {
  const clean = keyword.trim();
  if (!clean) {
    return loadSearchHistory5Days(userId);
  }

  try {
    const key = await getHistoryStorageKey(userId);
    const raw = await AsyncStorage.getItem(key);
    const parsed: SearchHistoryItem[] = raw ? JSON.parse(raw) : [];
    const valid = pruneExpired(Array.isArray(parsed) ? parsed : []);

    const next: SearchHistoryItem[] = [
      { query: clean, savedAt: Date.now() },
      ...valid.filter(
        (item) => item.query.toLowerCase() !== clean.toLowerCase(),
      ),
    ].slice(0, MAX_HISTORY_ITEMS);

    await AsyncStorage.setItem(key, JSON.stringify(next));
    return next.map((item) => item.query);
  } catch {
    return [clean];
  }
}

export async function removeSearchHistory5Days(
  keyword: string,
  userId?: string | null,
): Promise<string[]> {
  const target = keyword.trim().toLowerCase();
  if (!target) {
    return loadSearchHistory5Days(userId);
  }

  try {
    const key = await getHistoryStorageKey(userId);
    const raw = await AsyncStorage.getItem(key);
    const parsed: SearchHistoryItem[] = raw ? JSON.parse(raw) : [];
    const valid = pruneExpired(Array.isArray(parsed) ? parsed : []).filter(
      (item) => item.query.trim().toLowerCase() !== target,
    );
    await AsyncStorage.setItem(key, JSON.stringify(valid));
    return valid.map((item) => item.query);
  } catch {
    return [];
  }
}

export async function clearSearchHistory5Days(
  userId?: string | null,
): Promise<void> {
  try {
    const key = await getHistoryStorageKey(userId);
    await AsyncStorage.removeItem(key);
  } catch {
    // Bỏ qua nếu lỗi lưu trữ
  }
}
