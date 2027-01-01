# mathematics.art

Source of [mathematics.art](https://mathematics.art): mathematical visualization, computation and research tools by Eldar Sultanow, Malik Amir and Andreas Hatziiliou.

| Path | What it is |
| --- | --- |
| [`apps/site/`](apps/site/) | The website: home page, publications, legal notice, the polytope explorer at [polytopes.mathematics.art](https://polytopes.mathematics.art) and the Syracuse law at [syracuse.mathematics.art](https://syracuse.mathematics.art) (React/Vite, FastAPI, Docker, Traefik) |
| [`docs/`](docs/) | Deployment runbook, storage discipline and notes on the 4D catalogue access |
| [`scripts/`](scripts/) | Developer tools, e.g. the remote Parquet probe for the 4D catalogue |

Every tool has its own subdomain. Tools that share the site's build and need no backend of their own live in `apps/site/src/<tool>/` (e.g. `syracuse/`); a tool that needs its own stack becomes its own app under `apps/`.

## Development

```bash
cd apps/site
npm install
npm test
npm run dev
```

Deployment: see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) and `apps/site/deploy.ps1`.

## Research code

The research code behind the polytope explorer — C and Python sources, notebooks and data for the classification of five-dimensional reflexive polytopes — stays in [Sultanow/polytopes](https://github.com/Sultanow/polytopes). The site lived there under `apps/polytope5d/` until January 2027; its history was carried over.

**Hatziiliou, Sultanow and Amir (2026)**, *Classification of Five-Dimensional Reflexive Polytopes Arising from Single Weight Systems*, AppliedMath 6(11), 194. https://doi.org/10.3390/appliedmath6110194
