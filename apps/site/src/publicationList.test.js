import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { normalizePublications, parseTitle, titleText } from './publicationList.js';

const load = text => parse(text, { schema: 'failsafe' });
const file = readFileSync(new URL('./content/publications.yml', import.meta.url), 'utf8');

test('the publication list in src/content/publications.yml is valid', () => {
  const list = normalizePublications(load(file));
  assert.ok(list.length >= 11);
  for (let i = 1; i < list.length; i += 1) assert.ok(list[i - 1].year >= list[i].year, 'newest first');
  const ramanujan = list.find(p => p.links.some(l => l.text === '10.1007/s11139-021-00388-w'));
  assert.deepEqual(ramanujan.authors, ['Malik Amir', 'Letong Hong']);
  assert.equal(ramanujan.year, 2022);
  assert.equal(ramanujan.venue, 'The Ramanujan Journal');
});

test('values stay text: arXiv ids keep trailing zeros, DOIs are not numbers', () => {
  const [entry] = normalizePublications(load('- {title: "T", authors: [A], year: 2025, type: preprint, venue: arXiv, arxiv: 2511.23040}'));
  assert.equal(entry.links[0].text, 'arXiv:2511.23040');
});

test('title markup: italics, sub- and superscripts, nesting and escapes', () => {
  const parts = parseTitle('Curves *E*_{*p*,*q*}: *y*^{2} = *x*^{3} and 2\\*3');
  assert.equal(titleText(parts), 'Curves Ep,q: y2 = x3 and 2*3');
  assert.deepEqual(parts[1], { tag: 'i', children: ['E'] });
  assert.deepEqual(parts[2], { tag: 'sub', children: [{ tag: 'i', children: ['p'] }, ',', { tag: 'i', children: ['q'] }] });
  assert.throws(() => parseTitle('*open'), /closing \*/);
  assert.throws(() => parseTitle('x_{1'), /closing/);
});

test('mistakes are reported with the entry they belong to', () => {
  const broken = `
- title: "Fine"
  authors: [A]
  year: 2024
  type: article
  venue: J
  doi: 10.1000/abc
- title: "Typos"
  autors: [B]
  year: 24
  type: paper
  venue: J
- title: "Twice"
  authors: [C]
  year: 2023
  type: article
  venue: J
  doi: https://doi.org/10.1000/ABC
`;
  assert.throws(() => normalizePublications(load(broken)), error => {
    const m = error.message;
    return m.includes('entry 2 ("Typos"): unknown field "autors"')
      && m.includes('"authors" must be a list')
      && m.includes('four-digit year')
      && m.includes('"type" must be one of')
      && m.includes('add at least one of "doi", "arxiv" or "url"')
      && m.includes('entry 3 ("Twice"): DOI 10.1000/ABC already appears in entry 1');
  });
});

test('a DOI may be pasted as a full link', () => {
  const [entry] = normalizePublications(load('- {title: "T", authors: [A], year: 2022, type: article, venue: J, doi: "https://doi.org/10.1007/s11139-021-00388-w"}'));
  assert.equal(entry.links[0].href, 'https://doi.org/10.1007/s11139-021-00388-w');
  assert.equal(entry.links[0].text, '10.1007/s11139-021-00388-w');
});
