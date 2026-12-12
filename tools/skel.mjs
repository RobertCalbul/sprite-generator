#!/usr/bin/env node
// CLI del editor de esqueleto 2D: controla editor.html sin ratón.
// Abre el editor en un navegador Chromium sin ventana (Chrome, Edge, Chromium o Brave), carga el .skel.json,
// ejecuta los comandos con la API window.skel del propio editor y guarda el proyecto. Sin dependencias de npm.
// Uso: node tools/skel.mjs <proyecto.skel.json> <comando> [args] [--opciones]   ·   node tools/skel.mjs help
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EDITOR = path.resolve(HERE, '..', 'editor.html');

const HELP = `skel: controla el editor de esqueleto 2D (editor.html) desde la terminal.

  node tools/skel.mjs <proyecto.skel.json> <comando> [args] [--opciones]
  node tools/skel.mjs <proyecto.skel.json> batch <archivo.txt|->   (un comando por línea, # comenta)

Proyecto
  new [--example]                       crea el proyecto: solo el hueso root (o el personaje de ejemplo)
  info [--json]                         huesos, capas y animaciones (sin las imágenes en base64)
  get [ruta]                            JSON del proyecto sin imágenes, o una parte: get bones / get anims.walk
Huesos (pose base)
  bone add <nombre> [--parent P] [--x --y --rot --len] [--color #hex] [--dyn rigidez,amortig] [--lim min,max]
  bone set <nombre> [--parent P] [--x --y --rot --len --sx --sy] [--color #hex|off] [--dyn r,a|off] [--lim min,max|off] [--keep-images]
  bone del <nombre> [--keep-children]   borra la rama, o solo el hueso (los hijos y capas pasan al padre)
  bone rename <nombre> <nuevo>
  bone copy <nombre> [--mirror]         duplica la rama; --mirror la refleja y cambia L↔R
  chain <base> [--parent P] [--count 4] [--len 16] [--no-dyn]   cadena base1..N (cola, pelo, orejas)
  scale <factor>                        escala todo el esqueleto y los movimientos
Capas e imágenes
  import <png>... [--bone B] [--slot S] cada PNG va a la capa con su nombre (o a S); si no existe, la crea en el hueso del mismo nombre o en B
  import <personaje.svg> [--height H] [--res 2] [--no-pivots] [--no-order] [--only-matched] [--bone B]
                                        SVG completo: cada grupo/capa con nombre de capa o hueso es una parte, en su posición;
                                        marcadores pivot-<hueso> / punta-<hueso> colocan las articulaciones
  part <capa> [--ox --oy --rot --scale --px --py] [--bone B] [--blend N]
  slot <capa> [--bone B] [--hide|--show] [--rename N] | slot del <capa>
  order <c1,c2,...>                     orden base de dibujo, de atrás hacia delante
  fuse <capaA> <capaB> | unfuse <capa>  malla de 2 huesos para codos y rodillas
Animaciones
  anim list | anim add <n> [--fps 12 --frames 12 --loop|--no-loop --from otra] | anim set <n> [...] | anim del <n> | anim rename <a> <b>
  key <anim> <frame> <hueso> [--rot --x --y --sx --sy] [--ease spline|smooth|linear|step] [--limit]
  pose <anim> <frame> '<json>'          varias keys: '{"torso":{"rot":5},"head":{"rot":-3}}'
  key del <anim> <frame> [hueso]
  copypose <anim> <frame> <animDestino> <frameDestino> [--mirror]
  attach <anim> <frame> <hueso> <padre|none>   enganche: desde ese frame el hueso sigue a otro padre
  vis <anim> <frame> <capa> on|off      visibilidad desde ese frame
  zorder <anim> <frame> <c1,c2,...>     orden Z desde ese frame (de atrás hacia delante)
Ver y exportar
  render <salida.png> [--anim A --frame F] [--scale 2] [--labels] [--no-bones] [--no-bg]   sin --anim: pose base
  sheet <anim> <salida.png> [--scale 1] [--step 1] [--cols 8]   todos los frames en una cuadrícula
  export spritekit|atlas|spine <carpeta> [--anims a,b] [--scale 1] [--pixel] [--name personaje] [--exclude capa1,capa2]
Avanzado
  eval '<js>'                           ejecuta JS en el editor (skel, P, bone(), setKeyVals()…); devuelve JSON
  --dry-run                             no guarda el proyecto
Variables: SKEL_BROWSER=/ruta/al/navegador, SKEL_TIMEOUT=segundos (por defecto 120).`;

