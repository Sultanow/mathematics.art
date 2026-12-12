/**
 * Checks and normalises src/content/publications.yml (used by the build and the tests).
 * The YAML is read with the "failsafe" schema, so every value arrives as a string:
 * nothing is silently turned into a number (arXiv ids, DOIs) or a date.
 */

export const PUBLICATION_TYPES = {
  article: 'Journal article',
  preprint: 'Preprint',
  chapter: 'Book chapter',
  book: 'Book',
  proceedings: 'Conference paper',
  thesis: 'Thesis',
};
const FIELDS = ['title', 'authors', 'year', 'type', 'venue', 'details', 'doi', 'arxiv', 'url'];

/**
 * Minimal title markup: *x* italic, _{…} subscript, ^{…} superscript (nestable, \* escapes).
 * Returns a tree of strings and { tag, children } nodes – rendered as React elements, never as HTML.
 */
export function parseTitle(text) {
  function parse(source, start, stop) {
    const out = [];
    let buffer = '';
    const flush = () => { if (buffer) { out.push(buffer); buffer = ''; } };
    let i = start;
    while (i < source.length) {
      const c = source[i];
      if (stop && c === stop) { flush(); return [out, i + 1]; }
      if (c === '\\' && i + 1 < source.length) { buffer += source[i + 1]; i += 2; continue; }
      if ((c === '_' || c === '^') && source[i + 1] === '{') {
        flush();
        const [children, next] = parse(source, i + 2, '}');
        out.push({ tag: c === '_' ? 'sub' : 'sup', children });
        i = next;
        continue;
      }
      if (c === '*') {
        const close = source.indexOf('*', i + 1);
        if (close === -1) throw new Error('an opening * has no closing *');
        flush();
        out.push({ tag: 'i', children: parse(source.slice(i + 1, close), 0, null)[0] });
        i = close + 1;
        continue;
      }
      buffer += c;
      i += 1;
    }
    if (stop) throw new Error(`a "{" has no closing "${stop}"`);
    flush();
    return [out, i];
  }
  return parse(text, 0, null)[0];
}

/** Plain text of a parsed title (for keys and checks). */
export const titleText = parts => parts.map(p => (typeof p === 'string' ? p : titleText(p.children))).join('');

const isText = v => typeof v === 'string' && v.trim() !== '';

/** Validate the parsed YAML; returns the entries sorted by year (newest first) or throws one error listing every problem. */
export function normalizePublications(raw, source = 'publications.yml') {
  if (!Array.isArray(raw)) throw new Error(`${source}: the file must be a list of entries ("- title: …").`);
  const problems = [];
  const seen = new Map();
  const entries = raw.map((entry, index) => {
    const name = `entry ${index + 1}${isText(entry?.title) ? ` ("${entry.title.slice(0, 60)}")` : ''}`;
    const fail = message => problems.push(`${name}: ${message}`);
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { fail('expected fields such as "title:" and "authors:"'); return null; }

    for (const key of Object.keys(entry)) if (!FIELDS.includes(key)) fail(`unknown field "${key}" (allowed: ${FIELDS.join(', ')})`);
    for (const key of ['title', 'year', 'type', 'venue']) if (!isText(entry[key])) fail(`"${key}" is missing`);

    let titleParts = [];
    if (isText(entry.title)) {
      try { titleParts = parseTitle(entry.title.trim()); } catch (error) { fail(`title markup: ${error.message}`); }
    }
    const authors = Array.isArray(entry.authors) ? entry.authors.map(a => String(a).trim()) : [];
    if (!authors.length || authors.some(a => !a)) fail('"authors" must be a list of names, e.g. [Malik Amir, Letong Hong]');
    const year = Number(entry.year);
    if (isText(entry.year) && !(/^\d{4}$/.test(entry.year.trim()) && year >= 1900 && year <= 2100)) fail(`"year" must be a four-digit year, not "${entry.year}"`);
    const type = isText(entry.type) ? entry.type.trim().toLowerCase() : '';
    if (type && !PUBLICATION_TYPES[type]) fail(`"type" must be one of ${Object.keys(PUBLICATION_TYPES).join(', ')}`);
    for (const key of ['details', 'doi', 'arxiv', 'url']) if (entry[key] !== undefined && !isText(entry[key])) fail(`"${key}" is empty`);

    const links = [];
    if (isText(entry.doi)) {
      const doi = entry.doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '');
      if (!/^10\.\d{4,9}\/\S+$/.test(doi)) fail(`"doi" looks wrong: "${entry.doi}"`);
      else links.push({ label: 'DOI', href: `https://doi.org/${doi}`, text: doi, key: doi.toLowerCase() });
    }
    if (isText(entry.arxiv)) {
      const id = entry.arxiv.trim().replace(/^arxiv:\s*/i, '').replace(/^https?:\/\/arxiv\.org\/abs\//i, '');
      if (!/^(\d{4}\.\d{4,5}|[a-z-]+(\.[A-Z]{2})?\/\d{7})(v\d+)?$/.test(id)) fail(`"arxiv" looks wrong: "${entry.arxiv}"`);
      else links.push({ label: 'arXiv', href: `https://arxiv.org/abs/${id}`, text: `arXiv:${id}`, key: `arxiv:${id.replace(/v\d+$/, '')}` });
    }
    if (isText(entry.url)) {
      const url = entry.url.trim();
      let host = '';
      try { host = /^https?:\/\//.test(url) ? new URL(url).hostname.replace(/^www\./, '') : ''; } catch { host = ''; }
      if (!host) fail(`"url" must start with https:// – "${entry.url}"`);
      else links.push({ label: 'Link', href: url, text: host, key: url });
    }
    if (!isText(entry.doi) && !isText(entry.arxiv) && !isText(entry.url)) fail('add at least one of "doi", "arxiv" or "url"');
    for (const link of links.filter(l => l.label !== 'Link')) {
      if (seen.has(link.key)) fail(`${link.label} ${link.text} already appears in ${seen.get(link.key)}`);
      else seen.set(link.key, name);
    }

    return {
      title: entry.title?.trim() ?? '', titleParts, authors, year, type,
      kind: PUBLICATION_TYPES[type] ?? '', venue: entry.venue?.trim() ?? '', details: entry.details?.trim() ?? '',
      links: links.map(({ key, ...link }) => link),
    };
  });
  if (problems.length) throw new Error(`${source} has ${problems.length} problem${problems.length > 1 ? 's' : ''}:\n  - ${problems.join('\n  - ')}`);
  return entries.map((entry, order) => ({ ...entry, order })).sort((a, b) => b.year - a.year || a.order - b.order);
}
