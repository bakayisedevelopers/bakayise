import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const dist = path.join(root, 'dist');
const rendererPath = path.join(root, '.ssr', 'render-static.js');
const { renderPage } = await import(pathToFileURL(rendererPath));
const routes = ['/', '/about', '/products', '/products/konnector', '/contact', '/privacy', '/terms', '/refunds', '/cookies', '/data-deletion', '/account', '/chat', '/account/subscription', '/account/subscription/checkout'];
const sourceHtml = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

for (const route of routes) {
  const { metadata, markup } = renderPage(route);
  const canonicalUrl = `https://bakayise.com${metadata.path}`;
  const html = sourceHtml
    .replace(/<title>[^<]*<\/title>/, `<title>${metadata.title}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${metadata.description}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${canonicalUrl}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${metadata.title}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${metadata.description}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="${canonicalUrl}" />`)
    .replace(/<meta name="robots" content="[^"]*"\s*\/>/, `<meta name="robots" content="${metadata.robots || 'index,follow'}" />`)
    .replace('<div id="root"></div>', `<div id="root">${markup}</div>`);
  const destination = route === '/' ? path.join(dist, 'index.html') : path.join(dist, route.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, html);
}