// ---------- argumentos ----------
function parseArgs(list) {
  const pos = [], opt = {};
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split(/=(.*)/s);
      if (v !== undefined) opt[k] = v;
      else if (i + 1 < list.length && !list[i + 1].startsWith('--') && !BOOL.has(k)) opt[k] = list[++i];
      else opt[k] = true;
    } else pos.push(a);
  }
  return { pos, opt };
}
const BOOL = new Set(['example', 'json', 'keep-children', 'keep-images', 'mirror', 'no-dyn', 'hide', 'show', 'loop', 'no-loop',
  'limit', 'labels', 'no-bones', 'no-bg', 'pixel', 'dry-run']);
const num = (v, name) => { if (v === undefined) return undefined; const n = Number(v); if (Number.isNaN(n)) throw new Error(`--${name} no es un número: ${v}`); return n; };
const pair = (v, a, b) => { if (v === undefined) return undefined; if (v === 'off') return null; const [x, y] = String(v).split(',').map(Number); return { [a]: x, [b]: y }; };
const list = v => v === undefined ? undefined : String(v).split(',').map(s => s.trim()).filter(Boolean);
function splitLine(line) { // separa respetando comillas simples y dobles
  const out = []; let cur = '', q = null, has = false;
  for (const ch of line) {
    if (q) { if (ch === q) q = null; else cur += ch; }
    else if (ch === '"' || ch === "'") { q = ch; has = true; }
    else if (/\s/.test(ch)) { if (cur || has) out.push(cur); cur = ''; has = false; }
    else cur += ch;
  }
  if (cur || has) out.push(cur);
  return out;
}

// ---------- navegador (CDP por tubería, sin puertos) ----------
function findBrowser() {
  const c = [process.env.SKEL_BROWSER,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary'];
  try { for (const d of fs.readdirSync('/opt/pw-browsers')) if (d.startsWith('chromium')) c.push(`/opt/pw-browsers/${d}/chrome-linux/chrome`, `/opt/pw-browsers/${d}/chrome-linux64/chrome`); } catch {}
  for (const d of (process.env.PATH || '').split(path.delimiter))
    for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'chrome']) c.push(path.join(d, n));
  for (const p of c) if (p && fs.existsSync(p)) return p;
  throw new Error('No encontré Chrome, Edge, Chromium ni Brave. Instala uno o indica la ruta con SKEL_BROWSER=/ruta/al/navegador.');
}

async function openEditor() {
  const exe = findBrowser();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'skel-'));
  const args = ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--disable-background-networking', '--mute-audio', 'about:blank'];
  if (process.platform === 'linux') args.push('--no-sandbox');
  const proc = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  let stderr = ''; proc.stderr.on('data', d => { stderr += d; if (stderr.length > 4000) stderr = stderr.slice(-4000); });
  const out = proc.stdio[3], inp = proc.stdio[4];
  let id = 0, buf = Buffer.alloc(0); const waiting = new Map();
  inp.on('data', d => {
    buf = Buffer.concat([buf, d]); let i;
    while ((i = buf.indexOf(0)) >= 0) {
      const msg = JSON.parse(buf.subarray(0, i).toString()); buf = buf.subarray(i + 1);
      const w = waiting.get(msg.id); if (w) { waiting.delete(msg.id); msg.error ? w.rej(new Error(msg.error.message)) : w.res(msg.result); }
    }
  });
  const exited = new Promise(r => proc.on('exit', r));
  exited.then(() => { for (const w of waiting.values()) w.rej(new Error('El navegador se cerró.\n' + stderr)); waiting.clear(); });
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const m = { id: ++id, method, params }; if (sessionId) m.sessionId = sessionId;
    waiting.set(m.id, { res, rej }); out.write(JSON.stringify(m) + '\0');
  });
  const close = async () => { try { await Promise.race([send('Browser.close'), new Promise(r => setTimeout(r, 2000))]); } catch {} proc.kill(); await Promise.race([exited, new Promise(r => setTimeout(r, 2000))]); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} };
  try {
    const { targetId } = await send('Target.createTarget', { url: pathToFileURL(EDITOR).href + '?api' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const evaluate = async expr => {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) { const e = r.exceptionDetails; throw new Error((e.exception && (e.exception.description || e.exception.value)) || e.text); }
      return r.result.value;
    };
    for (let i = 0; ; i++) { // espera a que el editor cargue
      try { if (await evaluate('!!(window.skel&&skel.ready)')) break; } catch {}
      if (i > 150) throw new Error('El editor no cargó: ' + EDITOR);
      await new Promise(r => setTimeout(r, 100));
    }
    return { evaluate, close };
  } catch (e) { await close(); throw e; }
}

