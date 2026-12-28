// Kapıda, tek Cloudflare Worker: oyun sayfası (Web/), hesaplar, kayıt, canlı şehir ve yönetim.
import {DurableObject} from 'cloudflare:workers';
import {City, Office, admin, CITY, TICK} from './core.js';
import {Account, Limiter, api} from './hesap.js';

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path.startsWith('/api/')) return api(req, {get: u => env.HESAP.getByName('u:' + u), limit: (ip, k, n, ms) => env.SINIR.getByName(ip).hit(k, n, ms)});
    if (path === '/yonetim' || path === '/yonetim/veri') return admin(req, env.OFIS.getByName('ofis'), env.ADMIN_KEY);
    if (path === '/canli') {
      if (req.headers.get('upgrade') !== 'websocket') return Response.json({ok: true, oyun: 'Kapıda'});
      for (let i = 1; i <= 25; i++) { const r = await env.SEHIR.getByName('sehir-' + i).fetch(req.clone()); if (r.status !== 429) return r }
      return new Response('dolu', {status: 503});
    }
    return env.ASSETS.fetch(req);
  },
};

export class Sehir extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.city = new City({office: env.OFIS.getByName('ofis'), words: (env.BANNED_WORDS || '').split(',').map(w => w.trim()).filter(Boolean)}) }
  fetch() {
    if (this.city.size >= CITY) return new Response('dolu', {status: 429});
    const {0: client, 1: ws} = new WebSocketPair(); ws.accept();
    const id = this.city.add(s => { try { ws.send(s) } catch {} }, (c, r) => { try { ws.close(c, r) } catch {} });
    const bye = () => { this.city.remove(id); if (!this.city.size) { clearInterval(this.timer); this.timer = null } };
    ws.addEventListener('message', e => this.city.msg(id, e.data)); ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    this.timer ??= setInterval(() => this.city.tick(), TICK);      // şehir boşken durur, süre harcamaz
    return new Response(null, {status: 101, webSocket: client});
  }
}
export class Ofis extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.o = new Office({get: k => ctx.storage.get(k), put: (k, v) => ctx.storage.put(k, v)}) }
  banned(u) { return this.o.banned(u) } report(r) { return this.o.report(r) } list() { return this.o.list() } act(a) { return this.o.act(a) }
}
export class Hesap extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.a = new Account({get: k => ctx.storage.get(k), put: (k, v) => ctx.storage.put(k, v), clear: () => ctx.storage.deleteAll()}) }
  signup(...a) { return this.a.signup(...a) } login(...a) { return this.a.login(...a) } recover(...a) { return this.a.recover(...a) }
  read(...a) { return this.a.read(...a) } write(...a) { return this.a.write(...a) } logout(...a) { return this.a.logout(...a) } remove(...a) { return this.a.remove(...a) }
}
export class Sinir extends DurableObject { constructor(ctx, env) { super(ctx, env); this.l = new Limiter() } hit(...a) { return this.l.hit(...a) } }
