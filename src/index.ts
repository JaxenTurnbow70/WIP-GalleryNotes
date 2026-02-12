import { Plugin } from "obsidian";

// ----- WHAT THIS FILE DOES -----
// Manages the JSON index that tracks all photo-note relationships.
// This is the plugin's "database" — it maps images to their notes
// so the plugin can quickly look things up without scanning the vault.
// Stored at: .plugin-data/gallery-index.json

const INDEX_PATH = ".plugin-data/gallery-index.json";

export interface IndexEntry {
	hash: string;             // SHA-256 fingerprint of the image
	assetPath: string;        // Where the image file lives
	notePath: string;         // Where the matching note lives
	datetime: string | null;  // When the photo was taken
	gps: [number, number] | null;  // GPS coordinates
	people: string[];         // Tagged people (wiki-link names)
	places: string[];         // Tagged places
	albums: string[];         // Album memberships
}

export class GalleryIndex {
	private plugin: Plugin;
	private entries: IndexEntry[] = [];

	constructor(plugin: Plugin) {
		this.plugin = plugin;
	}

	// Load the index from disk (or start fresh)
	async load() {
		try {
			const file = this.plugin.app.vault.getAbstractFileByPath(INDEX_PATH);
			if (file) {
				const content = await this.plugin.app.vault.read(file as any);
				this.entries = JSON.parse(content);
			}
		} catch (error) {
			console.error("Gallery Notes: Failed to load index", error);
			this.entries = [];
		}
	}

	// Save the index to disk
	async save() {
		const content = JSON.stringify(this.entries, null, 2);

		// Make sure the folder exists
		const folder = INDEX_PATH.split("/").slice(0, -1).join("/");
		if (!this.plugin.app.vault.getAbstractFileByPath(folder)) {
			await this.plugin.app.vault.createFolder(folder);
		}

		const file = this.plugin.app.vault.getAbstractFileByPath(INDEX_PATH);
		if (file) {
			await this.plugin.app.vault.modify(file as any, content);
		} else {
			await this.plugin.app.vault.create(INDEX_PATH, content);
		}
	}

	// Check if an image already has an index entry (by path or hash)
	hasEntry(assetPath: string): boolean {
		return this.entries.some((e) => e.assetPath === assetPath);
	}

	// Find an entry by its image path
	getEntryByAssetPath(assetPath: string): IndexEntry | undefined {
		return this.entries.find((e) => e.assetPath === assetPath);
	}

	// Find an entry by its note path
	getEntryByNotePath(notePath: string): IndexEntry | undefined {
		return this.entries.find((e) => e.notePath === notePath);
	}

	// Find an entry by its hash (useful for detecting duplicates)
	getEntryByHash(hash: string): IndexEntry | undefined {
		return this.entries.find((e) => e.hash === hash);
	}

	// Add a new entry
	addEntry(entry: IndexEntry) {
		this.entries.push(entry);
	}

	// Remove an entry by image path
	removeByAssetPath(assetPath: string) {
		this.entries = this.entries.filter((e) => e.assetPath !== assetPath);
	}

	// Clear the entire index (used by reindex)
	clear() {
		this.entries = [];
	}

	// Get all entries
	getAll(): IndexEntry[] {
		return this.entries;
	}

	// Get count
	get count(): number {
		return this.entries.length;
	}
}
