/**
 * Asset provenance check (docs/assets.md). Every file under public/assets must
 * be listed in assets/manifests/runtime.json with a license and source.
 * The game currently ships procedural art only, so the manifest may be empty.
 */
import { Glob } from 'bun';
import { z } from 'zod';

const Entry = z
	.object({ path: z.string(), license: z.string(), source: z.string(), generatedBy: z.string().optional() })
	.strict();
const Manifest = z.object({ assets: z.array(Entry) }).strict();

const manifest = Manifest.parse(await Bun.file('assets/manifests/runtime.json').json());
const listed = new Set(manifest.assets.map((a) => a.path));
const errors: string[] = [];
let files = 0;
for await (const path of new Glob('public/assets/**/*').scan('.')) {
	files++;
	if (!listed.has(path)) errors.push(`${path} is not in assets/manifests/runtime.json`);
}
for (const a of manifest.assets)
	if (!(await Bun.file(a.path).exists())) errors.push(`manifest lists missing file ${a.path}`);
for (const e of errors) console.error(`error ${e}`);
console.log(
	`validate:assets — ${files} runtime asset file(s), ${manifest.assets.length} manifest entr(ies), ${errors.length} error(s)`
);
process.exit(errors.length ? 1 : 0);
