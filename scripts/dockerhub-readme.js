// scripts/dockerhub-readme.js — writes the Docker Hub overview: README.md
// without the sections that belong to the repository page. Run by
// .github/workflows/dockerhub-readme.yml; needs no installed packages.
//
// Usage: node scripts/dockerhub-readme.js <output file>
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DROPPED_SECTIONS = ['💖 Sponsors & Supporters', '🤝 Contributing'];
export const DOCKER_HUB_MAX_BYTES = 25000;

const readmePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'README.md');

// A section runs from its `## ` heading to the next one. A title that is not
// there throws: a renamed section must not slip through.
export const dropSections = (readme, titles) => {
    const parts = readme.split(/^(?=## )/m);
    const titleOf = (part) => part.match(/^## (.+)/)?.[1].trim();
    const missing = titles.filter((title) => !parts.some((part) => titleOf(part) === title));
    if (missing.length) throw new Error(`README.md: section not found: ${missing.join(', ')}`);
    return parts.filter((part) => !titles.includes(titleOf(part))).join('');
};

const main = async () => {
    const output = process.argv[2];
    if (!output) throw new Error('Usage: node scripts/dockerhub-readme.js <output file>');
    const overview = dropSections(await readFile(readmePath, 'utf8'), DROPPED_SECTIONS);
    const bytes = Buffer.byteLength(overview);
    if (bytes > DOCKER_HUB_MAX_BYTES) throw new Error(`Docker Hub overview is ${bytes} bytes; the limit is ${DOCKER_HUB_MAX_BYTES}`);
    await writeFile(output, overview);
    console.log(`${output}: ${bytes} bytes`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
