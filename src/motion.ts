/* ============================================================
   Órbita: movimento (GSAP + ScrollTrigger + Lenis)
   Camada desacoplada do React: um MutationObserver percebe o que a
   interface monta (login, hub, cards, modais, toasts) e anima.
   Nunca troca texto controlado pelo React; so transform/opacidade.
   Com prefers-reduced-motion, nada aqui roda (o tema continua funcionando).
   ============================================================ */
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
// alvos opcionais (faixa do perfil, arte de card sem imagem) podem nao existir: sem aviso no console
gsap.config({nullTargetWarn: false});

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const BRAND = ['#cc00f4', '#a91df6', '#7f41f8', '#4672fc', '#1e95ff', '#00ff97'];
let lenis: Lenis | null = null;

/* ---------------- tema ---------------- */
export function currentTheme() { return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; }
export function toggleTheme(origin?: {x: number; y: number}) {
  const root = document.documentElement;
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  const apply = () => {
    root.dataset.theme = next;
    try { localStorage.setItem('orbita-tema', next); } catch {}
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0f1024' : '#eceef4');
  };
  const vt = (document as any).startViewTransition;
  if (!REDUCED && typeof vt === 'function' && origin) {
    // revelacao circular a partir do botao
    const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y));
    const t = vt.call(document, apply);
    t.ready.then(() => root.animate(
      {clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`]},
      {duration: 850, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)'} as any
    )).catch(() => {});
  } else {
    root.classList.add('theme-anim');
    apply();
    setTimeout(() => root.classList.remove('theme-anim'), 600);
  }
  return next;
}

/* ---------------- rolagem ---------------- */
export function scrollToTarget(selector: string) {
  const el = document.querySelector(selector) as HTMLElement | null;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, {offset: -90, duration: 1.4});
  else el.scrollIntoView({behavior: REDUCED ? 'auto' : 'smooth'});
}

/* ---------------- boot ---------------- */
let started = false;
export function initMotion() {
  if (started) return; started = true;
  const root = document.documentElement;
  const loader = document.getElementById('loader');
  if (REDUCED) { loader?.remove(); return; }
  root.classList.add('fx');

  setupLenis();
  setupAmbient();
  setupProgressAndHeader();
  if (FINE) { setupCursor(); setupMagnetic(); setupTilt(); }
  setupClickFx();
  gsap.ticker.add(trackModals);

  const loaderDone = runLoader(loader);
  const pending: Element[] = [];
  let ready = false;
  const observer = new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'characterData') { onTextChange(m.target as Text); continue; }
      m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (ready) enhance(n as Element); else pending.push(n as Element); } });
      if (m.addedNodes.length === 1 && m.addedNodes[0].nodeType === 3) onTextChange(m.addedNodes[0] as Text);
      if (ready) m.removedNodes.forEach(n => { if (n.nodeType === 1) all(n as Element, '.overlay').forEach(o => { if (!o.classList.contains('fx-ghost')) ghostOut(o as HTMLElement); }); });
    }
    sweep();
    syncLenisLock();
  });
  observer.observe(document.getElementById('root')!, {childList: true, subtree: true, characterData: true, characterDataOldValue: true});
  loaderDone.then(() => { ready = true; firstPass = true; enhance(document.getElementById('root')!); firstPass = false; pending.length = 0; });

  // a altura da pagina muda quando os cards chegam: o ScrollTrigger precisa remedir
  let t: any;
  new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 120); }).observe(document.getElementById('root')!);
}

function setupLenis() {
  lenis = new Lenis({
    lerp: 0.085, wheelMultiplier: 0.95, smoothWheel: true,
    prevent: node => !!node.classList && (node.classList.contains('overlay') || node.classList.contains('sidebar') || node.classList.contains('modal')),
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis!.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
function syncLenisLock() {
  if (!lenis) return;
  const open = !!document.querySelector('#root .overlay') || !!document.querySelector('.sidebar.open');
  if (open && !lenis.isStopped) lenis.stop();
  if (!open && lenis.isStopped) lenis.start();
}

/* ---------------- loader ---------------- */
function runLoader(loader: HTMLElement | null): Promise<void> {
  if (!loader) return Promise.resolve();
  loader.style.animation = 'none'; // o JS assumiu: desliga o fallback de CSS
  const bar = loader.querySelector('.loader__bar i') as HTMLElement;
  const prog = {v: 0};
  const paint = () => { bar.style.width = (prog.v * 100).toFixed(1) + '%'; };
  const appReady = new Promise<void>(resolve => {
    const ok = () => document.querySelector('.auth-panel, .shell');
    if (ok()) return resolve();
    const mo = new MutationObserver(() => { if (ok()) { mo.disconnect(); resolve(); } });
    mo.observe(document.getElementById('root')!, {childList: true, subtree: true});
  });
  const tasks = [document.fonts ? document.fonts.ready.then(() => {}) : Promise.resolve(), appReady];
  let done = 0;
  tasks.forEach(task => task.then(() => { done++; gsap.to(prog, {v: done / tasks.length * .9, duration: .45, ease: 'power2.out', onUpdate: paint}); }));
  const minimum = new Promise(r => setTimeout(r, 700));   // sem piscada em conexao rapida
  const ceiling = new Promise(r => setTimeout(r, 6000));  // rede ruim nao prende ninguem
  return new Promise(resolve => {
    Promise.race([Promise.all([...tasks, minimum]), ceiling]).then(() => {
      gsap.timeline()
        .to(prog, {v: 1, duration: .3, ease: 'power2.out', onUpdate: paint})
        .to('.loader__mark, .loader__bar', {opacity: 0, scale: .9, duration: .3, ease: 'power2.in'})
        .to(loader, {yPercent: -100, duration: .9, ease: 'expo.inOut', onComplete: () => { loader.remove(); ScrollTrigger.refresh(); }}, '-=.1')
        .add(() => resolve(), '-=.6');
    });
  });
}

/* ---------------- camada ambiente ---------------- */
function setupAmbient() {
  const amb = document.createElement('div');
  amb.className = 'fx-ambient';
  amb.setAttribute('aria-hidden', 'true');
  amb.innerHTML = '<i></i><i></i><i></i>';
  document.body.prepend(amb);
  const blobs = Array.from(amb.children) as HTMLElement[];
  const start = [[.12, .18], [.88, .28], [.62, .92]];
  blobs.forEach((b, i) => {
    gsap.set(b, {xPercent: -50, yPercent: -50, x: innerWidth * start[i][0], y: innerHeight * start[i][1]});
    const drift = () => gsap.to(b, {
      x: gsap.utils.random(innerWidth * .05, innerWidth * .95), y: gsap.utils.random(innerHeight * .05, innerHeight * .95),
      scale: gsap.utils.random(.75, 1.3), duration: gsap.utils.random(14, 24), ease: 'sine.inOut', onComplete: drift,
    });
    drift();
  });
}

function setupProgressAndHeader() {
  const bar = document.createElement('div');
  bar.className = 'fx-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  const setBar = gsap.quickSetter(bar, 'scaleX');
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: self => {
      setBar(self.progress);
      const header = document.querySelector('.shell header');
      if (!header) return;
      const y = self.scroll();
      header.classList.toggle('is-stuck', y > 8);
      header.classList.toggle('is-hidden', self.direction === 1 && y > 320 && !document.querySelector('.overlay'));
    },
  });
}

/* ---------------- cursor ---------------- */
function setupCursor() {
  // a seta e o cursor nativo (CSS); aqui fica so o anel que acende sobre o que e clicavel
  const ring = document.createElement('div'); ring.className = 'fx-cursor fx-cursor--ring';
  ring.setAttribute('aria-hidden', 'true'); document.body.appendChild(ring);
  gsap.set(ring, {scale: .4, opacity: 0});
  const rx = gsap.quickTo(ring, 'x', {duration: .35, ease: 'power3'}), ry = gsap.quickTo(ring, 'y', {duration: .35, ease: 'power3'});
  const html = document.documentElement;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    html.classList.add('cursor-on');
    rx(e.clientX + 6); ry(e.clientY + 8);
  }, {passive: true});
  html.addEventListener('mouseleave', () => html.classList.remove('cursor-on'));
  let hovering = false;
  addEventListener('pointerover', e => {
    const hit = !!(e.target as Element).closest?.('button:not(:disabled),a,select,label,summary,.card-art');
    if (hit === hovering) return;
    hovering = hit;
    gsap.to(ring, {scale: hit ? 1 : .4, opacity: hit ? 1 : 0, duration: .4, ease: hit ? 'back.out(2)' : 'power2.in'});
  });
  addEventListener('pointerdown', () => gsap.to(ring, {scale: hovering ? .7 : .4, duration: .15}));
  addEventListener('pointerup', () => gsap.to(ring, {scale: hovering ? 1 : .4, duration: .6, ease: 'elastic.out(1,.4)'}));
}

/* ---------------- botoes magneticos ---------------- */
function setupMagnetic() {
  let current: HTMLElement | null = null;
  const release = (el: HTMLElement) => gsap.to(el, {x: 0, y: 0, duration: .8, ease: 'elastic.out(1,.4)'});
  addEventListener('pointermove', e => {
    const el = (e.target as Element).closest?.('.primary,.theme-toggle,.hero button,.side-note button') as HTMLElement | null;
    if (current && current !== el) { release(current); current = null; }
    if (!el || (el as HTMLButtonElement).disabled) return;
    current = el;
    const r = el.getBoundingClientRect();
    gsap.to(el, {x: (e.clientX - r.left - r.width / 2) * .28, y: (e.clientY - r.top - r.height / 2) * .38, duration: .4, ease: 'power3.out'});
  }, {passive: true});
}

/* ---------------- cards em 3D ---------------- */
function setupTilt() {
  let current: HTMLElement | null = null;
  const reset = (card: HTMLElement) => {
    gsap.to(card, {rotateX: 0, rotateY: 0, duration: .9, ease: 'elastic.out(1,.5)'});
    gsap.to(card.querySelectorAll('.card-art > div, .card-art > .idea-cover'), {x: 0, y: 0, duration: .9, ease: 'power3.out'});
  };
  addEventListener('pointermove', e => {
    const card = (e.target as Element).closest?.('.card, .stat') as HTMLElement | null;
    if (current && current !== card) { reset(current); current = null; }
    if (!card) return;
    current = card;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
    const k = card.classList.contains('stat') ? 10 : 7;
    gsap.to(card, {rotateY: px * k, rotateX: -py * k, transformPerspective: 900, duration: .5, ease: 'power2.out'});
    card.style.setProperty('--gx', ((px + .5) * 100).toFixed(1) + '%');
    card.style.setProperty('--gy', ((py + .5) * 100).toFixed(1) + '%');
    gsap.to(card.querySelectorAll('.card-art > div'), {x: px * 18, y: py * 14, duration: .6, ease: 'power2.out'});
    gsap.to(card.querySelectorAll('.card-art > .idea-cover'), {x: px * -10, y: py * -8, scale: 1.06, duration: .6, ease: 'power2.out'});
  }, {passive: true});
}

/* ---------------- micro-interacoes de clique ---------------- */
function burst(x: number, y: number, colors = BRAND, count = 12) {
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.className = 'fx-burst';
    p.style.background = colors[i % colors.length];
    document.body.appendChild(p);
    const a = (Math.PI * 2 * i) / count + gsap.utils.random(-.2, .2), d = gsap.utils.random(26, 58);
    gsap.fromTo(p, {x, y, scale: 1, opacity: 1}, {
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scale: 0, opacity: 0,
      duration: gsap.utils.random(.55, .85), ease: 'power3.out', onComplete: () => p.remove(),
    });
  }
}
function setupClickFx() {
  addEventListener('click', e => {
    const t = e.target as Element;
    const pop = t.closest?.('.save,.social-buttons button,.stars button,.collaboration>button,.nav,.tabs button,.moment-filters button,.secondary') as HTMLElement | null;
    if (!pop) return;
    const icon = pop.querySelector('svg') || pop;
    gsap.fromTo(icon, {scale: .6, rotate: pop.classList.contains('nav') ? -25 : 0}, {scale: 1, rotate: 0, duration: .75, ease: 'elastic.out(1.1,.4)'});
    const heart = pop.matches('.save,.social-buttons button:last-child') || (pop.matches('.secondary') && !!pop.querySelector('.lucide-heart'));
    const r = pop.getBoundingClientRect();
    if (heart) burst(r.left + r.width / 2, r.top + r.height / 2, ['#d9768f', '#cc00f4', '#a91df6', '#f5af74']);
    else if (pop.matches('.stars button,.collaboration>button')) burst(r.left + r.width / 2, r.top + r.height / 2, pop.matches('.stars button') ? ['#e5b45e', '#f5af74', '#cc00f4'] : BRAND, 9);
  });
}

/* ---------------- animacoes de entrada ---------------- */
const done = new WeakSet<Element>();
const contexts = new Map<Element, gsap.Context>();
let firstPass = false;
const once = (el: Element) => { if (done.has(el)) return false; done.add(el); return true; };
function scoped(el: Element, fn: () => void) { contexts.set(el, gsap.context(fn, el)); }
function sweep() { contexts.forEach((ctx, el) => { if (!el.isConnected) { ctx.revert(); contexts.delete(el); } }); }
function all(node: Element, sel: string): Element[] { const out = Array.from(node.querySelectorAll(sel)); if (node.matches(sel)) out.unshift(node); return out; }

function enhance(node: Element) {
  all(node, '.auth-panel').forEach(el => once(el) && authIntro(el as HTMLElement));
  all(node, '.sidebar').forEach(el => once(el) && sidebarIntro(el as HTMLElement));
  all(node, '.shell header').forEach(el => once(el) && gsap.from(el, {y: -40, opacity: 0, duration: .9, ease: 'expo.out', delay: firstPass ? .15 : 0, clearProps: 'transform,opacity'}));
  all(node, '.heading-row').forEach(el => once(el) && headingIntro(el as HTMLElement));
  all(node, '.hero').forEach(el => once(el) && heroScene(el as HTMLElement));
  all(node, '.stats').forEach(el => once(el) && statsIntro(el as HTMLElement));
  all(node, '.profile-invite,.featured-prompt,.library-title,.filters,.moment-filters,.empty,.content>footer').forEach(el => once(el) && reveal(el as HTMLElement));
  const cards = all(node, '.card').filter(once) as HTMLElement[];
  if (cards.length) cardsIn(cards);
  all(node, '.overlay').forEach(el => once(el) && modalIn(el as HTMLElement));
  all(node, '.toast').forEach(el => once(el) && toastIn(el as HTMLElement));
  // conteudo que chega depois dentro de um modal aberto (perfil carregado, comentario novo)
  if (!node.matches('.overlay') && node.closest('.modal') && !node.closest('.toast') && once(node)) {
    gsap.from(node, {opacity: 0, y: 14, duration: .55, ease: 'power3.out', clearProps: 'opacity,transform'});
  }
}

/* ---------------- pixels: o card se monta e se desfaz em blocos ----------------
   O card real fica recortado por um clipPath SVG (uma celula por pixel), entao o
   texto e o formulario continuam sendo o DOM verdadeiro. As particulas que voam
   sao desenhadas num canvas por cima. */
type Cell = {cx: number; cy: number; p: number; lp: number; x: number; y: number; r: number; s: number; a: number; c: string; rect: SVGRectElement};
let pxSeq = 0;
function pixelRig(panel: HTMLElement, startVisible: boolean) {
  const b = panel.getBoundingClientRect();
  const size = Math.max(14, Math.round(b.width / 24));
  const cols = Math.ceil(b.width / size), rows = Math.ceil(b.height / size);
  const cw = 1 / cols, ch = 1 / rows;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  const clip = document.createElementNS(NS, 'clipPath');
  const id = 'px-clip-' + (++pxSeq);
  clip.id = id; clip.setAttribute('clipPathUnits', 'objectBoundingBox');
  svg.appendChild(clip); document.body.appendChild(svg);

  const dark = currentTheme() === 'dark';
  const surface = dark ? ['#17182f', '#1d1e39', '#2a2b47'] : ['#f6f7fa', '#eef0f5', '#e4e2ee'];
  const brand = ['#cc00f4', '#8a3cf8', '#4672fc', '#00ff97'];
  const cells: Cell[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const rect = document.createElementNS(NS, 'rect');
    rect.setAttribute('y', String(j * ch - ch * .02)); rect.setAttribute('height', String(ch * 1.04));
    clip.appendChild(rect);
    const t = i / Math.max(1, cols - 1);  // cor da marca segue o gradiente da esquerda para a direita
    const c = Math.random() < .38 ? brand[Math.min(brand.length - 1, Math.floor(t * (brand.length - 1) + Math.random() * 1.2))] : surface[(Math.random() * surface.length) | 0];
    cells.push({cx: (i + .5) * cw, cy: (j + .5) * ch, p: startVisible ? 1 : 0, lp: -1, x: 0, y: 0, r: 0, s: 1, a: 0, c, rect});
  }
  panel.style.clipPath = panel.style.webkitClipPath = `url(#${id})`;

  const cv = document.createElement('canvas');
  cv.className = 'fx-pixels';
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d')!;

  const draw = () => {
    for (const k of cells) if (k.p !== k.lp) {
      const w = cw * k.p * 1.04;
      k.rect.setAttribute('x', String(k.cx - w / 2)); k.rect.setAttribute('width', String(w));
      k.lp = k.p;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const r = panel.getBoundingClientRect();
    for (const k of cells) {
      if (k.a <= .01) continue;
      const s = size * k.s;
      ctx.globalAlpha = k.a; ctx.fillStyle = k.c;
      ctx.save();
      ctx.translate(r.left + k.cx * r.width + k.x, r.top + k.cy * r.height + k.y);
      ctx.rotate(k.r);
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }
  };
  gsap.ticker.add(draw);
  const unclip = () => { panel.style.clipPath = panel.style.webkitClipPath = ''; svg.remove(); };
  const dispose = (keepClip: boolean) => { gsap.ticker.remove(draw); cv.remove(); if (!keepClip) unclip(); };
  return {cells, cols, rows, size, draw, dispose, unclip};
}

/* monta: os blocos chegam espalhados e encaixam, de cima para baixo */
function pixelIn(panel: HTMLElement) {
  const rig = pixelRig(panel, false);
  let live = true;
  const finish = () => { if (live) { live = false; rig.dispose(false); } };
  const tl = gsap.timeline({onComplete: finish});
  rig.cells.forEach(k => {
    const ang = Math.random() * Math.PI * 2, dist = 140 + Math.random() * 360;
    k.x = Math.cos(ang) * dist; k.y = Math.sin(ang) * dist - 60; k.r = (Math.random() - .5) * 4; k.s = .3 + Math.random() * .5; k.a = 0;
    const at = k.cy * .55 + Math.random() * .35;
    tl.to(k, {x: 0, y: 0, r: 0, s: 1, a: 1, duration: .75, ease: 'power3.out'}, at)
      .to(k, {p: 1, duration: .12, ease: 'none'}, at + .62)
      .to(k, {a: 0, duration: .3, ease: 'power1.out'}, at + .7);
  });
  rig.draw();
  return () => { tl.kill(); finish(); };
}

/* desfaz: a onda parte de (ox, oy) - fracoes do elemento - e os blocos se espalham.
   Resolve com o elemento ainda recortado (invisivel); quem chamou decide o que fazer. */
function pixelBurst(el: HTMLElement, ox: number, oy: number): Promise<() => void> {
  const b = el.getBoundingClientRect();
  const rig = pixelRig(el, true);
  return new Promise(resolve => {
    const tl = gsap.timeline({onComplete: () => { rig.dispose(true); resolve(rig.unclip); }});
    rig.cells.forEach(k => {
      const dx = (k.cx - ox) * b.width, dy = (k.cy - oy) * b.height;
      const d = Math.hypot(dx / b.width, dy / b.height);
      const at = d * .55 + Math.random() * .18;
      const ang = Math.atan2(dy, dx) + (Math.random() - .5) * .9, dist = 120 + Math.random() * 380;
      tl.set(k, {p: 0, a: 1}, at)
        .to(k, {x: Math.cos(ang) * dist, duration: 1, ease: 'power2.out'}, at)
        .to(k, {y: Math.sin(ang) * dist - 80 - Math.random() * 160, duration: 1, ease: 'power1.out'}, at)
        .to(k, {r: (Math.random() - .5) * 8, s: .15, duration: 1, ease: 'power1.in'}, at)
        .to(k, {a: 0, duration: .55, ease: 'power1.in'}, at + .45);
    });
  });
}
const originIn = (el: HTMLElement, pt: {x: number; y: number} | null) => {
  const b = el.getBoundingClientRect();
  if (pt && pt.x >= b.left && pt.x <= b.right && pt.y >= b.top && pt.y <= b.bottom) return [(pt.x - b.left) / b.width, (pt.y - b.top) / b.height];
  return [.5, .5];
};

/* login: a onda parte do botao Entrar */
export function pixelOut(): Promise<void> {
  const panel = document.querySelector('.auth-panel') as HTMLElement | null;
  if (REDUCED || !panel) return Promise.resolve();
  const ctxOld = contexts.get(panel); if (ctxOld) { ctxOld.revert(); contexts.delete(panel); }
  gsap.set(panel, {rotateX: 0, rotateY: 0});
  const btn = panel.querySelector('form .primary')?.getBoundingClientRect();
  const [ox, oy] = btn ? originIn(panel, {x: btn.left + btn.width / 2, y: btn.top + btn.height / 2}) : [.5, .7];
  const floating = document.querySelector('.theme-toggle.floating');
  if (floating) gsap.to(floating, {scale: 0, rotate: 90, opacity: 0, duration: .5, ease: 'back.in(2)'});
  return pixelBurst(panel, ox, oy).then(unclip => {
    // o card fica invisivel ate o React desmonta-lo; se ele continuar na tela
    // (login aceito mas acesso nao liberado), ele se remonta
    const t0 = performance.now();
    const watch = () => {
      if (!panel.isConnected) { unclip(); return; }
      if (performance.now() - t0 > 1500) { unclip(); pixelIn(panel); return; }
      setTimeout(watch, 100);
    };
    watch();
  });
}

/* modais: quando o React remove o overlay, o mesmo no volta como "fantasma"
   (fora do #root, sem cliques) e se desfaz em pixels. Funciona para qualquer
   forma de fechar: X, clique fora, salvar, excluir. */
let lastPointer: {x: number; y: number} | null = null;
addEventListener('pointerdown', e => { lastPointer = {x: e.clientX, y: e.clientY}; }, {capture: true, passive: true});
const modalScroll = new WeakMap<Element, number>();
const modalStops = new WeakMap<Element, () => void>();
function trackModals() {
  document.querySelectorAll('#root .overlay .modal').forEach(m => modalScroll.set(m, m.scrollTop));
}
function ghostOut(overlay: HTMLElement) {
  const modal = overlay.querySelector('.modal') as HTMLElement | null;
  if (!modal) return;
  overlay.classList.add('fx-ghost');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.querySelectorAll('input,textarea,select,button,a').forEach(n => n.setAttribute('tabindex', '-1'));
  modalStops.get(modal)?.();
  document.body.appendChild(overlay);
  modal.scrollTop = modalScroll.get(modal) || 0;
  gsap.killTweensOf(overlay); gsap.set(modal, {clearProps: 'transform,opacity'});
  const [ox, oy] = originIn(modal, lastPointer);
  gsap.to(overlay, {backgroundColor: 'rgba(0,0,0,0)', backdropFilter: 'blur(0px)', duration: .9, delay: .35, ease: 'power2.inOut'});
  pixelBurst(modal, ox, oy).then(unclip => { unclip(); overlay.remove(); });
}

function authIntro(panel: HTMLElement) {
  const stopPixels = pixelIn(panel);  // fora do contexto: o cleanup abaixo cuida dele
  scoped(panel, () => {
    const floating = document.querySelector('.theme-toggle.floating');
    if (floating) gsap.from(floating, {scale: 0, rotate: -90, duration: .9, ease: 'back.out(2)', delay: .6});
    if (FINE) {
      const ry = gsap.quickTo(panel, 'rotateY', {duration: .9, ease: 'power3'}), rx = gsap.quickTo(panel, 'rotateX', {duration: .9, ease: 'power3'});
      const move = (e: PointerEvent) => { ry((e.clientX / innerWidth - .5) * 6); rx((e.clientY / innerHeight - .5) * -6); };
      addEventListener('pointermove', move, {passive: true});
      return () => { removeEventListener('pointermove', move); stopPixels(); };
    }
    return stopPixels;
  });
}

function sidebarIntro(sb: HTMLElement) {
  scoped(sb, () => {
    gsap.timeline({defaults: {ease: 'expo.out'}, delay: firstPass ? 0 : 0})
      .from(sb, {x: -60, opacity: 0, duration: 1, clearProps: 'transform,opacity'})
      .from(sb.querySelector('.brand'), {scale: .7, opacity: 0, duration: 1.1, ease: 'elastic.out(1,.6)'}, .1)
      .from(sb.querySelectorAll('.workspace, .nav-label'), {x: -20, opacity: 0, duration: .7, stagger: .06}, .2)
      .from(sb.querySelectorAll('nav .nav'), {x: -30, opacity: 0, duration: .7, stagger: .045}, .28)
      .from(sb.querySelectorAll('.side-note, .side-bottom'), {y: 30, opacity: 0, duration: .8, stagger: .1}, .5);
    const star = sb.querySelector('.little-star');
    if (star) gsap.to(star, {rotate: 360, duration: 12, ease: 'none', repeat: -1, transformOrigin: '50% 55%', display: 'inline-block'});
  });
}

function revealHeading(h: HTMLElement) {
  gsap.fromTo(h, {clipPath: 'inset(0 0 100% 0)', y: 34}, {clipPath: 'inset(0 0 -25% 0)', y: 0, duration: 1.05, ease: 'power4.out', clearProps: 'clipPath,transform'});
}
function headingIntro(row: HTMLElement) {
  scoped(row, () => {
    const d = firstPass ? .25 : 0;
    gsap.from(row.querySelector('.eyebrow'), {y: 14, opacity: 0, duration: .7, ease: 'power3.out', delay: d});
    const h1 = row.querySelector('h1') as HTMLElement | null;
    if (h1) gsap.delayedCall(d + .05, () => revealHeading(h1));
    gsap.from(row.querySelectorAll('.intro, .primary'), {y: 20, opacity: 0, duration: .8, stagger: .1, ease: 'power3.out', delay: d + .2, clearProps: 'opacity'});
  });
}
/* titulo e subtitulo trocam quando a secao muda: anima a troca */
function onTextChange(t: Text) {
  const el = t.parentElement;
  if (!el || !el.isConnected) return;
  if (el.matches('.heading-row h1, .auth-panel h1')) revealHeading(el);
  else if (el.matches('.heading-row .intro, .library-title h2, .auth-panel > p'))gsap.fromTo(el, {opacity: 0, y: 12}, {opacity: 1, y: 0, duration: .6, ease: 'power3.out'});
  else if (el.matches('.stat strong')) countUp(t);
  else if (el.matches('.library-title h2 span, .nav em')) gsap.fromTo(el, {scale: .5}, {scale: 1, duration: .6, ease: 'elastic.out(1,.4)'});
}

/* separa em palavras SOMENTE texto estatico (titulo do hero), para a revelacao mascarada */
function splitStatic(h: HTMLElement) {
  const words: HTMLElement[] = [];
  Array.from(h.childNodes).forEach(n => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      (n.textContent || '').split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const w = document.createElement('span'); w.className = 'fx-word';
        const i = document.createElement('i'); i.textContent = part; w.appendChild(i);
        frag.appendChild(w); words.push(i);
      });
      h.replaceChild(frag, n);
    } else if (n.nodeType === 1 && (n as Element).tagName !== 'BR') {
      const w = document.createElement('span'); w.className = 'fx-word';
      const i = document.createElement('i'); w.appendChild(i);
      h.replaceChild(w, n); i.appendChild(n); words.push(i);
    }
  });
  return words;
}

