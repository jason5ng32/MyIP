// Specs for scripts/dockerhub-readme.js: which README sections the Docker Hub
// overview leaves out, and that the real README still has them. No network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { dropSections, DOCKER_HUB_MAX_BYTES, DROPPED_SECTIONS } from '../scripts/dockerhub-readme.js';

const SAMPLE = '# Title\n\nintro\n\n## One\n\n### Sub\n\na\n\n## Two\n\nb\n\n## Three\n\nc\n';

describe('dropSections', () => {
    it('removes a section up to the next one, subsections included', () => {
        assert.equal(dropSections(SAMPLE, ['One']), '# Title\n\nintro\n\n## Two\n\nb\n\n## Three\n\nc\n');
        assert.equal(dropSections(SAMPLE, ['One', 'Two']), '# Title\n\nintro\n\n## Three\n\nc\n');
    });

    it('throws when a section is missing or renamed', () => {
        assert.throws(() => dropSections(SAMPLE, ['One', 'Four']), /section not found: Four/);
    });
});

describe('the Docker Hub overview', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const overview = dropSections(readme, DROPPED_SECTIONS);

    it('keeps the product sections and leaves out sponsors and contributors', () => {
        assert.match(overview, /^## 👀 Features$/m);
        assert.match(overview, /^## 📄 License$/m);
        assert.doesNotMatch(overview, /sponsor|contributors:start|avatars\.githubusercontent/i);
    });

    it('fits Docker Hub', () => {
        assert.ok(Buffer.byteLength(overview) <= DOCKER_HUB_MAX_BYTES);
    });
});
