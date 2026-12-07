import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const file = (name) => new URL(name, root);
const text = async (name) => (await readFile(file(name), 'utf8')).replace(/\r\n/g, '\n');
let html = await text('index.html');

function replaceOnce(marker, replacement) {
  const start = html.indexOf(marker);
  if (start < 0 || start !== html.lastIndexOf(marker)) {
    throw new Error(`Expected one HTML entry: ${marker}`);
  }
  html = html.slice(0, start) + replacement + html.slice(start + marker.length);
}

const css = await text('style.css');
replaceOnce('<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`);

const scripts = [];
for (const name of ['vendor/three.min.js', 'scenery.js', 'tree.js']) {
  replaceOnce(`<script defer src="${name}"></script>`, '');
  const code = (await text(name)).replace(/<\/script/gi, '<\\/script');
  scripts.push(`<script>\n${code}\n</script>`);
}
// Inline classic scripts execute immediately. Place them after the scene and audio elements.
replaceOnce('</body>', scripts.join('\n') + '\n</body>');
const audio = await readFile(file('audio/bgm.mp3'));
replaceOnce('src="audio/bgm.mp3"', `src="data:audio/mpeg;base64,${audio.toString('base64')}"`);
// The public page retains its sharing image. A local HTML file needs no remote preview.
html = html.replace(/^<meta property="og:image"[^>]*>\s*$/m, '');
await mkdir(file('dist/'), { recursive: true });
await writeFile(file('dist/Merry Christmas.html'), html, 'utf8');
console.log('Built dist/Merry Christmas.html');
