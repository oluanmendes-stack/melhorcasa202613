import { RequestHandler } from "express";

interface DistanceRequest {
  origin: { lat: number; lng: number };
  destinations: Record<string, { lat: number; lng: number }>;
}

interface DistanceResponse {
  [destId: string]: number | null;
}

export const handleDistance: RequestHandler = async (req, res) => {
  try {
    const { origin, destinations } = req.body as DistanceRequest;

    if (!origin || !destinations || Object.keys(destinations).length === 0) {
      console.error('Invalid request: missing origin or destinations');
      return res.status(400).json({ error: "Invalid request: origin and destinations required" });
    }

    console.log('Distance request - Origin:', origin);
    console.log('Distance request - Destinations:', destinations);

    const destIds = Object.keys(destinations);
    const destList = destIds.map(id => destinations[id]);

    // Build OSRM coordinates string: lon,lat (note: OSRM uses lon,lat not lat,lon)
    const coordsStr = [origin, ...destList].map(c => `${c.lng},${c.lat}`).join(';');
    const destIndices = destList.map((_, i) => i + 1).join(';');

    // OSRM Table API: sources=0 (first point is origin), destinations=1;2;3... (rest are destinations)
    const url = `https://router.project-osrm.org/table/v1/driving/${coordsStr}?sources=0&destinations=${destIndices}`;
    console.log('OSRM URL:', url);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      console.error('OSRM response error:', response.status, response.statusText);
      throw new Error(`OSRM API returned ${response.status}`);
    }

    const data = await response.json();
    console.log('OSRM response:', data.code, data.message);

    if (data.code === 'Ok' && data.distances && data.distances[0]) {
      const results: DistanceResponse = {};
      data.distances[0].forEach((dist: number, index: number) => {
        const destId = destIds[index];
        // OSRM returns distances in meters, convert to km
        results[destId] = dist / 1000;
      });
      console.log('Distance results:', results);
      return res.json(results);
    }

    console.error('OSRM returned non-Ok code:', data.code, data.message);
    // If code is not 'Ok', return null for all destinations
    const failedResults: DistanceResponse = {};
    destIds.forEach(id => {
      failedResults[id] = null;
    });
    return res.json(failedResults);
  } catch (error) {
    console.error('OSRM Distance calculation error:', error instanceof Error ? error.message : error);
    // Return null for all destinations on error instead of 500
    const { destinations } = req.body as DistanceRequest;
    const failedResults: DistanceResponse = {};
    Object.keys(destinations).forEach(id => {
      failedResults[id] = null;
    });
    res.json(failedResults);
  }
};
