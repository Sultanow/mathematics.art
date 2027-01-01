import { useEffect } from 'react';
import SiteHeader from './SiteHeader.jsx';
import SiteFooter from './SiteFooter.jsx';
import { homeNavLinks } from './homeNav.js';
import PortraitFrame from './PortraitFrame.jsx';
import { LEGAL_PORTRAIT_FRAMES } from './portraitShapes.js';
import './mathematics-home.css';
import './impressum.css';
import eldarTeam from './assets/home/eldar-team.webp';
import malikTeam from './assets/home/malik-team.webp';
import andreasTeam from './assets/home/andreas-team.webp';

const collaborators = [
  { key: 'malik', name: 'Malik Amir', place: 'Longueuil, Quebec', country: 'Canada', image: malikTeam },
  { key: 'andreas', name: 'Andreas Hatziiliou', place: 'Laval, Quebec', country: 'Canada', image: andreasTeam },
];

/** Keeps the legal notice (with a private address) out of search indexes. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, follow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);
}

export default function Impressum() {
  useNoIndex();
  return (
    <div className="math-root imp-root">
      <SiteHeader links={homeNavLinks} />
      <main>
        <section className="imp-hero math-container" aria-labelledby="imp-title">
          <p className="math-overline">LEGAL INFORMATION</p>
          <h1 id="imp-title" className="imp-title">Legal Notice</h1>
          <p className="imp-lead">Information pursuant to § 5 DDG and § 18 (2) MStV (German law)</p>
        </section>

        {/* same tiles as the people on the start page */}
        <section className="imp-contacts math-container" aria-label="Contact">
          <div className="mh-tiles">
            <article className="mh-tile mh-person">
              <div className="mh-person-photo">
                <PortraitFrame image={eldarTeam} alt="Portrait of Eldar Sultanow" lazy={false} {...LEGAL_PORTRAIT_FRAMES.eldar} />
              </div>
              <div className="imp-person-body">
                <h2>Dr. Eldar Sultanow</h2>
                <address>
                  Hofer Str. 19<br />
                  95183 Zedtwitz<br />
                  Germany
                </address>
                <dl className="imp-contact">
                  <div><dt>E-Mail</dt><dd><a href="mailto:mail@sultanow.de">mail@sultanow.de</a></dd></div>
                  <div><dt>Phone</dt><dd><a href="tel:+491777982193">+49 177 7982193</a></dd></div>
                </dl>
              </div>
            </article>
            {collaborators.map(({ key, name, place, country, image }) => (
              <article className="mh-tile mh-person" key={key}>
                <div className="mh-person-photo">
                  <PortraitFrame image={image} alt={`Portrait of ${name}`} lazy={false} {...LEGAL_PORTRAIT_FRAMES[key]} />
                </div>
                <div className="imp-person-body">
                  <h3>{name}</h3>
                  <p>{place}<br />{country}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="imp-notes math-container" aria-label="Notes">
          <div>
            <h3>Responsible for content under § 18 (2) MStV</h3>
            <p>Dr. Eldar Sultanow, address as above.</p>
          </div>
          <div>
            <h3>Liability for links</h3>
            <p>This website contains links to external third-party websites whose content we have no control over. The respective provider or operator is always responsible for the content of linked pages. If we become aware of any legal infringement, we will remove such links immediately.</p>
          </div>
          <div>
            <h3>Copyright</h3>
            <p>Texts, graphics, visualisations and portraits on this website are protected by copyright. Any use beyond the limits of copyright law requires prior consent. The source code of this site is publicly available on GitHub.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
