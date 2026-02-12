// ----- WHAT THIS FILE DOES -----
// Generates a SHA-256 hash from image file data.
// This hash is the photo's "fingerprint" — it never changes
// even if you rename or move the file. This is how the plugin
// keeps photos and notes linked permanently.

export async function hashFile(data: ArrayBuffer): Promise<string> {
	// Use the Web Crypto API (available in Obsidian's environment)
	const hashBuffer = await crypto.subtle.digest("SHA-256", data);

	// Convert the hash bytes to a hex string
	const hashArray = Array.from(new Uint8Array(hashBuffer));
	const hashHex = hashArray
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");

	return `sha256:${hashHex}`;
}
