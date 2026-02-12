// ----- WHAT THIS FILE DOES -----
// Takes GPS coordinates and returns a human-readable place name.
// Uses OpenStreetMap's free Nominatim API (no API key needed).
// Example: [36.1699, -115.1398] → "Las Vegas, NV"

export async function reverseGeocode(
	gps: [number, number]
): Promise<string | null> {
	try {
		const [lat, lon] = gps;
		const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&zoom=14`;

		const response = await fetch(url, {
			headers: {
				// Nominatim requires a User-Agent to identify your app
				"User-Agent": "GalleryNotes-ObsidianPlugin/0.1.0",
			},
		});

		if (!response.ok) return null;

		const data = await response.json();
		const address = data.address;

		if (!address) return null;

		// Build a short, readable place name
		// Prefer: neighborhood/suburb → city → county → state
		const locality =
			address.neighbourhood ||
			address.suburb ||
			address.town ||
			address.city ||
			address.county ||
			"";

		const state = address.state || "";

		if (locality && state) {
			return `${locality}, ${state}`;
		} else if (locality) {
			return locality;
		} else if (state) {
			return state;
		}

		return null;
	} catch (error) {
		console.error("Gallery Notes: Reverse geocoding failed", error);
		return null;
	}
}