function heroScene(hero: HTMLElement) {
  scoped(hero, () => {
    const d = firstPass ? .35 : .05;
    const title = hero.querySelector('h2') as HTMLElement | null;
    const words = title ? splitStatic(title) : [];
    const tl = gsap.timeline({delay: d, defaults: {ease: 'expo.out'}});
    tl.fromTo(hero, {clipPath: 'inset(8% 5% 8% 5% round 28px)', opacity: 0, scale: .98}, {clipPath: 'inset(0% 0% 0% 0% round 13px)', opacity: 1, scale: 1, duration: 1.3, clearProps: 'clipPath'})
      .from('.pill', {y: 16, opacity: 0, duration: .7}, .35)
      .from(words, {yPercent: 115, rotate: 4, duration: 1.1, stagger: .045, ease: 'power4.out'}, .4)
      .from('.hero-copy p, .hero-copy button', {y: 22, opacity: 0, duration: .8, stagger: .1}, .75)
      .from('.orbital-art', {scale: .55, rotate: -25, opacity: 0, duration: 1.6, ease: 'elastic.out(1,.65)'}, .3)
      .from('.orbit-note', {scale: 0, opacity: 0, duration: .9, stagger: .15, ease: 'back.out(2.2)'}, .9)
      .from('.orb-dot', {scale: 0, duration: .7, stagger: .1, ease: 'back.out(3)'}, 1.1);

    // orbitas girando sem parar, cada uma no seu ritmo
    ([['.orbital-circle.a', -30, 1, 38], ['.orbital-circle.b', 30, -1, 52], ['.orbital-circle.c', 90, 1, 70]] as const).forEach(([sel, from, dir, dur]) =>
      gsap.fromTo(sel, {rotation: from}, {rotation: from + 360 * dir, duration: dur, ease: 'none', repeat: -1}));
    gsap.to('.art-core', {y: -14, rotation: 4, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1});
    gsap.to('.orbit-note.n1', {y: -10, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1});
    gsap.to('.orbit-note.n2', {y: 12, duration: 3.1, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: .4});
    // pontos em orbita eliptica
    hero.querySelectorAll<HTMLElement>('.orb-dot').forEach((dot, i) => {
      const o = {a: i * Math.PI};
      const sx = gsap.quickSetter(dot, 'x', 'px'), sy = gsap.quickSetter(dot, 'y', 'px');
      gsap.to(o, {a: o.a + Math.PI * 2 * (i ? -1 : 1), duration: 9 + i * 3, ease: 'none', repeat: -1,
        onUpdate: () => { sx(Math.cos(o.a) * 46); sy(Math.sin(o.a) * 22); }});
    });

  });
}

