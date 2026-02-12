import esbuild from "esbuild";
import process from "process";
import fs from "fs";
import path from "path";

const prod = process.argv[2] === "production";

// Where Obsidian will load the plugin from
const outdir = path.resolve("../ClaudeVault/.obsidian/plugins/gallery-notes");

// Make sure output directory exists
if (!fs.existsSync(outdir)) {
	fs.mkdirSync(outdir, { recursive: true });
}

// Copy manifest.json to output
fs.copyFileSync("manifest.json", path.join(outdir, "manifest.json"));

const buildOptions = {
	entryPoints: ["src/main.ts"],
	bundle: true,
	external: ["obsidian"],
	format: "cjs",
	target: "es2018",
	logLevel: "info",
	sourcemap: prod ? false : "inline",
	treeShaking: true,
	outfile: path.join(outdir, "main.js"),
	minify: prod,
};

if (prod) {
	// One-time production build
	await esbuild.build(buildOptions);
	console.log("Production build complete");
} else {
	// Dev mode: watch for changes and rebuild automatically
	const ctx = await esbuild.context(buildOptions);
	await ctx.watch();
	console.log("Watching for changes...");
}
