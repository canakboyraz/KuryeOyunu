// Kapıda şehir mantığı: Cloudflare (worker.js) ve Node (index.js) ortak kullanır.
export const CITY = 40, TICK = 200, GOLD = 240000;
const HORNS = new Set(['klasik','ordek','tavuk','keci','kedi','inek','antika','kamyon','zil','melodi','pirt']);

/* ── Metin süzgeci: istemcideki aynı işlev yalnız kolaylık, asıl karar burada ── */
const START = ['orospu','siktir','sikey','siker','sikti','sikim','amcik','yarrak','yarak','ibne','kahpe','pezeveng','pezevenk','gavat','yavsak','serefsiz','gotver','fuck','motherf','bitch','cunt','shit'];
const EXACT = ['amk','aq','mk','sik','awk','amq'], TAM = ['piç','piçi','göt','götü','oç','amına','amını'];   // TAM: Türkçe harfiyle birebir, 'got', 'pic', 'Amina' takılmasın
const flat = w => w.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i')
  .replace(/[013457$@]/g, c => ({0:'o',1:'i',3:'e',4:'a',5:'s',7:'t','$':'s','@':'a'})[c]).replace(/[^a-z]/g, '').replace(/(.)\1{2,}/g, '$1');
export const rude = (w, extra = []) => { const l = w.toLocaleLowerCase('tr-TR').replace(/[^\p{L}\p{N}$@]/gu, ''), f = flat(w), sh = /[şı]/.test(l);   // 'şık', 'sıktı' temiz kelimeler
  return !!f && (TAM.includes(l) || !(sh && f.startsWith('sik')) && (EXACT.includes(f) || START.some(s => f.startsWith(s))) || extra.some(s => f.includes(s))) };
