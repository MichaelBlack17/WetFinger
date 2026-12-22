import {appendFile,readFile} from 'node:fs/promises'
import releases from '../src/releases.json' with {type:'json'}
import pkg from '../package.json' with {type:'json'}

if(releases[0].version!==pkg.version||releases.some(r=>!r.ru||!r.en)){
  throw Error('Обновите src/releases.json перед сборкой')
}
// Embed the notes in the exact worker being installed, even when offline.
const path='dist/sw.js'
if(!(await readFile(path,'utf8')).includes('SKIP_WAITING'))throw Error('Missing update message handler')
await appendFile(path,'\nself.addEventListener("message",e=>{if(e.data?.type==="WF_RELEASE")e.source?.postMessage({type:"WF_RELEASE",release:'+JSON.stringify(releases[0])+'})});\n')
