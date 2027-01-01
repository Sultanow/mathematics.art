import './site-footer.css';

const year = new Date().getFullYear();

/**
 * Shared footer for mathematics.art and all its sub-sites: one left-aligned line with the
 * copyright and the site-wide meta links. Navigation lives in the header.
 */
export default function SiteFooter() {
  return (
    <footer className="ma-footer">
      <span>© {year} mathematics.art</span>
      <span className="ma-footer-sep" aria-hidden="true">·</span>
      <a href="https://mathematics.art/legal-notice">Legal Notice</a>
      <span className="ma-footer-sep" aria-hidden="true">·</span>
      <a href="https://github.com/Sultanow/mathematics.art" target="_blank" rel="noreferrer">GitHub ↗</a>
    </footer>
  );
}