function statsIntro(stats: HTMLElement) {
  scoped(stats, () => {
    gsap.from(stats.querySelectorAll('.stat'), {
      y: 40, opacity: 0, rotateX: -12, transformPerspective: 800, duration: .9, stagger: .08, ease: 'power3.out',
      delay: firstPass ? .7 : .15, clearProps: 'opacity',
    });
    gsap.from(stats.querySelectorAll('.stat-icon'), {scale: 0, rotate: -40, duration: .9, stagger: .08, ease: 'back.out(2.4)', delay: firstPass ? .85 : .3});
  });
  stats.querySelectorAll('.stat strong').forEach(s => { const t = s.firstChild; if (t && t.nodeType === 3 && Number(t.nodeValue) > 0) countUp(t as Text, 0); });
}
/* contador: anima ate o valor que o React escreveu e termina exatamente nele */
const counting = new WeakSet<Text>();
function countUp(t: Text, from?: number) {
  if (counting.has(t)) return;
  const target = t.nodeValue || '';
  const n = parseInt(target, 10);
  if (!Number.isFinite(n) || n === 0) return;
  counting.add(t);
  const pad = target.trim().length;
  const o = {v: from ?? 0};
  gsap.to(o, {v: n, duration: 1.4, ease: 'power2.out',
    onUpdate: () => { t.nodeValue = String(Math.round(o.v)).padStart(pad, '0'); },
    onComplete: () => { t.nodeValue = target; counting.delete(t); }});
  const strong = t.parentElement;
  if (strong) gsap.fromTo(strong, {scale: 1.15}, {scale: 1, duration: .9, ease: 'elastic.out(1,.5)', transformOrigin: '0 50%'});
}

