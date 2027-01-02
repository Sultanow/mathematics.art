import cardPolytope from './assets/home/card-polytope.svg';
import cardSpectral from './assets/home/card-spectral.svg';
import cardCollatz from './assets/home/card-collatz.svg';
import cardSyracuse from './assets/home/card-syracuse.svg';

/**
 * Research applications of mathematics.art – one entry per sub-site.
 * This list is the only place where projects are linked from the main site:
 * the "Projects" cards on the start page are rendered from it.
 *
 * status 'live'    → the card links to the sub-site
 * status 'planned' → the card is shown as "In preparation" without a link
 *
 * Adding an application: add an entry here (plus a card motif in src/assets/home/,
 * see scripts/generate_home_motifs.py) and route its subdomain in docker-compose.yml.
 */
export const projects = [
  {
    key: 'polytopes',
    title: 'Polytopes',
    text: 'An interactive atlas of reflexive lattice polytopes, from the 16 reflexive polygons to five dimensions.',
    url: 'https://polytopes.mathematics.art',
    status: 'live',
    visual: cardPolytope,
  },
  {
    key: 'syracuse',
    title: 'Syracuse Law',
    text: 'A random series in the 3-adic integers: its density modulo 3ⁿ and its primitive Fourier energy.',
    url: 'https://syracuse.mathematics.art',
    status: 'live',
    visual: cardSyracuse,
  },
  {
    key: 'spectral',
    title: 'Spectral Geometry',
    text: 'Recovering shapes from eigenvalues, starting with the 3D box: heat-trace fits, the stability landscape and its egg.',
    url: 'https://spectral.mathematics.art',
    status: 'live',
    visual: cardSpectral,
  },
  {
    key: 'collatz',
    title: 'Collatz Dynamics',
    text: 'Cycles and basins of the maps 3x\u00a0+\u00a0c: which share of the integers each cycle attracts.',
    url: 'https://collatz.mathematics.art',
    status: 'live',
    visual: cardCollatz,
  },
];
