import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

// Bundle the exact version used by the public site. The resulting preview is
// a single offline HTML file that can be opened directly from a file explorer.
const html = await readFile('docs/index.html','utf8');
const css = await readFile('docs/style.css','utf8');
const scene = (await readFile('docs/scene.mjs','utf8')).replace(
  'https://cdn.jsdelivr.net/npm/three@0.182.0/build/three.module.js','three');
const result = await build({
  stdin:{contents:scene,resolveDir:process.cwd(),sourcefile:'scene.mjs',loader:'js'},
  bundle:true,format:'iife',platform:'browser',target:'es2020',write:false,minify:true,legalComments:'inline',
});
const js=result.outputFiles[0].text.replaceAll('</script','<\\/script');
const output=html.replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./scene.mjs"></script>',()=>'<script>'+js+'</script>');
await mkdir('offline-preview',{recursive:true});
await writeFile('offline-preview/ZeroSixLab-Atlas.html',output);
await writeFile('offline-preview/THREE-LICENSE.txt',await readFile('node_modules/three/LICENSE'));
console.log('Offline single-file preview generated.');