// ---------- comandos ----------
const J = v => JSON.stringify(v);
const call = (fn, ...a) => `skel.${fn}(${a.map(J).join(',')})`;
function writeFileAtomic(file, data) { const tmp = file + '.tmp-' + process.pid; fs.writeFileSync(tmp, data); fs.renameSync(tmp, file); }
function dataUrlToFile(url, file) { fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); }

function printInfo(d) {
  const lines = ['Huesos:'];
  const kids = p => d.bones.filter(b => (b.parent || null) === p);
  const walk = (p, depth) => { for (const b of kids(p)) {
    const extra = [`x=${b.x} y=${b.y} rot=${b.rot} len=${b.len}`]; if (b.dyn) extra.push(`inercia ${b.dyn.stiff},${b.dyn.damp}`); if (b.lim) extra.push(`giro ${b.lim.min}..${b.lim.max}`); if (b.color) extra.push(b.color);
    lines.push('  ' + '  '.repeat(depth) + b.name + '  (' + extra.join(', ') + ')'); walk(b.name, depth + 1); } };
  walk(null, 0);
  lines.push('Capas (de atrás hacia delante):');
  for (const s of d.slots) lines.push(`  ${s.name}  hueso=${s.bone}  ${s.part ? `imagen ${s.size ? s.size.join('×') : '?'}` : '(vacía)'}${s.mesh ? ` malla con ${s.mesh}` : ''}${s.hidden ? '  oculta' : ''}`);
  lines.push('Animaciones:');
  for (const [n, a] of Object.entries(d.anims)) {
    lines.push(`  ${n}: ${a.frames} frames a ${a.fps} fps${a.loop ? ', en bucle' : ''}`);
    for (const [b, ts] of Object.entries(a.keys)) lines.push(`    ${b}: keys en ${ts.join(' ')}`);
    if (a.parents.length) lines.push('    enganches: ' + a.parents.map(p => `f${p.t} ${p.bone}→${p.parent || 'none'}`).join(', '));
    if (a.vis.length) lines.push('    visibilidad: ' + a.vis.map(v => `f${v.t} ${v.slot} ${v.on ? 'on' : 'off'}`).join(', '));
    if (a.draw.length) lines.push('    orden Z en frames: ' + a.draw.join(' '));
  }
  return lines.join('\n');
}

