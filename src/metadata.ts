import ExifReader from "exifreader";

// ----- WHAT THIS FILE DOES -----
// Reads EXIF metadata from an image file.
// Extracts: date taken, GPS coordinates, camera make/model.
// Falls back gracefully when metadata is missing.

export interface PhotoMetadata {
	datetime: string | null;    // When the photo was taken
	gps: [number, number] | null;  // [latitude, longitude]
	cameraMake: string | null;  // e.g., "Apple"
	cameraModel: string | null; // e.g., "iPhone 15 Pro"
}

export async function extractMetadata(
	imageData: ArrayBuffer
): Promise<PhotoMetadata> {
	try {
		const tags = ExifReader.load(imageData);

		// Extract date — try several common EXIF date fields
		const datetime =
			tags["DateTimeOriginal"]?.description ||
			tags["DateTime"]?.description ||
			tags["DateTimeDigitized"]?.description ||
			null;

		// Extract GPS coordinates
		let gps: [number, number] | null = null;
		if (tags["GPSLatitude"] && tags["GPSLongitude"]) {
			const lat = parseFloat(tags["GPSLatitude"].description);
			const lon = parseFloat(tags["GPSLongitude"].description);
			if (!isNaN(lat) && !isNaN(lon)) {
				gps = [lat, lon];
			}
		}

		// Extract camera info
		const cameraMake = tags["Make"]?.description || null;
		const cameraModel = tags["Model"]?.description || null;

		return { datetime, gps, cameraMake, cameraModel };
	} catch (error) {
		console.error("Gallery Notes: EXIF extraction failed", error);
		// Return empty metadata — the note still gets created
		return {
			datetime: null,
			gps: null,
			cameraMake: null,
			cameraModel: null,
		};
	}
}
