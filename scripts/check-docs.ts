/**
 * Documentation checks (engineering standard DOC-004):
 *  - every relative Markdown link in tracked .md files resolves to a file;
 *  - nothing tracked links to the private specification, and (when the local
 *    `.private/reference-terms.txt` exists) no tracked file names a private design reference.
 */
import { dirname, join, normalize } from 'node:path';

const tracked = (await new Response(Bun.spawn(['git', 'ls-files', '-co', '--exclude-standard']).stdout).text())
	.split('\n')
	.filter(Boolean);

// Private design references live in a gitignored local file (one term per line),
// so the public repository never names them, not even inside this check.
const termsFile = Bun.file('.private/reference-terms.txt');
const PRIVATE_REFERENCES = (await termsFile.exists())
	? (await termsFile.text())
			.split('\n')
			.map((t) => t.trim().toLowerCase())
			.filter(Boolean)
	: [];

const errors: string[] = [];
for (const file of tracked) {
	if (file === 'SPEC.md' || file.startsWith('SPEC.')) continue;
	if (!/\.(md|ts|tsx|json|yml|yaml|html|css)$/.test(file) || file === 'bun.lock') continue;
	const text = await Bun.file(file).text();
	const lower = text.toLowerCase();
	for (const ref of PRIVATE_REFERENCES)
		if (lower.includes(ref)) errors.push(`${file}: mentions a private design reference`);
	if (!file.endsWith('.md')) continue;
	for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
		const href = m[1] ?? '';
		if (/^(https?:|mailto:|#)/.test(href)) continue;
		const path = normalize(join(dirname(file), decodeURIComponent(href.split('#')[0] ?? ''))).replace(/\/$/, '');
		if (/(^|\/)SPEC\.md$/.test(path)) errors.push(`${file}: links to the private SPEC.md`);
		else if (!(await Bun.file(path).exists()) && !tracked.some((t) => t.startsWith(`${path}/`)))
			errors.push(`${file}: broken link ${href}`);
	}
}
for (const e of errors) console.error(`error ${e}`);
console.log(
	`check:docs — ${errors.length} error(s)${PRIVATE_REFERENCES.length ? '' : ' (private reference terms not present locally; leak check skipped)'}`
);
process.exit(errors.length ? 1 : 0);
