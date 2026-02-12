import { App, TFile } from "obsidian";
import { PhotoMetadata } from "./metadata";
import { reverseGeocode } from "./geocoder";
import { generateName } from "./namer";
import { generateAutoTags } from "./tagger";

// ----- WHAT THIS FILE DOES -----
// Creates a new markdown note for a photo.
// Generates a smart name from metadata (date + time + place).
// Renames the image file into Photos/0-Files/.
// Note lives in Photos/ with: preview → tags → context layout.

const PHOTOS_FOLDER = "Photos";
const FILES_FOLDER = "Photos/0-Files";

export interface CreateResult {
	notePath: string;
	newImagePath: string;
	placeName: string | null;
}

export async function createPhotoNote(
	app: App,
	imageFile: TFile,
	hash: string,
	metadata: PhotoMetadata
): Promise<CreateResult> {
	// Make sure folders exist
	if (!app.vault.getAbstractFileByPath(PHOTOS_FOLDER)) {
		await app.vault.createFolder(PHOTOS_FOLDER);
	}
	if (!app.vault.getAbstractFileByPath(FILES_FOLDER)) {
		await app.vault.createFolder(FILES_FOLDER);
	}

	// Step 1: Reverse geocode GPS to get a place name
	let placeName: string | null = null;
	if (metadata.gps) {
		placeName = await reverseGeocode(metadata.gps);
	}

	// Step 2: Generate a smart name from metadata
	const smartName = generateName(imageFile.basename, metadata, placeName);

	// Step 3: Move/rename the image into 0-Files
	const newImagePath = `${FILES_FOLDER}/${smartName}.${imageFile.extension}`;
	let finalImageFile = imageFile;

	if (newImagePath !== imageFile.path) {
		const existing = app.vault.getAbstractFileByPath(newImagePath);
		if (!existing) {
			await app.vault.rename(imageFile, newImagePath);
			const renamed = app.vault.getAbstractFileByPath(newImagePath);
			if (renamed instanceof TFile) {
				finalImageFile = renamed;
			}
		}
	}

	// Step 4: Generate auto-tags based on metadata
	const autoTags = generateAutoTags(metadata);

	// Step 5: Create the note in Photos/
	const notePath = `${PHOTOS_FOLDER}/${smartName}.md`;

	const camera =
		[metadata.cameraMake, metadata.cameraModel]
			.filter(Boolean)
			.join(" ") || null;

	const frontmatter = buildFrontmatter(
		finalImageFile,
		hash,
		metadata,
		camera,
		placeName,
		autoTags
	);

	// Layout: Preview → Tags (horizontal) → Context
	const tagLine = autoTags.length > 0
		? autoTags.map((t) => `#${t}`).join(" ")
		: "";

	const content = `${frontmatter}![[${finalImageFile.path}]]
${tagLine}

## Context
-

---
`;

	const existingNote = app.vault.getAbstractFileByPath(notePath);
	if (!existingNote) {
		await app.vault.create(notePath, content);
	}

	return { notePath, newImagePath: finalImageFile.path, placeName };
}

function buildFrontmatter(
	imageFile: TFile,
	hash: string,
	metadata: PhotoMetadata,
	camera: string | null,
	placeName: string | null,
	tags: string[]
): string {
	const gpsLine = metadata.gps
		? `  gps: [${metadata.gps[0]}, ${metadata.gps[1]}]`
		: `  gps: null`;

	const tagList = tags.length > 0
		? tags.map((t) => `  - ${t}`).join("\n")
		: "  []";

	// Use array format only if we have tags, otherwise empty array
	const tagsBlock = tags.length > 0
		? `\n${tagList}`
		: " []";

	return `---
type: photo
title: ""
asset:
  path: "${imageFile.path}"
  hash: "${hash}"
capture:
  date: ${metadata.datetime || "null"}
  camera: ${camera ? `"${camera}"` : "null"}
location:
${gpsLine}
  place: "${placeName || ""}"
people: []
tags:${tagsBlock}
status: needs-context
---
`;
}
