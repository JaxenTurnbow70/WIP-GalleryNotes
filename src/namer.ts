import { PhotoMetadata } from "./metadata";

// ----- WHAT THIS FILE DOES -----
// Generates a smart filename for a photo and its note.
// Format: "2026-02-11 143022 Las Vegas, NV"
// Falls back gracefully when metadata is missing:
//   - No place → "2026-02-11 143022"
//   - No date  → keeps the original filename

export function generateName(
	originalName: string,
	metadata: PhotoMetadata,
	placeName: string | null
): string {
	// If no date metadata, keep the original filename
	if (!metadata.datetime) {
		return originalName;
	}

	// Parse the EXIF date string
	// EXIF format is typically "2026:02:11 14:30:22"
	const datePart = formatDate(metadata.datetime);
	if (!datePart) {
		return originalName;
	}

	// Build the name: date + time + place
	let name = datePart;
	if (placeName) {
		// Clean the place name of characters not allowed in filenames
		const cleanPlace = placeName.replace(/[\\/:*?"<>|]/g, "");
		name = `${datePart} ${cleanPlace}`;
	}

	return name;
}

function formatDate(datetime: string): string | null {
	try {
		// Handle EXIF format "2026:02:11 14:30:22"
		const cleaned = datetime.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3");
		const date = new Date(cleaned);

		if (isNaN(date.getTime())) return null;

		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, "0");
		const day = String(date.getDate()).padStart(2, "0");
		const hours = String(date.getHours()).padStart(2, "0");
		const minutes = String(date.getMinutes()).padStart(2, "0");
		const seconds = String(date.getSeconds()).padStart(2, "0");

		return `${year}-${month}-${day} ${hours}${minutes}${seconds}`;
	} catch {
		return null;
	}
}
