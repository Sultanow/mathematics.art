import { useEffect } from 'react';
import SiteHeader from './SiteHeader.jsx';
import SiteFooter from './SiteFooter.jsx';
import { projects } from './projects.js';
import { homeNavLinks } from './homeNav.js';
import './mathematics-home.css';

// Imported (not in public/) so Vite emits them under /assets/ with hashed names:
// the Traefik router for mathematics.art only forwards whitelisted paths such as /assets/.
import eldarHero from './assets/home/eldar-hero.webp';
import malikHero from './assets/home/malik-hero.webp';
import andreasHero from './assets/home/andreas-hero.webp';
import eldarTeam from './assets/home/eldar-team.webp';
import malikTeam from './assets/home/malik-team.webp';
import andreasTeam from './assets/home/andreas-team.webp';

const people = [
  {
    key: 'eldar', name: 'Eldar Sultanow', image: eldarTeam,
    affiliation: 'Capgemini · University of Potsdam',
    bio: 'Eldar is an enterprise architect at Capgemini and research-affiliated with the University of Potsdam, where he received his doctorate. His mathematical work covers inverse spectral problems, Collatz-type dynamics and large-scale computational experiments.',
  },
  {
    key: 'malik', name: 'Malik Amir', image: malikTeam,
    affiliation: 'Université de Montréal',
    bio: 'Malik studied mathematics at McGill and EPFL, where his master’s thesis examined machine learning of ideal class groups and Tate–⁠Shafarevich groups. His research connects modular forms, elliptic curves and L-functions with machine learning; he is currently completing his medical degree in Montréal.',
  },
  {
    key: 'andreas', name: 'Andreas Hatziiliou', image: andreasTeam,
    affiliation: 'Savoir-faire Linux',
    bio: 'Andreas holds an M.Sc. in Mathematics from the University of British Columbia, where he studied elliptic curves of prime conductor in connection with the Birch–⁠Swinnerton-Dyer conjecture. He works on number theory and spectral geometry alongside his job as an embedded systems engineer.',
  },
];

// Hero cut-outs are pre-normalised (same face scale, eyes on one line, face centred), so in the
// photo tile they only differ in horizontal position (faces at 25 / 50 / 75 %) and stacking order.
const heroPeople = [
  { key: 'eldar', image: eldarHero, slot: 'left' },
  { key: 'malik', image: malikHero, slot: 'center' },
  { key: 'andreas', image: andreasHero, slot: 'right' },
];

// The page is rendered by JavaScript, so the browser's own jump to "/#projects" or "/#about"
// (coming from another page) happens before the section exists. Jump there once it is rendered
// and again when fonts and images have settled, unless the reader has started scrolling.
function useScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return undefined;
    let userScrolled = false;
    const stop = () => { userScrolled = true; };
    const jump = () => { if (!userScrolled) document.getElementById(id)?.scrollIntoView({ block: 'start' }); };
    const events = ['wheel', 'touchstart', 'keydown'];
    jump();
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    document.fonts?.ready.then(jump);
    if (document.readyState !== 'complete') window.addEventListener('load', jump, { once: true });
    else requestAnimationFrame(jump);
    return () => {
      userScrolled = true;
      events.forEach((e) => window.removeEventListener(e, stop));
      window.removeEventListener('load', jump);
    };
  }, []);
}

export default function MathematicsHome() {
  useScrollToHash();
  return (
    <div className="math-root">
      <SiteHeader links={homeNavLinks} />

      <main>
        <section className="mh-hero math-container" aria-labelledby="math-title">
          <h1 id="math-title" className="mh-wordmark">mathematics<span className="math-wordtitle-dot">.</span>art</h1>
          <div className="mh-hero-grid">
            <p className="mh-intro">Mathematical visualization, computation, and research tools.</p>
            <div className="mh-photo" role="img" aria-label="Portraits of Eldar, Malik and Andreas">
              {heroPeople.map(({ key, image, slot }) => (
                <div className={`mh-figure mh-figure--${slot}`} key={key}>
                  <img src={image} alt="" width="880" height="821" loading="eager" decoding="async"
                    fetchPriority={slot === 'center' ? 'high' : 'auto'} />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="projects" className="mh-section math-container" aria-labelledby="mh-projects-title">
          <header className="mh-section-head">
            <h2 id="mh-projects-title">Projects</h2>
            <p>Interactive tools built on the data of our papers.</p>
          </header>
          <div className="mh-tiles">
            {projects.map(({ key, title, text, url, status, visual }, i) => {
              const live = status === 'live';
              const Tile = live ? 'a' : 'div';
              return (
                <Tile className={`mh-tile mh-project ${live ? 'is-live' : 'is-planned'}`} key={key} {...(live ? { href: url } : {})}>
                  <div className="mh-tile-meta">
                    <span className="mh-index">{String(i + 1).padStart(2, '0')}</span>
                    <span className="mh-status">{live ? <>Live <span aria-hidden="true">↗</span></> : 'In preparation'}</span>
                  </div>
                  <div className="mh-project-visual" aria-hidden="true">
                    <img src={visual} alt="" loading="lazy" decoding="async" />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </Tile>
              );
            })}
          </div>
        </section>

        <section id="team" className="mh-section math-container" aria-labelledby="mh-people-title">
          <header className="mh-section-head">
            <h2 id="mh-people-title">People</h2>
            <p>Three collaborators in Germany and Canada.</p>
          </header>
          <div className="mh-tiles">
            {people.map(({ key, name, image, affiliation, bio }) => (
              <figure className="mh-tile mh-person" key={key}>
                <div className="mh-person-photo">
                  <img src={image} alt={`Portrait of ${name}`} width="520" height="520" loading="lazy" decoding="async" />
                </div>
                <figcaption>
                  <strong>{name}</strong>
                  <span className="mh-affiliation">{affiliation}</span>
                  <p>{bio}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section id="about" className="mh-section math-container" aria-labelledby="mh-about-title">
          <header className="mh-section-head">
            <h2 id="mh-about-title">About</h2>
          </header>
          <div className="mh-about">
            <p className="mh-about-lead">Data and software behind our publications.</p>
            <p className="mh-about-text">This site makes the datasets, visualisations and computations from our papers accessible: searchable classifications, geometric visualisations and reproducible experiments.</p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
