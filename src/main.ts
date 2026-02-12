import { Plugin, TFile, TAbstractFile, Notice } from "obsidian";
import { extractMetadata } from "./metadata";
import { createPhotoNote } from "./note-creator";
import { GalleryIndex } from "./index";
import { hashFile } from "./hasher";

// ----- WHAT THIS FILE DOES -----
// This is the entry point — Obsidian loads this file when the plugin starts.
// It watches for new images, creates photo notes automatically,
// and keeps image/note names in sync when either is renamed.

// New structure:
// Photos/           ← notes live here
// Photos/0-Files/   ← image files live here

const PHOTOS_FOLDER = "Photos";
const FILES_FOLDER = "Photos/0-Files";

export default class GalleryNotesPlugin extends Plugin {
	index: GalleryIndex;

	// Prevents rename loops
	private renaming = false;

	// Tracks files the plugin is currently processing
	private processing = new Set<string>();

	async onload() {
		console.log("Gallery Notes: Loading plugin");

		// Load or create the index
		this.index = new GalleryIndex(this);
		await this.index.load();

		// Watch for new files added to the vault
		this.registerEvent(
			this.app.vault.on("create", async (file) => {
				if (file instanceof TFile && this.isImage(file)) {
					if (this.processing.has(file.path) || this.renaming) return;
					await this.processNewImage(file);
				}
			})
		);

		// Watch for renames — keep image and note names in sync
		this.registerEvent(
			this.app.vault.on("rename", async (file, oldPath) => {
				if (this.renaming) return;
				if (file instanceof TFile) {
					await this.handleRename(file, oldPath);
				}
			})
		);

		// Command: Reindex all photos
		this.addCommand({
			id: "reindex-all",
			name: "Reindex all photos",
			callback: () => this.reindexAll(),
		});

		// Command: Process unprocessed photos
		this.addCommand({
			id: "process-unprocessed",
			name: "Process unprocessed photos",
			callback: () => this.processUnprocessed(),
		});

		// Command: Open photo note (jump from image to its note)
		this.addCommand({
			id: "open-photo-note",
			name: "Open photo note",
			checkCallback: (checking) => {
				// Only available when an image file is active
				const file = this.app.workspace.getActiveFile();
				if (file && this.isImage(file)) {
					if (!checking) {
						this.openPhotoNote(file);
					}
					return true;
				}
				return false;
			},
		});

		new Notice("Gallery Notes loaded");
	}

	onunload() {
		console.log("Gallery Notes: Unloading plugin");
	}

	isImage(file: TFile): boolean {
		const imageExtensions = ["jpg", "jpeg", "png", "heic", "webp", "tiff"];
		return imageExtensions.includes(file.extension.toLowerCase());
	}

	// --- OPEN PHOTO NOTE ---
	// Jump from an image file to its linked note
	async openPhotoNote(imageFile: TFile) {
		const entry = this.index.getEntryByAssetPath(imageFile.path);
		if (entry) {
			const noteFile = this.app.vault.getAbstractFileByPath(entry.notePath);
			if (noteFile instanceof TFile) {
				await this.app.workspace.getLeaf().openFile(noteFile);
				return;
			}
		}
		new Notice("No photo note found for this image");
	}

	// --- RENAME SYNC ---
	async handleRename(file: TFile, oldPath: string) {
		if (this.isImage(file)) {
			// An image was renamed → find and rename its note
			const entry = this.index.getEntryByAssetPath(oldPath);
			if (!entry) return;

			const noteFile = this.app.vault.getAbstractFileByPath(entry.notePath);
			if (noteFile instanceof TFile) {
				const newNotePath = `${PHOTOS_FOLDER}/${file.basename}.md`;

				if (noteFile.path !== newNotePath) {
					this.renaming = true;
					await this.app.vault.rename(noteFile, newNotePath);
					await this.updateNoteFrontmatter(newNotePath, file.path);
					this.renaming = false;
				}

				entry.assetPath = file.path;
				entry.notePath = newNotePath;
				await this.index.save();
			}
		} else if (file.extension === "md" && oldPath.startsWith(PHOTOS_FOLDER)) {
			// A note was renamed → find and rename its image
			const entry = this.index.getEntryByNotePath(oldPath);
			if (!entry) return;

			const imageFile = this.app.vault.getAbstractFileByPath(entry.assetPath);
			if (imageFile instanceof TFile) {
				const newImagePath = `${FILES_FOLDER}/${file.basename}.${imageFile.extension}`;

				if (imageFile.path !== newImagePath) {
					this.renaming = true;
					await this.app.vault.rename(imageFile, newImagePath);
					await this.updateNoteFrontmatter(file.path, newImagePath);
					this.renaming = false;
				}

				entry.assetPath = newImagePath;
				entry.notePath = file.path;
				await this.index.save();
			}
		}
	}

	async updateNoteFrontmatter(notePath: string, newImagePath: string) {
		const noteFile = this.app.vault.getAbstractFileByPath(notePath);
		if (!(noteFile instanceof TFile)) return;

		let content = await this.app.vault.read(noteFile);

		content = content.replace(
			/  path: ".*"/,
			`  path: "${newImagePath}"`
		);

		content = content.replace(
			/!\[\[.*\]\]/,
			`![[${newImagePath}]]`
		);

		await this.app.vault.modify(noteFile, content);
	}

	// --- PROCESS NEW IMAGE ---
	async processNewImage(file: TFile) {
		if (this.index.hasEntry(file.path)) {
			return;
		}

		try {
			const imageData = await this.app.vault.readBinary(file);
			const hash = await hashFile(imageData);

			if (this.index.getEntryByHash(hash)) {
				return;
			}

			const metadata = await extractMetadata(imageData);

			this.processing.add(file.path);

			const result = await createPhotoNote(this.app, file, hash, metadata);

			this.processing.add(result.newImagePath);

			this.index.addEntry({
				hash,
				assetPath: result.newImagePath,
				notePath: result.notePath,
				datetime: metadata.datetime,
				gps: metadata.gps,
				people: [],
				places: [],
				albums: [],
			});

			await this.index.save();

			const displayName = result.newImagePath.split("/").pop() || file.name;
			new Notice(`Photo note created: ${displayName}`);

			this.processing.delete(file.path);
			this.processing.delete(result.newImagePath);
		} catch (error) {
			this.processing.delete(file.path);
			console.error(`Gallery Notes: Error processing ${file.name}`, error);
			new Notice(`Error processing ${file.name}`);
		}
	}

	async processUnprocessed() {
		const files = this.app.vault.getFiles();
		let count = 0;

		for (const file of files) {
			if (this.isImage(file) && !this.index.hasEntry(file.path)) {
				await this.processNewImage(file);
				count++;
			}
		}

		new Notice(`Processed ${count} new photos`);
	}

	async reindexAll() {
		new Notice("Reindexing all photos...");
		this.index.clear();

		const files = this.app.vault.getFiles();
		let count = 0;

		for (const file of files) {
			if (this.isImage(file)) {
				await this.processNewImage(file);
				count++;
			}
		}

		await this.index.save();
		new Notice(`Reindex complete: ${count} photos indexed`);
	}
}
