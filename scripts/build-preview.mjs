import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Script } from 'node:vm';

const publicDir = new URL('../public/',import.meta.url);
const readPublic = name => readFile(new URL(name,publicDir),'utf8');
const modules = ['data.js','domain.js','records.js','qr.js','club.js','servicios.js','administracion.js','operacion.js','platform.js','treasury.js','ui.js','extras.js','servicios-ui.js','administracion-ui.js','operacion-ui.js','views.js','app.js'];
const source = (await Promise.all(modules.map(readPublic))).map(text => text
  .replace(/^import\s*\{[^}]+\}\s*from\s*'\.\/[^']+';\s*/gm,'')
  .replace(/^import\s+\*\s+as\s+\w+\s+from\s*'\.\/[^']+';\s*/gm,'')
  .replace(/^export (?=const |function )/gm,'')
  .replace(/^export \{[^}]*\};?[ \t]*$/gm,'')
).join('\n');
const script = '"use strict";\n(() => {\n'+source+'\n})();';
new Script(script);
const dataUrl = async path => 'data:image/png;base64,'+(await readFile(new URL(path,publicDir))).toString('base64');
const styles = await readPublic("styles.css");
const html = (await readPublic('index.html'))
  .replace('<html lang="es-AR">','<html lang="es-AR" data-portable="true">')
  .replace(/^<link rel="(manifest|apple-touch-icon)"[^>]*>\n/gm,'')
  .replace('./assets/icon-192.png',await dataUrl('assets/icon-192.png'))
  .replace('./assets/escudo-ccba.png',await dataUrl('assets/escudo-ccba.png'))
  .replace('<link rel="stylesheet" href="./styles.css">',()=>'<style>\n'+styles+'\n</style>')
  .replace('<script type="module" src="./app.js"></script>',()=>'<script>\n'+script+'\n</script>');
await writeFile(resolve(process.argv[2] || 'Club_Ciudad_Demo.html'),html);