// Devuelve { expr, after(result) } para un comando.
function command(argv) {
  const { pos, opt } = parseArgs(argv);
  const [cmd, ...a] = pos;
  const boneOpts = () => {
    const o = {}; for (const k of ['x', 'y', 'rot', 'len', 'sx', 'sy']) if (opt[k] !== undefined) o[k] = num(opt[k], k);
    if (opt.parent !== undefined) o.parent = opt.parent;
    if (opt.color !== undefined) o.color = opt.color === 'off' ? null : opt.color;
    if (opt.dyn !== undefined) o.dyn = opt.dyn === true ? { stiff: 0.4, damp: 0.35 } : pair(opt.dyn, 'stiff', 'damp');
    if (opt.lim !== undefined) o.lim = pair(opt.lim, 'min', 'max');
    if (opt['keep-images']) o.keepImages = true;
    return o;
  };
  const animOpts = () => { const o = {}; if (opt.fps !== undefined) o.fps = num(opt.fps, 'fps'); if (opt.frames !== undefined) o.frames = num(opt.frames, 'frames');
    if (opt.loop) o.loop = true; if (opt['no-loop']) o.loop = false; if (opt.from) o.from = opt.from; return o; };
  const need = (n, uso) => { if (a.length < n) throw new Error('Uso: ' + uso); };
  const show = r => typeof r === 'string' ? r : J(r, null, 1);
  switch (cmd) {
    case 'info': return { expr: call('info'), after: r => opt.json ? JSON.stringify(r, null, 1) : printInfo(r) };
    case 'get': return { expr: call('get', a[0]), after: r => JSON.stringify(r, null, 1) };
    case 'bone': {
      const sub = a[0];
      if (sub === 'add') { need(2, 'bone add <nombre> [--parent P]'); return { expr: call('addBone', a[1], boneOpts()), after: r => `hueso ${r.name} (padre ${r.parent})` }; }
      if (sub === 'set') { need(2, 'bone set <nombre> [...]'); return { expr: call('setBone', a[1], boneOpts()), after: show }; }
      if (sub === 'del') { need(2, 'bone del <nombre> [--keep-children]'); return { expr: call('delBone', a[1], { keepChildren: !!opt['keep-children'] }), after: show }; }
      if (sub === 'rename') { need(3, 'bone rename <nombre> <nuevo>'); return { expr: call('renameBone', a[1], a[2]), after: r => 'renombrado a ' + r }; }
      if (sub === 'copy') { need(2, 'bone copy <nombre> [--mirror]'); return { expr: call('copyBone', a[1], { mirror: !!opt.mirror }), after: r => Object.entries(r).map(([k, v]) => `${k} → ${v}`).join('\n') }; }
      throw new Error('Uso: bone add|set|del|rename|copy …');
    }
    case 'chain': need(1, 'chain <base> [--parent P] [--count N] [--len L] [--no-dyn]');
      return { expr: call('chain', a[0], { parent: opt.parent, count: num(opt.count, 'count'), len: num(opt.len, 'len'), dyn: !opt['no-dyn'] }), after: r => 'cadena: ' + r.join(' → ') };
    case 'scale': need(1, 'scale <factor>'); return { expr: call('scaleSkeleton', num(a[0], 'factor')), after: show };
    case 'import': {
      need(1, 'import <png>... [--bone B] [--slot S]  |  import <personaje.svg> [--height H] [--res 2] [--no-pivots] [--no-order] [--only-matched] [--bone B]');
      if (a.length === 1 && /\.svg$/i.test(a[0])) {
        const o = { height: num(opt.height, 'height'), res: num(opt.res, 'res'), pivots: !opt['no-pivots'], order: !opt['no-order'], onlyMatched: !!opt['only-matched'], bone: opt.bone };
        return { expr: call('importSvg', fs.readFileSync(a[0], 'utf8'), o), after: r => r.join('\n') };
      }
      const items = a.map(f => { const b = fs.readFileSync(f); return [path.basename(f).replace(/\.[^.]+$/, ''), 'data:image/png;base64,' + b.toString('base64')]; });
      if (opt.slot && items.length > 1) throw new Error('--slot solo con un PNG');
      const o = { bone: opt.bone, slot: opt.slot };
      return { expr: `(async()=>{const r=[];for(const[n,u]of ${J(items)})r.push(await skel.importPng(n,u,${J(o)}));return r})()`, after: r => r.join('\n') };
    }
    case 'part': { need(1, 'part <capa> [--ox --oy --rot --scale --px --py --bone B --blend N]');
      const o = {}; for (const k of ['ox', 'oy', 'rot', 'scale', 'px', 'py', 'blend']) if (opt[k] !== undefined) o[k] = num(opt[k], k); if (opt.bone) o.bone = opt.bone;
      return { expr: call('setPart', a[0], o), after: r => J(r.part) }; }
    case 'slot': {
      if (a[0] === 'del') { need(2, 'slot del <capa>'); return { expr: call('delSlot', a[1]), after: show }; }
      need(1, 'slot <capa> [--bone B] [--hide|--show] [--rename N]');
      const o = {}; if (opt.bone) o.bone = opt.bone; if (opt.hide) o.hidden = true; if (opt.show) o.hidden = false; if (opt.rename) o.rename = opt.rename;
      return { expr: call('setSlot', a[0], o), after: show };
    }
    case 'order': need(1, 'order <c1,c2,...>'); return { expr: call('order', list(a[0])), after: r => r.join(' < ') };
    case 'fuse': need(2, 'fuse <capaA> <capaB>'); return { expr: call('fuse', a[0], a[1]), after: r => 'malla: ' + r };
    case 'unfuse': need(1, 'unfuse <capa>'); return { expr: call('unfuse', a[0]), after: show };
    case 'anim': {
      const sub = a[0];
      if (!sub || sub === 'list') return { expr: call('anims'), after: r => Object.entries(r).map(([n, x]) => `${n}: ${x.frames} frames a ${x.fps} fps${x.loop ? ', en bucle' : ''}`).join('\n') || '(sin animaciones)' };
      if (sub === 'add') { need(2, 'anim add <nombre> [--fps --frames --loop|--no-loop --from otra]'); return { expr: call('addAnim', a[1], animOpts()), after: show }; }
      if (sub === 'set') { need(2, 'anim set <nombre> [--fps --frames --loop|--no-loop]'); return { expr: call('setAnim', a[1], animOpts()), after: show }; }
      if (sub === 'del') { need(2, 'anim del <nombre>'); return { expr: call('delAnim', a[1]), after: show }; }
      if (sub === 'rename') { need(3, 'anim rename <nombre> <nuevo>'); return { expr: call('renameAnim', a[1], a[2]), after: show }; }
      throw new Error('Uso: anim list|add|set|del|rename …');
    }
    case 'key': {
      if (a[0] === 'del') { need(3, 'key del <anim> <frame> [hueso]'); return { expr: call('delKey', a[1], num(a[2], 'frame'), a[3]), after: () => 'key borrada' }; }
      need(3, 'key <anim> <frame> <hueso> [--rot --x --y --sx --sy --ease --limit]');
      const o = {}; for (const k of ['rot', 'x', 'y', 'sx', 'sy']) if (opt[k] !== undefined) o[k] = num(opt[k], k); if (opt.ease) o.ease = opt.ease; if (opt.limit) o.limit = true;
      return { expr: call('key', a[0], num(a[1], 'frame'), a[2], o), after: show };
    }
    case 'pose': need(3, `pose <anim> <frame> '{"hueso":{"rot":5}}'`);
      return { expr: call('pose', a[0], num(a[1], 'frame'), JSON.parse(a[2]), opt.limit ? { limit: true } : {}), after: r => Object.keys(r).length + ' keys' };
    case 'copypose': need(4, 'copypose <anim> <frame> <animDestino> <frameDestino> [--mirror]');
      return { expr: call('copyPose', a[0], num(a[1], 'frame'), a[2], num(a[3], 'frame'), { mirror: !!opt.mirror }), after: () => 'pose copiada' };
    case 'attach': need(4, 'attach <anim> <frame> <hueso> <padre|none>');
      return { expr: call('attach', a[0], num(a[1], 'frame'), a[2], a[3] === 'none' ? null : a[3]), after: show };
    case 'vis': need(4, 'vis <anim> <frame> <capa> on|off'); return { expr: call('vis', a[0], num(a[1], 'frame'), a[2], a[3] === 'on'), after: show };
    case 'zorder': need(3, 'zorder <anim> <frame> <c1,c2,...>'); return { expr: call('drawOrder', a[0], num(a[1], 'frame'), list(a[2])), after: () => 'orden Z guardado' };
    case 'render': { need(1, 'render <salida.png> [--anim A --frame F --scale 2]');
      const o = { scale: num(opt.scale, 'scale'), labels: !!opt.labels, bones: !opt['no-bones'], bg: opt['no-bg'] ? false : undefined };
      if (opt.anim) { o.anim = opt.anim; o.frame = num(opt.frame ?? 0, 'frame'); }
      return { expr: call('render', o), readOnly: true, after: r => { dataUrlToFile(r, a[0]); return a[0]; } }; }
    case 'sheet': need(2, 'sheet <anim> <salida.png> [--scale 1 --step 1 --cols 8]');
      return { expr: call('sheet', a[0], { scale: num(opt.scale, 'scale'), step: num(opt.step, 'step'), cols: num(opt.cols, 'cols') }), readOnly: true, after: r => { dataUrlToFile(r, a[1]); return a[1]; } };
    case 'export': { need(2, 'export spritekit|atlas|spine <carpeta> [--anims a,b --scale --pixel --name --exclude]');
      const o = { anims: list(opt.anims), scale: num(opt.scale, 'scale'), pixel: !!opt.pixel, name: opt.name, exclude: list(opt.exclude) };
      return { expr: call('export', a[0], o), readOnly: true, after: files => {
        for (const f of files) { const p = path.join(a[1], f.name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(f.b64, 'base64')); }
        return `${files.length} archivos en ${a[1]}`; } }; }
    case 'eval': { need(1, `eval '<js>'`); const code = a.join(' '); return { expr: /\breturn\b|;/.test(code) ? `(async()=>{${code}})()` : `(async()=>(${code}))()`, after: r => r === undefined ? 'ok' : (typeof r === 'string' ? r : JSON.stringify(r, null, 1)) }; }
    default: throw new Error(`Comando desconocido: ${cmd}. Mira: node tools/skel.mjs help`);
  }
}