export function cleanText(t, extra) {
  return String(t ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/(https?:\/\/|www\.)\S+|\S+@\S+\.\S+|\b[\w-]+\.(com|net|org|io|me|gg|tr|ru|xyz)\b\S*/giu, '[bağlantı] ')
    .replace(/(\d[\s().-]*){7,}/g, '[numara] ').replace(/\s+/g, ' ').trim().slice(0, 80)
    .split(' ').map(w => rude(w, extra) ? '***' : w).join(' ');
}
export function cleanName(n, extra) {
  const t = String(n ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  return t.length < 2 || rude(t.replace(/\s/g, ''), extra) || t.split(' ').some(w => rude(w, extra)) ? 'Kurye' : t;
}
export async function publicId(token) {          // gizli cihaz anahtarından herkese açık kısa kimlik
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kapida:' + token));
  return [...new Uint8Array(h)].slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('');
}
const num = (v, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0;

export class City {
  // office: {banned(uid), report(kayıt)}  ikisi de söz (Promise) döner
  constructor({office, words = []}) { this.p = new Map(); this.next = 1; this.office = office; this.words = words; this.goldWon = -1; this.flags = new Map() }
  get size() { return this.p.size }
  add(send, close) { const id = 'p' + this.next++; this.p.set(id, {id, send, close, k: null, uid: null, dirty: false, n: 0, sec: 0, say: [], log: [], rep: 0, win: null}); return id }
  remove(id) { if (this.p.delete(id)) this.all({l: [id]}) }
  all(m, skip) { const s = JSON.stringify(m); for (const q of this.p.values()) if (q.uid && q.id !== skip) q.send(s) }
  async msg(id, raw) {
    const me = this.p.get(id); if (!me || typeof raw !== 'string' || raw.length > 1024) return;
    const now = Date.now(), sec = Math.floor(now / 1000);
    if (me.sec !== sec) { me.sec = sec; me.n = 0 }
    if (++me.n > 25) { me.close(1008, 'cok hizli'); return this.remove(id) }
    let k; try { k = JSON.parse(raw) } catch { return }
    if (!k || typeof k !== 'object') return;
    if (k.t === 'h') {                               // ilk mesaj: cihaz anahtarı
      if (me.uid || me.hi || typeof k.k !== 'string' || k.k.length < 16 || k.k.length > 64) return;
      me.hi = true; const uid = await publicId(k.k);
      if (await this.office.banned(uid)) { me.send('{"ban":1}'); me.close(1008, 'yasakli'); return this.remove(id) }
      if (!this.p.has(id)) return;
      me.uid = uid; me.send(JSON.stringify({me: uid, u: [...this.p.values()].filter(q => q !== me && q.k).map(q => [q.id, q.k])})); return;
    }
    if (!me.uid) return;
    if (k.t === 'c') {                               // sohbet
      if (!me.k) return; me.say = me.say.filter(t => now - t < 15000);
      if (me.say.length >= 5 || now - (me.say.at(-1) ?? 0) < 1200) return;
      const s = cleanText(k.s, this.words); if (!s) return;
      if ((this.flags.get(me.uid)?.size ?? 0) >= 3) return me.send('{"mute":1}');   // 3 ayrı kişi bildirdi
      me.say.push(now); me.log.push(s); if (me.log.length > 10) me.log.shift();
      return this.all({c: [id, me.uid, me.k.n, s]});
    }
    if (k.t === 'r') {                               // bildirme
      const q = [...this.p.values()].find(q => q.uid === k.u); if (!q || q === me || me.rep >= 5) return; me.rep++;
      const f = this.flags.get(q.uid) ?? new Set(); f.add(me.uid); this.flags.set(q.uid, f);
      return this.office.report({at: now, uid: q.uid, ad: q.k?.n ?? '', bildiren: me.uid, mesajlar: [...q.log]});
    }
    me.k = {n: cleanName(k.n, this.words), u: me.uid, x: num(k.x, -720, 720), z: num(k.z, -580, 580), a: num(k.a, -7, 7), v: num(k.v, -5, 60), b: num(k.b, 0, 4) | 0, f: num(k.f, 0, 6) | 0,
      c: /^#[0-9a-f]{6}$/i.test(k.c) ? k.c : '#e8402a', d: num(k.d, 0, 1e6) | 0, h: HORNS.has(k.h) ? k.h : 'klasik', hc: num(k.hc, 0, 1e9) | 0};
    const round = Math.floor(now / GOLD);            // altın paketi ilk bildiren kazanır
    if (k.w && k.w.r === round && this.goldWon !== round) { this.goldWon = round; me.win = {r: round} }
    if (me.win) me.k.w = me.win;
    me.dirty = true;
  }
  tick() {
    const moved = [...this.p.values()].filter(q => q.dirty); if (!moved.length) return;
    for (const q of this.p.values()) { if (!q.k) continue; const u = moved.filter(m => m !== q).map(m => [m.id, m.k]); if (u.length) q.send(JSON.stringify({u})) }
    for (const m of moved) m.dirty = false;
  }
}

/* ── Yönetim: bildirilen kişileri gör, yasakla ── */
export class Office {
  constructor(store) { this.s = store }             // store: {get(k), put(k,v)}
  async banned(uid) { return !!(await this.s.get('ban'))?.[uid] }
  async report(r) { const l = (await this.s.get('rep')) ?? []; l.unshift(r); await this.s.put('rep', l.slice(0, 200)) }
  async list() { return {bildirimler: (await this.s.get('rep')) ?? [], yasaklar: (await this.s.get('ban')) ?? {}} }
  async act({is, uid, ad}) {
    if (typeof uid !== 'string' || !/^[0-9a-f]{12}$/.test(uid)) return;
    const b = (await this.s.get('ban')) ?? {}; if (is === 'yasakla') b[uid] = {at: Date.now(), ad: String(ad ?? '').slice(0, 14)}; if (is === 'kaldir') delete b[uid]; await this.s.put('ban', b);
    if (is !== 'kaldir') await this.s.put('rep', ((await this.s.get('rep')) ?? []).filter(r => r.uid !== uid));
  }
}
const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 };
export async function admin(req, office, key) {     // GET /yonetim sayfa, /yonetim/veri (GET liste, POST işlem)
  const u = new URL(req.url), H = {'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer'};
  if (u.pathname === '/yonetim') return new Response(PAGE, {headers: {...H, 'content-type': 'text/html; charset=utf-8'}});
  if (!key || key.length < 12 || !same(req.headers.get('authorization') ?? '', 'Bearer ' + key)) return new Response('{"hata":"anahtar"}', {status: 401, headers: H});
  if (req.method === 'POST') await office.act(await req.json().catch(() => ({})));
  return Response.json(await office.list(), {headers: H});
}
const PAGE = `<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Kapıda yönetim</title>
<style>body{font:16px/1.5 system-ui;margin:0 auto;max-width:680px;padding:16px;color:#17191c;background:#fffdf8}input,button{font:inherit;min-height:44px;border-radius:8px;border:2px solid #17191c33;padding:0 14px;background:#fff}button{background:#17191c;color:#fff;border:0}article{border-top:2px solid #17191c22;padding:12px 0}p{margin:4px 0;overflow-wrap:anywhere}</style>
<h1>Bildirimler</h1><form><input id="k" type="password" placeholder="Yönetim anahtarı" autocomplete="current-password"> <button>Aç</button></form><p id="m"></p><main></main>
<script>const $=q=>document.querySelector(q),el=(t,s)=>{const e=document.createElement(t);e.textContent=s;return e};
async function go(b){const r=await fetch('/yonetim/veri',{method:b?'POST':'GET',headers:{authorization:'Bearer '+$('#k').value},body:b&&JSON.stringify(b)});if(!r.ok){$('#m').textContent='Anahtar yanlış';return}const d=await r.json(),M=$('main');M.replaceChildren();$('#m').textContent=d.bildirimler.length+' bildirim, '+Object.keys(d.yasaklar).length+' yasaklı';
for(const x of d.bildirimler){const a=el('article','');a.append(el('b',x.ad+' ('+x.uid+')'),el('p',new Date(x.at).toLocaleString('tr-TR')),el('p',x.mesajlar.join(' / ')||'Mesaj yok, adı ya da davranışı bildirilmiş'));for(const[t,is]of[['Yasakla','yasakla'],['Sorun yok','kapat']]){const b=el('button',t);b.onclick=()=>go({is,uid:x.uid,ad:x.ad});a.append(b,' ')}M.append(a)}
for(const[uid,x]of Object.entries(d.yasaklar)){const a=el('article',''),b=el('button','Yasağı kaldır');b.onclick=()=>go({is:'kaldir',uid});a.append(el('b','Yasaklı: '+x.ad+' ('+uid+')'),el('p',''),b);M.append(a)}}
$('form').onsubmit=e=>{e.preventDefault();go()}</script>`;
