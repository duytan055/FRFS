export interface AddressSuggestion {
  id: string;
  title: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface PhotonFeature {
  properties?: {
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

export const searchAddress = async (
  query: string,
): Promise<AddressSuggestion[]> => {
  const keyword = query.trim();

  if (keyword.length < 2) return [];

  const cacheKey = keyword.toLowerCase();

  const cached = getCache(searchCache, cacheKey);

  if (cached) return cached;

  try {
    const params = new URLSearchParams({
      q: keyword,
      limit: String(SEARCH_LIMIT),
      lang: "vi",
      lat: String(DEFAULT_LOCATION.latitude),
      lon: String(DEFAULT_LOCATION.longitude),
    });

    const response = await fetch(`${PHOTON_API}?${params.toString()}`);

    if (!response.ok) {
      throw new Error(`Photon API error: ${response.status}`);
    }

    const data: PhotonResponse = await response.json();

    const results: AddressSuggestion[] = (data.features ?? [])
      .map((item) => {
        const properties = item.properties ?? {};
        const coordinates = item.geometry?.coordinates;

        if (!coordinates || coordinates.length < 2) {
          return null;
        }

        const [longitude, latitude] = coordinates;

        if (!isValidCoordinates(latitude, longitude)) {
          return null;
        }

        const address = [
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

        return {
          id: `${latitude}_${longitude}`,
          title: properties.name || properties.street || address,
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

    const response = await fetch(`${NOMINATIM_API}?${params.toString()}`, {
      headers: {
        "Accept-Language": "vi",
        "User-Agent": "FRFS-FoodReviewApp/1.0 (contact@frfs.vn)",
      },
    });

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

  // Giới hạn sai số số thực trước khi tính căn bậc hai.
  const safeA = Math.min(1, Math.max(0, a));

  const c = 2 * Math.atan2(Math.sqrt(safeA), Math.sqrt(1 - safeA));

  return Number((EARTH_RADIUS_KM * c).toFixed(2));
};