function reveal(el: HTMLElement) {
  scoped(el, () => {
    gsap.from(el, {y: 46, opacity: 0, duration: 1, ease: 'power3.out', clearProps: 'opacity',
      scrollTrigger: {trigger: el, start: 'top 92%', once: true}});
  });
}

let cardQueue: HTMLElement[] = [];
let cardTimer: any = null;
function cardsIn(cards: HTMLElement[]) {
  cards.forEach(card => {
    gsap.set(card, {opacity: 0, y: 70, rotateX: -14, scale: .96, transformPerspective: 900, transformOrigin: '50% 0%'});
    scoped(card, () => {
      ScrollTrigger.create({trigger: card, start: 'top 95%', once: true, onEnter: () => {
        cardQueue.push(card);
        clearTimeout(cardTimer);
        cardTimer = setTimeout(() => {
          const batch = cardQueue; cardQueue = [];
          gsap.to(batch, {opacity: 1, y: 0, rotateX: 0, scale: 1, duration: 1, stagger: .08, ease: 'power3.out', clearProps: 'opacity'});
          batch.forEach((c, i) => gsap.from(c.querySelectorAll('.card-art > div, .card-art > .idea-cover'), {scale: .4, rotate: -20, opacity: 0, duration: 1.1, ease: 'elastic.out(1,.6)', delay: .25 + i * .08}));
        }, 16);
      }});
    });
  });
}

function modalIn(overlay: HTMLElement) {
  const modal = overlay.querySelector('.modal') as HTMLElement | null;
  gsap.from(overlay, {opacity: 0, duration: .4, ease: 'power2.out', clearProps: 'opacity'});
  if (!modal) return;
  done.add(modal);
  modal.querySelectorAll(':scope *').forEach(el => done.add(el)); // filhos iniciais entram pela cascata abaixo
  modalStops.set(modal, pixelIn(modal));  // se fechar antes de montar, o fantasma interrompe
  gsap.timeline({defaults: {ease: 'expo.out'}})
    .from(modal.querySelector('.profile-band'), {scaleX: 0, transformOrigin: '0 50%', duration: 1}, .5)
    .from(modal.querySelector('.close'), {rotate: -180, scale: 0, duration: .8, ease: 'back.out(2)'}, .6);
}

function toastIn(toast: HTMLElement) {
  gsap.set(toast, {xPercent: -50, x: 0});
  gsap.from(toast, {y: 60, opacity: 0, scale: .85, duration: .7, ease: 'back.out(1.8)', clearProps: 'opacity'});
  gsap.from(toast.querySelector('svg'), {rotate: -180, scale: 0, duration: .8, ease: 'back.out(2.5)', delay: .15});
}
