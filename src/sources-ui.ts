/* The Sources sheet and inline citation markers. */
import { SOURCES, SRC, SRC_NUM, linkOf, type Source, type SourceKind } from './content/sources';

const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Inline citation marker for one or more source ids: a small superscript number that opens the source. */
export function cite(...ids: string[]) {
  return `<sup class="cite">${ids.map(id => {
    const s = SRC[id]; if (!s) throw new Error('unknown source ' + id);
    return `<button data-src="${id}" aria-label="Source: ${esc(s.short)}">${SRC_NUM[id]}</button>`;
  }).join('')}</sup>`;
}
/** Replace [[id]] or [[id,id]] markers in a content string with citation markers. */
export const withCites = (text: string) => text.replace(/\[\[([a-z0-9,\s]+)\]\]/g, (_, ids: string) => cite(...ids.split(',').map(s => s.trim())));

const KIND: [SourceKind, string][] = [['paper', 'Original research'], ['review', 'Reviews and data'], ['book', 'Textbooks'], ['web', 'Other']];

function entry(s: Source) {
  const link = linkOf(s);
  return `<li id="src-${s.id}" class="src"><span class="src-n">${SRC_NUM[s.id]}</span><div>
    <div class="src-t">${esc(s.title)}</div>
    <div class="src-a">${esc(s.authors)} (${s.year}). <i>${esc(s.where)}</i></div>
    ${s.note ? `<div class="src-why">${esc(s.note)}</div>` : ''}
    <div class="src-links">${link ? `<a href="${link}" target="_blank" rel="noopener">${s.doi ? 'doi:' + esc(s.doi) : 'Open'}</a>` : ''}${s.free && s.free !== link ? `<a href="${s.free}" target="_blank" rel="noopener">Free to read</a>` : ''}</div>
  </div></li>`;
}

let sheet: HTMLElement | null = null;
function build() {
  sheet = document.createElement('div');
  sheet.id = 'sources'; sheet.className = 'sources'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Sources');
  sheet.innerHTML = `<div class="sources-in">
    <div class="sources-top"><span class="kicker">Sources</span><button class="x" data-close-sources aria-label="Close">✕</button></div>
    <h2>Where this comes from</h2>
    <p>Everything Nexula teaches should trace back to published research. These are the papers and books behind it. The small numbers in the text point here.</p>
    <p class="src-honest"><b>Still being sourced:</b> the part descriptions and “Did you know” facts in Levels 1–3 are being checked against the literature. Until then, treat them as unreviewed.</p>
    ${KIND.map(([k, label]) => {
      const list = SOURCES.filter(s => s.kind === k); if (!list.length) return '';
      return `<div class="label">${label}</div><ol class="src-list">${list.map(entry).join('')}</ol>`;
    }).join('')}
  </div>`;
  document.body.appendChild(sheet);
  sheet.addEventListener('click', e => {
    if ((e.target as HTMLElement).closest('[data-close-sources]') || e.target === sheet) closeSources();
  });
}

export function openSources(focusId?: string) {
  if (!sheet) build();
  sheet!.classList.add('on');
  sheet!.querySelectorAll('.src.hl').forEach(el => el.classList.remove('hl'));
  const inner = sheet!.querySelector<HTMLElement>('.sources-in')!;
  if (focusId) {
    const el = sheet!.querySelector<HTMLElement>('#src-' + focusId);
    if (el) { el.classList.add('hl'); requestAnimationFrame(() => { inner.scrollTop = el.offsetTop - 80; }); }
  } else inner.scrollTop = 0;
}
export function closeSources() { sheet?.classList.remove('on'); }

// any citation marker or "Sources" link anywhere on the page
document.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  const c = t.closest<HTMLElement>('[data-src]');
  if (c) { e.preventDefault(); e.stopPropagation(); openSources(c.dataset.src); return; }
  if (t.closest('[data-sources]')) { e.preventDefault(); e.stopPropagation(); openSources(); }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSources(); });
