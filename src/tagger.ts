import { PhotoMetadata } from "./metadata";

// ----- WHAT THIS FILE DOES -----
// Automatically generates tags based on what metadata is available.
// No EXIF data at all? Probably a web image → #WebImage
// Has camera info? It's a real photo → #Photo
// Has GPS? → #HasLocation
// This saves you from manually tagging obvious things.

export function generateAutoTags(metadata: PhotoMetadata): string[] {
	const tags: string[] = [];

	const hasAnyExif =
		metadata.datetime ||
		metadata.gps ||
		metadata.cameraMake ||
		metadata.cameraModel;

	if (!hasAnyExif) {
		// No EXIF at all — likely a screenshot, web image, or downloaded file
		tags.push("WebImage");
	} else {
		// Has some EXIF — it's a real photo
		tags.push("Photo");
	}

	if (metadata.gps) {
		tags.push("HasLocation");
	}

	if (metadata.cameraMake || metadata.cameraModel) {
		tags.push("HasCamera");
	}

	if (metadata.datetime) {
		tags.push("HasDate");
	}

	return tags;
}
