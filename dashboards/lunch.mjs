// Parse the district's lunch-menu PDFs (a month calendar grid per school) into JSON for canopy-school.html.
// usage: node lunch.mjs Name=<pdf url or path> [Name=...]  → JSON on stdout: {students:{Name:{"YYYY-MM-DD":"menu text"}}}
// Needs poppler's pdftotext. Cells are found by word position: weekday headers give the columns, the small
// day number at the top of each cell gives the row/date, and everything under it (until the next row) is that day's menu.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

async function pdfPath(src) {
  if (!/^https?:/.test(src)) return src;
  const r = await fetch(src);
  if (!r.ok) throw new Error(`${src}: HTTP ${r.status}`);
  const p = join(mkdtempSync(join(tmpdir(), 'lunch-')), 'menu.pdf');
  writeFileSync(p, Buffer.from(await r.arrayBuffer()));
  return p;
}

const words = (pdf) => [...execFileSync('pdftotext', ['-bbox', pdf, '-'], { maxBuffer: 1 << 26 }).toString().matchAll(
  /<page [^>]*>|<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g)]
  .reduce((pages, m) => {
    if (m[0].startsWith('<page')) pages.push([]);
    else pages.at(-1).push({ x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4], t: m[5].replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'") });
    return pages;
  }, []);

// A line that ends on a joiner or is ALL CAPS (the "NO SCHOOL ..." notices) wraps onto the next
// line of the same item; any other line break starts a new item.
const wraps = (prev, next) => /[,&/]$|\b(and|or|with|w\/|over|in)$/i.test(prev.text) || /^[a-z(]/.test(next.text)
  || (prev.text === prev.text.toUpperCase() && next.text === next.text.toUpperCase());
function cellText(ws) {
  const lines = [];
  for (const w of [...ws].sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
    const l = lines.find((l) => Math.abs(l.y - w.y0) < 3);
    if (l) l.ws.push(w); else lines.push({ y: w.y0, ws: [w] });
  }
  const ls = lines.map((l) => { const v = l.ws.sort((a, b) => a.x0 - b.x0); return { text: v.map((w) => w.t).join(' ').trim() }; })
    .filter((l) => /[A-Za-z]/.test(l.text));
  return ls.reduce((out, l, i) => out + (i === 0 ? '' : wraps(ls[i - 1], l) ? ' ' : ' · ') + l.text, '').replace(/\s+/g, ' ').trim();
}

export async function parse(src) {
  const pages = words(await pdfPath(src)), flat = pages.flat();
  const mi = flat.findIndex((w, i) => w.t === '-' && MONTHS.includes(flat[i + 1]?.t.toLowerCase()));
  const month = MONTHS.indexOf(flat[mi + 1]?.t.toLowerCase()), year = +flat.find((w) => /^20\d\d$/.test(w.t))?.t;
  if (mi < 0 || !year) throw new Error(`${src}: can't find "Menu - <Month>" and the year`);
  const head = DAYS.map((d) => flat.find((w) => w.t === d));
  if (head.some((h) => !h)) throw new Error(`${src}: weekday headers not found`);
  const cx = head.map((h) => (h.x0 + h.x1) / 2), pitch = (cx[4] - cx[0]) / 4;
  const colOf = (w) => { const c = Math.round(((w.x0 + w.x1) / 2 - cx[0]) / pitch); return c >= 0 && c <= 4 && Math.abs((w.x0 + w.x1) / 2 - cx[c]) < pitch / 2 ? c : -1; };

  const menu = {};
  for (const ws of pages) {
    // a day number sits at the top-right of its cell: a lone 1-2 digit word in the right part of a column
    const nums = ws.filter((w) => /^\d{1,2}$/.test(w.t) && +w.t >= 1 && +w.t <= 31 && colOf(w) >= 0 && w.x1 > cx[colOf(w)] + pitch * 0.2);
    for (const n of nums) {
      const c = colOf(n), below = nums.filter((m) => colOf(m) === c && m.y0 > n.y0 + 5).sort((a, b) => a.y0 - b.y0)[0];
      const cell = ws.filter((w) => w !== n && colOf(w) === c && w.y0 >= n.y0 - 2 && (!below || w.y0 < below.y0 - 2));
      const text = cellText(cell);
      if (text) menu[`${year}-${String(month + 1).padStart(2, '0')}-${String(+n.t).padStart(2, '0')}`] = text;
    }
  }
  return menu;
}

if (process.argv[1].endsWith('lunch.mjs')) {
  const students = {};
  for (const a of process.argv.slice(2)) { const i = a.indexOf('='); students[a.slice(0, i)] = await parse(a.slice(i + 1)); }
  console.log(JSON.stringify({ updated: new Date().toISOString(), students }, null, 1));
}
