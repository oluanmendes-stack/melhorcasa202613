import { RequestHandler } from "express";

interface GeocodeRequest {
  address: string;
}

type GeocodeResponse = { lat: number; lng: number } | null;

export const handleGeocode: RequestHandler = async (req, res) => {
  try {
    const { address } = req.body as GeocodeRequest;

    if (!address || address.trim().length === 0) {
      return res.status(400).json({ error: "Address is required" });
    }

    const tryGeocode = async (q: string, retries = 3): Promise<{ lat: number; lng: number } | null> => {
      for (let attempt = 0; attempt < retries; attempt++) {
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1&countrycodes=br`,
            {
              headers: {
                'User-Agent': 'MelhorCasa-RankingApp/1.0'
              }
            }
          );

          if (!response.ok) {
            console.warn(`Nominatim error ${response.status}, retry ${attempt + 1}/${retries}`);
            if (attempt < retries - 1) {
              await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
            }
            continue;
          }

          const data = await response.json();
          if (data && data.length > 0 && data[0].lat && data[0].lon) {
            const lat = parseFloat(data[0].lat);
            const lng = parseFloat(data[0].lon);

            // Validate coordinates are reasonable for Brazil
            if (lat >= -33.8 && lat <= 5.3 && lng >= -73.9 && lng <= -34.8) {
              console.log(`✓ Geocoded "${q}":`, { lat, lng });
              return { lat, lng };
            }
          }
        } catch (error) {
          console.warn(`Geocoding attempt ${attempt + 1} failed for "${q}":`, error);
          if (attempt < retries - 1) {
            await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
          }
        }
      }
      return null;
    };

    // Try different query formats, starting with most specific
    const queries = [
      // Format 1: Full address with state and city
      address.toLowerCase().includes("belo horizonte")
        ? `${address}, Brazil`
        : `${address}, Belo Horizonte, MG, Brazil`,

      // Format 2: Without postcode if present
      address.replace(/\d{5}-?\d{3}/g, '').trim() + ', Belo Horizonte, MG, Brazil',

      // Format 3: Just the street/location
      address.includes(",")
        ? address.split(",")[0].trim() + ", Belo Horizonte, MG, Brazil"
        : `${address}, Belo Horizonte, MG, Brazil`,

      // Format 4: Street only with Brazil
      address.replace(/\d{5}-?\d{3}/g, '').trim() + ', Brazil',
    ];

    for (const query of queries) {
      if (query.trim().length > 3) {
        const coords = await tryGeocode(query, 2);
        if (coords) {
          return res.json(coords);
        }
        // Respect Nominatim rate limit (1 request per second max)
        await new Promise(r => setTimeout(r, 1200));
      }
    }

    console.warn(`✗ Could not geocode address: "${address}"`);
    return res.json(null);
  } catch (error) {
    console.error('Geocode error:', error);
    res.json(null);
  }
};
