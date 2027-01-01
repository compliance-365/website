// Video sitemap for Google: one entry per watch page, with the file,
// thumbnail, title, description and duration. The .com.au site only; the
// international build has no watch pages.
import { VIDEOS, VIDEO_UPLOADED, VIDEO_DIR } from '../data/videos.js';
import { AU_ORIGIN, VARIANT } from '../data/site.js';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const secs = (iso: string) => Number((iso.match(/PT(\d+)S/) || [])[1] || 0);

export function GET() {
  const items = VARIANT === 'intl' ? [] : VIDEOS;
  const body = items.map((v) => `  <url>
    <loc>${AU_ORIGIN}/watch/${v.slug}/</loc>
    <video:video>
      <video:thumbnail_loc>${AU_ORIGIN}/${VIDEO_DIR}${v.poster}</video:thumbnail_loc>
      <video:title>${esc(v.title)}</video:title>
      <video:description>${esc(v.description)}</video:description>
      <video:content_loc>${AU_ORIGIN}/${VIDEO_DIR}${v.file}</video:content_loc>
      <video:duration>${secs(v.duration)}</video:duration>
      <video:publication_date>${VIDEO_UPLOADED}</video:publication_date>
      <video:family_friendly>yes</video:family_friendly>
    </video:video>
  </url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${body}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