// ---------- principal ----------
const T0 = Date.now(), dbg = m => process.env.SKEL_DEBUG && console.error(`[${Date.now() - T0} ms] ${m}`);
async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || ['help', '-h', '--help'].includes(argv[0])) { console.log(HELP); return; }
  const [projFile, ...rest] = argv;
  if (!rest.length) throw new Error('Falta el comando. Mira: node tools/skel.mjs help');
  const dry = rest.includes('--dry-run');
  let cmds;
  if (rest[0] === 'batch') {
    const src = !rest[1] || rest[1] === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(rest[1], 'utf8');
    cmds = src.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(splitLine);
  } else cmds = [rest.filter(x => x !== '--dry-run')];
  const isNew = cmds[0][0] === 'new';
  if (!isNew && !fs.existsSync(projFile)) throw new Error(`No existe ${projFile}. Créalo con: node tools/skel.mjs ${projFile} new`);

  const timeout = setTimeout(() => { console.error('Tiempo agotado (SKEL_TIMEOUT).'); process.exit(2); }, (Number(process.env.SKEL_TIMEOUT) || 120) * 1000);
  dbg('abriendo navegador'); const ed = await openEditor(); dbg('editor listo');
  try {
    if (!isNew) await ed.evaluate(`skel.load(${J(fs.readFileSync(projFile, 'utf8'))})`);
    const before = isNew ? null : await ed.evaluate('skel.save()');
    for (const c of cmds) {
      let out;
      if (c[0] === 'new') { const { opt } = parseArgs(c.slice(1)); out = await ed.evaluate(opt.example ? 'skel.example()' : 'skel.empty()'); out = `proyecto nuevo: ${out.bones} hueso(s), ${out.slots} capa(s), animaciones: ${out.anims.join(', ') || 'ninguna'}`; }
      else { const { expr, after } = command(c); out = after(await ed.evaluate(expr)); }
      if (cmds.length > 1) console.log('> ' + c.join(' '));
      if (out !== undefined && out !== '') console.log(out);
    }
    const now = await ed.evaluate('skel.save()');
    if (!dry && now !== before) { writeFileAtomic(projFile, now); console.error(`(guardado ${projFile})`); }
  } finally { clearTimeout(timeout); dbg('cerrando'); await ed.close(); dbg('cerrado'); }
}
main().catch(e => { const m = String(e && e.message || e); console.error('Error: ' + (process.env.SKEL_DEBUG ? m : m.split('\n')[0].replace(/^Error: /, ''))); process.exit(1); });
