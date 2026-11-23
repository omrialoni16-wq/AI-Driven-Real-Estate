const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const GEOCODE_TIMEOUT_MS = 5000;
// Nominatim's usage policy blocks requests without a User-Agent that names the app.
const USER_AGENT = "AI-Driven-Real-Estate/1.0";

// Returns { lat, lng }, or null when the address can't be found.
export const geocodeAddress = async (street, city) => {
  const params = new URLSearchParams({
    street,
    city,
    country: "Israel",
    format: "jsonv2",
    limit: "1",
  });

  try {
    const response = await fetch(`${NOMINATIM_URL}?${params}`, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "he" },
      signal: AbortSignal.timeout(GEOCODE_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error("Geocoding request failed", { street, city, status: response.status });
      return null;
    }

    const [match] = await response.json();
    if (!match) {
      console.error("Geocoding found no match", { street, city });
      return null;
    }

    return { lat: Number(match.lat), lng: Number(match.lon) };
  } catch (error) {
    console.error("Error geocoding address", { street, city, error: error.message });
    return null;
  }
};
