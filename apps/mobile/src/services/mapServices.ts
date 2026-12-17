export interface AddressSuggestion {
  id: string;
  title: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface PhotonFeature {
  properties?: {
    osm_id?: number | string;
    name?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
  geometry?: {
    coordinates?: [number, number];
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

interface NominatimResponse {
  display_name?: string;
}

const PHOTON_API = "https://photon.komoot.io/api/";
const NOMINATIM_API = "https://nominatim.openstreetmap.org/reverse";

const DEFAULT_LOCATION = {
  latitude: 13.7829,
  longitude: 109.2196,
};

const SEARCH_LIMIT = 5;
const CACHE_DURATION = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;

const searchCache = new Map<
  string,
  {
    data: AddressSuggestion[];
    expiresAt: number;
  }
>();

const addressCache = new Map<
  string,
  {
    data: string;
    expiresAt: number;
  }
>();

const getCache = <T>(
  cache: Map<string, { data: T; expiresAt: number }>,
  key: string,
): T | null => {
  const item = cache.get(key);
  if (!item) return null;

  if (Date.now() > item.expiresAt) {
    cache.delete(key);
    return null;
  }

  return item.data;
};

const setCache = <T>(
  cache: Map<string, { data: T; expiresAt: number }>,
  key: string,
  data: T,
): void => {
  cache.set(key, {
    data,
    expiresAt: Date.now() + CACHE_DURATION,
  });
};

const isValidCoordinates = (latitude: number, longitude: number): boolean => {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
};

const fetchWithTimeout = async (
  url: string,
  init?: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
};

export const searchAddress = async (
  query: string,
  biasLocation?: { latitude: number; longitude: number },
): Promise<AddressSuggestion[]> => {
  const keyword = query.trim();
  if (keyword.length < 2) return [];

  const activeLocation =
    biasLocation &&
    isValidCoordinates(biasLocation.latitude, biasLocation.longitude)
      ? biasLocation
      : DEFAULT_LOCATION;

  const cacheKey = `${keyword.toLowerCase()}|${activeLocation.latitude.toFixed(2)},${activeLocation.longitude.toFixed(2)}`;
  const cached = getCache(searchCache, cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({
      q: keyword,
      limit: String(SEARCH_LIMIT),
      lang: "vi",
      lat: String(activeLocation.latitude),
      lon: String(activeLocation.longitude),
    });

    const response = await fetchWithTimeout(
      `${PHOTON_API}?${params.toString()}`,
    );
    if (!response.ok) {
      throw new Error(`Photon API error: ${response.status}`);
    }

    const data: PhotonResponse = await response.json();

    const results: AddressSuggestion[] = (data.features ?? [])
      .map((item, idx) => {
        const properties = item.properties ?? {};
        const coordinates = item.geometry?.coordinates;

        if (!coordinates || coordinates.length < 2) {
          return null;
        }

        const [longitude, latitude] = coordinates;
        if (!isValidCoordinates(latitude, longitude)) {
          return null;
        }

        const formattedAddress = [
          properties.name,
          properties.street,
          properties.district,
          properties.city,
          properties.state,
          properties.country,
        ]
          .filter(Boolean)
          .filter((value, index, array) => array.indexOf(value) === index)
          .join(", ");

        const fallbackCoords = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        const address = formattedAddress || fallbackCoords;
        const title = properties.name || properties.street || address;
        const uniqueSuffix = properties.osm_id
          ? String(properties.osm_id)
          : String(idx);

        return {
          id: `${latitude}_${longitude}_${uniqueSuffix}`,
          title,
          address,
          latitude,
          longitude,
        };
      })
      .filter((item): item is AddressSuggestion => item !== null);

    setCache(searchCache, cacheKey, results);
    return results;
  } catch (error) {
    console.error("[MapService] Search address:", error);
    return [];
  }
};

export const getAddressFromCoords = async (
  latitude: number,
  longitude: number,
): Promise<string> => {
  if (!isValidCoordinates(latitude, longitude)) {
    throw new Error("Invalid GPS coordinates");
  }

  const cacheKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
  const cached = getCache(addressCache, cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({
      format: "jsonv2",
      lat: String(latitude),
      lon: String(longitude),
      "accept-language": "vi",
    });

    const response = await fetchWithTimeout(
      `${NOMINATIM_API}?${params.toString()}`,
      {
        headers: {
          "Accept-Language": "vi",
          "User-Agent": "FRFS-FoodReviewApp/1.0 (contact@frfs.vn)",
        },
      },
    );

    if (!response.ok) {
      throw new Error(`Nominatim API error: ${response.status}`);
    }

    const data: NominatimResponse = await response.json();
    const address =
      data.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

    setCache(addressCache, cacheKey, address);
    return address;
  } catch (error) {
    console.error("[MapService] Reverse geocoding:", error);
    return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  }
};

export const calculateDistanceKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number => {
  if (!isValidCoordinates(lat1, lon1) || !isValidCoordinates(lat2, lon2)) {
    throw new Error("Invalid coordinates");
  }

  const EARTH_RADIUS_KM = 6371.0088;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  const safeA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(safeA), Math.sqrt(1 - safeA));

  return Number((EARTH_RADIUS_KM * c).toFixed(2));
};
