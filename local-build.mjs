// LOCAL-ONLY preview build — HANYA untuk salinan laptop.
// BUKAN bagian dari pipeline build Space. Space tetap dibangun dan
// dipublikasikan hanya oleh Muse (artifact.edit). Script ini TIDAK memanggil
// buildClient() dan TIDAK menyentuh HATCH_SPACES_BUILD_DRIVER; ia hanya
// menjalankan Bun.build dengan konfigurasi yang sama seperti yang
// didokumentasikan SDK (entry client/index.html, outdir client/dist-local,
// minify, plugin Tailwind, define NODE_ENV + platformVersion) supaya UI bisa
// dilihat di laptop. Hasilnya masuk client/dist-local dan TIDAK PERNAH
// menimpa client/dist hasil build Muse.
import { readFile, rm } from "node:fs/promises";
import { basename } from "node:path";
import tailwindPlugin from "bun-plugin-tailwind";

const OUTDIR = "./client/dist-local";
const platformVersion = await readFile("./space.json", "utf8")
  .then((text) => JSON.parse(text).platformVersion)
  .catch(() => 0);

await rm(OUTDIR, { force: true, recursive: true });
const result = await Bun.build({
  entrypoints: ["./client/index.html"],
  outdir: OUTDIR,
  minify: true,
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    __HATCH_SPACE_PLATFORM_VERSION__: JSON.stringify(
      typeof platformVersion === "number" ? platformVersion : 0,
    ),
  },
  naming: {
    asset: "assets/[name]-[hash].[ext]",
    chunk: "assets/[name]-[hash].[ext]",
    entry: "[name].[ext]",
  },
  plugins: [tailwindPlugin],
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  throw new Error("local preview build failed");
}
// Bun menulis URL aset impor sebagai `./<nama>-<hash>.<ext>` tanpa prefix
// `assets/`; betulkan jadi `./assets/...` seperti yang dilakukan build SDK.
const assetFiles = result.outputs
  .filter((output) => output.kind === "asset")
  .map((output) => basename(output.path));
for (const output of result.outputs) {
  if (!/\.(js|css|html)$/.test(output.path)) continue;
  let text = await output.text();
  let changed = false;
  for (const name of assetFiles) {
    const bare = `./${name}`;
    if (text.includes(bare)) {
      text = text.split(bare).join(`./assets/${name}`);
      changed = true;
    }
  }
  if (changed) await Bun.write(output.path, text);
}
console.log("local preview build OK -> " + OUTDIR);
