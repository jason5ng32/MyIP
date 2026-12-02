// utils/about-link.js — `?about=<tab>`, the shareable link to a tab of the
// Footer's About sheet: parsing, the query that follows the sheet, and the
// router redirect that strips a value naming no tab.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    ABOUT_PARAM, ABOUT_TABS, aboutQuery, parseAboutTab, resolveAboutLink,
} from '../frontend/utils/about-link.js';
import { URL_PARAMS } from '../frontend/data/url-params.js';

describe('ABOUT_TABS', () => {
    it('lists the sheet\'s three tabs, registered as a ui parameter', () => {
        assert.deepEqual(ABOUT_TABS, ['about', 'acknowledgement', 'changelog']);
        assert.ok(Object.isFrozen(ABOUT_TABS));
        assert.deepEqual(URL_PARAMS.find((param) => param.name === ABOUT_PARAM), { name: 'about', kind: 'ui' });
    });
});

describe('parseAboutTab()', () => {
    it('takes each tab id', () => {
        for (const tab of ABOUT_TABS) assert.equal(parseAboutTab(tab), tab);
    });

    it('names no tab for unknown, empty, valueless or repeated values', () => {
        for (const raw of ['nope', '', ' about', null, undefined, ['about'], ['about', 'changelog'], 1]) {
            assert.equal(parseAboutTab(raw), null, String(raw));
        }
    });

    it('takes exact lowercase ids only', () => {
        for (const raw of ['About', 'CHANGELOG', 'Acknowledgement']) assert.equal(parseAboutTab(raw), null, raw);
    });
});

describe('aboutQuery()', () => {
    it('adds the tab on open, after the other parameters', () => {
        assert.deepEqual(aboutQuery({ q: 'AS13335', hl: 'fr' }, 'about'), { q: 'AS13335', hl: 'fr', about: 'about' });
        assert.deepEqual(aboutQuery({}, 'changelog'), { about: 'changelog' });
    });

    it('switches the tab in place', () => {
        const query = aboutQuery({ q: '1', about: 'about', vs: '2' }, 'acknowledgement');
        assert.deepEqual(query, { q: '1', about: 'acknowledgement', vs: '2' });
        assert.deepEqual(Object.keys(query), ['q', 'about', 'vs']);
    });

    it('drops the parameter on close, keeping the rest', () => {
        assert.deepEqual(aboutQuery({ q: '1', about: 'changelog' }, null), { q: '1' });
        assert.deepEqual(aboutQuery({ about: '' }, null), {});
    });

    it('answers null when the query already matches', () => {
        assert.equal(aboutQuery({ q: '1', about: 'changelog' }, 'changelog'), null);
        assert.equal(aboutQuery({ q: '1' }, null), null);
        assert.equal(aboutQuery(undefined, null), null);
    });

    it('rewrites a repeated parameter to the one tab', () => {
        assert.deepEqual(aboutQuery({ about: ['about', 'changelog'] }, 'changelog'), { about: 'changelog' });
    });

    it('leaves the given query untouched', () => {
        const query = Object.freeze({ q: '1', about: 'about' });
        aboutQuery(query, 'changelog');
        aboutQuery(query, null);
        assert.deepEqual(query, { q: '1', about: 'about' });
    });
});

describe('resolveAboutLink()', () => {
    it('leaves a valid tab or no parameter alone', () => {
        assert.equal(resolveAboutLink({ path: '/', query: { about: 'changelog' } }), null);
        assert.equal(resolveAboutLink({ path: '/tools/asn', query: { q: 'AS1' } }), null);
        assert.equal(resolveAboutLink({ path: '/' }), null);
        assert.equal(resolveAboutLink(), null);
    });

    it('strips a value naming no tab, keeping the path, the rest and the hash', () => {
        assert.deepEqual(resolveAboutLink({ path: '/tools/asn', query: { q: 'AS1', about: 'nope' }, hash: '#top' }),
            { path: '/tools/asn', query: { q: 'AS1' }, hash: '#top' });
        for (const about of ['', null, 'About', ['about', 'changelog']]) {
            assert.deepEqual(resolveAboutLink({ path: '/privacy', query: { about } }),
                { path: '/privacy', query: {} }, String(about));
        }
    });
});
