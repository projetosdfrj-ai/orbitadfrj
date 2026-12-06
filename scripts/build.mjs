import {build} from 'esbuild';
import {rm} from 'node:fs/promises';
await rm('web/assets',{recursive:true,force:true});
await build({entryPoints:['src/main.tsx'],outdir:'web/assets',bundle:true,minify:true,format:'esm',target:['es2022'],jsx:'automatic',splitting:true,chunkNames:'chunk-[hash]',define:{'process.env.NODE_ENV':'"production"'},external:['/fonts/*'],legalComments:'external'});
console.log('Interface compilada em web/assets. Sem chamadas a CDN.');
