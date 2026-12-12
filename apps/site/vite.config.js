import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { parse } from 'yaml';
import { normalizePublications } from './src/publicationList.js';

// src/content/publications.yml → checked JSON at build time (no YAML parser in the browser).
// A broken entry stops the build with a message that names the entry.
function publicationsYaml() {
  return {
    name: 'publications-yaml',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]content[\\/]publications\.ya?ml$/.test(id.split('?')[0])) return null;
      let raw;
      try { raw = parse(code, { schema: 'failsafe' }); } catch (error) {
        throw new Error(`${error.message}\nHint: write every title in double quotes ("…"), above all when it contains a colon.`);
      }
      const list = normalizePublications(raw, 'src/content/publications.yml');
      return { code: `export default ${JSON.stringify(list)};`, map: null };
    },
  };
}

export default defineConfig({
  plugins: [publicationsYaml(), react()],
  // Relative Asset-URLs funktionieren unter / sowie /polytope5d/.
  base: './',
});
