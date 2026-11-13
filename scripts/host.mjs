// Prepare a self-contained folder for hosting as a claude.ai artifact:
// inline the built JS/CSS into the page, drop the html/head/body wrapper, copy assets (voice clips as packs).
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, existsSync } from 'node:fs';
const OUT = 'hosted';
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);
let html = readFileSync('dist/index.html', 'utf8');
const js = html.match(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/);
const css = html.match(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/);
let jsSrc = readFileSync('dist/' + js[1], 'utf8').replace(/<\/script/gi, '<\\/script');
const cssSrc = readFileSync('dist/' + css[1], 'utf8').replace(/url\(\.\.\/brand\//g, 'url(brand/'); // the CSS is inlined into the page, so paths are from the page
html = html.replace(js[0], '').replace(css[0], `<style>${cssSrc}</style>`);
const head = html.match(/<head>([\s\S]*)<\/head>/)[1].replace(/<meta charset[^>]*>\s*/, '').replace(/<meta name="viewport"[^>]*>\s*/, '');
const body = html.match(/<body>([\s\S]*)<\/body>/)[1];
writeFileSync(`${OUT}/index.html`, `${head.trim()}\n${body.trim()}\n<script type="module">${jsSrc}</script>\n`);
for (const d of ['models', 'textures', 'fonts', 'stations', 'sfx', 'sign', 'photo', 'postcard', 'posters', 'sachets', 'loading']) if (existsSync(`public/assets/${d}`)) cpSync(`public/assets/${d}`, `${OUT}/assets/${d}`, { recursive: true });
cpSync('public/brand', `${OUT}/brand`, { recursive: true });
const count = (p) => readdirSync(p, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(`${p}/${e.name}`) : 1), 0);
console.log('hosted/ files:', count(OUT));
