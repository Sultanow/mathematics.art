import { createElement } from 'react';
import SiteHeader from './SiteHeader.jsx';
import SiteFooter from './SiteFooter.jsx';
import { homeNavLinks } from './homeNav.js';
import './mathematics-home.css';
import './publications.css';
import publications from './content/publications.yml';

// The list lives in src/content/publications.yml (checked at build time, see vite.config.js).
const byYear = publications.reduce((groups, p) => {
  (groups[p.year] ||= []).push(p);
  return groups;
}, {});
const years = Object.keys(byYear).map(Number).sort((a, b) => b - a);

const TITLE_TAGS = new Set(['i', 'sub', 'sup']);
/** Title with the small markup of publications.yml (*x*, _{…}, ^{…}) as React elements. */
function Title({ parts }) {
  return parts.map((p, i) => (typeof p === 'string' ? p
    : createElement(TITLE_TAGS.has(p.tag) ? p.tag : 'span', { key: i }, <Title parts={p.children} />)));
}

function Authors({ names }) {
  return <p className="pub-authors">{names.join(', ')}</p>;
}

export default function Publications() {
  return (
    <div className="math-root pub-root">
      <SiteHeader links={homeNavLinks} active="publications" />
      <main>
        <section className="pub-hero math-container" aria-labelledby="pub-title">
          <p className="math-overline">RESEARCH</p>
          <h1 id="pub-title" className="pub-title">Publications</h1>
          <p className="pub-lead">Journal articles and preprints on lattice polytopes, spectral geometry, number theory and computational mathematics.</p>
        </section>

        <section className="pub-list math-container" aria-label="Publications by year">
          {years.map(year => (
            <div className="pub-year" key={year}>
              <h2 className="pub-year-label">{year}</h2>
              <ol className="pub-entries">
                {byYear[year].map(p => (
                  <li className="pub-entry" key={p.links[0]?.href ?? p.title}>
                    <p className="pub-kind">{p.kind}</p>
                    <h3 className="pub-entry-title"><Title parts={p.titleParts} /></h3>
                    <Authors names={p.authors} />
                    <p className="pub-venue"><em>{p.venue}</em>{p.details ? ` ${p.details}` : ''}{p.type === 'preprint' ? '' : ` (${p.year})`}</p>
                    <p className="pub-links">
                      {p.links.map(l => (
                        <a key={l.href} href={l.href} target="_blank" rel="noreferrer"><span>{l.label}</span>{l.text} ↗</a>
                      ))}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
