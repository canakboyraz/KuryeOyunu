// Hesap: kullanıcı adı + şifre + kurtarma kodu, e-posta (kayıtta doğrulama istenmez, sonradan değiştirmek kod ister). Her kullanıcının verisi kendi Durable Object'inde durur.
// Şifre ve kodlar geri çevrilemez biçimde saklanır; oturum anahtarının da yalnız özeti tutulur.
const enc = new TextEncoder(), DAY = 864e5, MAXS = 60000;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async t => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
const same = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 };
async function stretch(secret, salt) {           // PBKDF2-SHA256, 6 x 100.000 tur (tek çağrının üst sınırı 100.000)
  let k = enc.encode(secret.normalize('NFC'));
  for (let i = 0; i < 6; i++) {
    const key = await crypto.subtle.importKey('raw', k, 'PBKDF2', false, ['deriveBits']);
    k = new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt + ':' + i), iterations: 100000}, key, 256));
  }
  return hex(k);
}
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';       // karışan harfler yok
const newCode = () => { let s = ''; while (s.length < 16) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += ABC[b % 31] } return s.match(/.{4}/g).join('-') };
const flatCode = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const userKey = n => { const t = String(n ?? '').trim().toLowerCase(); return /^[a-z0-9][a-z0-9_.]{2,15}$/.test(t) ? t : null };
const WEAK = new Set(['12345678','123456789','1234567890','password','qwertyui','sifre123','11111111','00000000','kapida123','galatasaray','fenerbahce','besiktas']);
export function passError(p, user) {
  if (typeof p !== 'string' || p.length < 8) return 'Şifre en az 8 karakter olmalı';
  if (p.length > 200) return 'Şifre çok uzun';
  return WEAK.has(p.toLowerCase()) || p.toLowerCase() === user ? 'Bu şifre çok kolay tahmin edilir' : null;
}
export const mailKey = m => { const t = String(m ?? '').trim().toLowerCase(); return t.length <= 120 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(t) ? t : null };
const mask = m => m ? m[0] + '***' + m.slice(m.indexOf('@')) : '';
const digits = () => { for (;;) { const n = crypto.getRandomValues(new Uint32Array(1))[0]; if (n < 4294e6) return String(n % 1e6).padStart(6, '0') } };
const okSave = s => s && typeof s === 'object' && !Array.isArray(s) && JSON.stringify(s).length <= MAXS;
const err = (code, hata) => ({code, hata});

export class Account {
  constructor(store) { this.s = store }       // store: {get, put, clear}
  async open(user) {                                                       // yeni oturum
    const tok = rnd(32), l = ((await this.s.get('ses')) ?? []).filter(x => Date.now() - x.at < 180 * DAY); l.push({h: await sha(tok), at: Date.now()});
    await this.s.put('ses', l.slice(-10)); return user + '.' + tok;
  }
  async who(tok) {
    const h = await sha(tok), l = (await this.s.get('ses')) ?? [], x = l.find(x => same(x.h, h)); if (!x || Date.now() - x.at > 180 * DAY) return false;
    if (Date.now() - x.at > 7 * DAY) { x.at = Date.now(); await this.s.put('ses', l) } return true;
  }
  async check(field, secret) {                                             // art arda yanlışta bekletir
    const w = (await this.s.get('yanlis')) ?? {n: 0, until: 0};
    if (Date.now() < w.until) return err(429, `Çok fazla yanlış deneme. ${Math.ceil((w.until - Date.now()) / 1000)} saniye sonra dene`);
    const a = await this.s.get('acc'), h = await stretch(String(secret ?? '').slice(0, 200), a?.salt ?? 'yok');
    if (a && same(h, a[field])) { if (w.n) await this.s.put('yanlis', {n: 0, until: 0}); return null }
    if (a) { const n = w.n + 1; await this.s.put('yanlis', {n, until: n >= 5 ? Date.now() + Math.min(900, 30 * 2 ** (n - 5)) * 1000 : 0}) }
    return err(401, field === 'pass' ? 'Kullanıcı adı ya da şifre yanlış' : 'Kullanıcı adı ya da kurtarma kodu yanlış');
  }
  async signup(user, pass, save, mail) {
    const e = passError(pass, user); if (e) return err(400, e);
    if (await this.s.get('acc') || this.busy) return err(409, 'Bu kullanıcı adı alınmış');
    this.busy = true;
    try {
      const salt = rnd(16), code = newCode(); const [p, r] = [await stretch(pass, salt), await stretch(flatCode(code), salt)];
      await this.s.put('acc', {salt, pass: p, rec: r, at: Date.now(), ...(mail ? {mail} : {})});
      const rev = okSave(save) ? 1 : 0; if (rev) await this.s.put('save', {rev, save});
      return {code: 200, tok: await this.open(user), kod: code, rev, posta: mask(mail)};
    } finally { this.busy = false }
  }
  async login(user, pass) { const e = await this.check('pass', pass); if (e) return e; return {code: 200, tok: await this.open(user), ...(await this.load())} }
  async recover(user, code, pass) {
    const w = passError(pass, user); if (w) return err(400, w);
    const e = await this.check('rec', flatCode(code)); if (e) return e;
    return this.renew(user, pass);
  }
  async renew(user, pass) {                                                // yeni şifre + yeni kurtarma kodu
    const salt = rnd(16), nc = newCode(), a = await this.s.get('acc'); await this.s.put('yanlis', {n: 0, until: 0}); await this.s.put('ekod', null);
    await this.s.put('acc', {...a, salt, pass: await stretch(pass, salt), rec: await stretch(flatCode(nc), salt)}); await this.s.put('ses', []);     // eski oturumların hepsi kapanır
    return {code: 200, tok: await this.open(user), kod: nc, ...(await this.load())};
  }
  /* E-posta kodu: 6 hane, 15 dakika, 5 deneme. Gönderim: dakikada 1, günde 6. */
  async mint(tur, mail) {
    const n = Date.now(), l = ((await this.s.get('gonder')) ?? []).filter(t => n - t < DAY); if (l.length >= 6 || n - (l.at(-1) ?? 0) < 60000) return null;
    const kod = digits(), tuz = rnd(16); l.push(n); await this.s.put('gonder', l); await this.s.put('ekod', {tur, mail, tuz, h: await sha(tuz + kod), until: n + 9e5, n: 0}); return {to: mail, kod, tur};
  }
  async match(tur, kod) {                                                  // kod tek kullanımlık
    const e = await this.s.get('ekod'); if (!e || e.tur !== tur || Date.now() > e.until || e.n >= 5) return null;
    await this.s.put('ekod', {...e, n: e.n + 1}); if (!same(await sha(e.tuz + String(kod ?? '').replace(/\D/g, '')), e.h)) return null;
    await this.s.put('ekod', null); return e;
  }
  async addMail(tok, pass, mail) {
    if (!await this.who(tok)) return err(401, 'Oturum kapanmış, yeniden gir'); const e = await this.check('pass', pass); if (e) return {...e, code: e.code === 401 ? 403 : e.code, hata: e.code === 401 ? 'Şifre yanlış' : e.hata};
    const m = await this.mint('ekle', mail); return m ? {code: 200, m} : err(429, 'Kod az önce gönderildi ya da günlük sınır doldu. Bir dakika sonra dene');
  }
  async okMail(tok, kod) {
    if (!await this.who(tok)) return err(401, 'Oturum kapanmış, yeniden gir'); const e = await this.match('ekle', kod); if (!e) return err(400, 'Kod yanlış ya da süresi dolmuş');
    await this.s.put('acc', {...await this.s.get('acc'), mail: e.mail}); return {code: 200, posta: mask(e.mail)};
  }
  async forgot() { const a = await this.s.get('acc'); return a?.mail ? await this.mint('sifre', a.mail) : null }
  async reset(user, kod, pass) {
    const w = passError(pass, user); if (w) return err(400, w); const e = await this.match('sifre', kod), a = await this.s.get('acc');
    return e && a && e.mail === a.mail ? this.renew(user, pass) : err(400, 'Kod yanlış ya da süresi dolmuş');
  }
  async load() { const s = await this.s.get('save'); return {rev: s?.rev ?? 0, save: s?.save ?? null, posta: mask((await this.s.get('acc'))?.mail)} }
  async read(tok) { return await this.who(tok) ? {code: 200, ...(await this.load())} : err(401, 'Oturum kapanmış, yeniden gir') }
  async write(tok, save, rev) {
    if (!await this.who(tok)) return err(401, 'Oturum kapanmış, yeniden gir'); if (!okSave(save)) return err(400, 'Kayıt okunamadı');
    const c = await this.load(); if (c.rev !== rev) return {code: 409, hata: 'Başka cihazda daha yeni kayıt var', ...c};
    await this.s.put('save', {rev: rev + 1, save}); return {code: 200, rev: rev + 1};
  }
  async logout(tok) { const h = await sha(tok); await this.s.put('ses', ((await this.s.get('ses')) ?? []).filter(x => !same(x.h, h))); return {code: 200} }
  async remove(tok, pass) { if (!await this.who(tok)) return err(401, 'Oturum kapanmış, yeniden gir'); const e = await this.check('pass', pass); if (e) return e; await this.s.clear(); return {code: 200} }
}

/* Aynı bağlantıdan yığın denemeyi keser (bellekte, kalıcı değil) */
export class Limiter { constructor() { this.m = new Map() } hit(k, max, ms) { const n = Date.now(), x = this.m.get(k); if (!x || n > x.t) { this.m.set(k, {n: 1, t: n + ms}); return true } return ++x.n <= max } }

/* /api/... yönlendirme. get(ad) → o kullanıcının Account'u, limit(ip, tür, üst, ms) → izin var mı */
const H = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT', 'access-control-max-age': '86400', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff'};
/* mail: {on, send(to, konu, metin)} ya da yok; later: yanıttan sonra yapılacak iş */
const LET = {ekle: ['Kapıda e-posta doğrulama', 'E-postanı Kapıda hesabına eklemek için kodun'], sifre: ['Kapıda şifre yenileme', 'Kapıda şifreni yenilemek için kodun']};
export async function api(req, {get, limit, mail, later = p => p}) {
  const post = m => mail.send(m.to, `${m.kod}: ${LET[m.tur][0]}`, `${LET[m.tur][1]}: ${m.kod}\n\nKod 15 dakika geçerli. Kimseyle paylaşma.\nBunu sen istemediysen bu e-postayı yok say, hesabında bir şey değişmez.`);
  const quota = () => limit('*', 'gun', 40, 864e5);                        // Resend hesabının günde 100 hakkı SiparişGeldi ile ortak
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: H});
  const out = ({code, ...b}) => Response.json(b, {status: code, headers: H});
  const path = new URL(req.url).pathname.slice(5), ip = req.headers.get('cf-connecting-ip') ?? 'yerel';
  let b = {}; if (req.method !== 'GET') { const t = await req.text(); if (t.length > MAXS + 2000) return out(err(413, 'Kayıt çok büyük')); try { b = JSON.parse(t || '{}') } catch { return out(err(400, 'İstek okunamadı')) } if (!b || typeof b !== 'object') b = {} }
  if (path === 'durum') return out({code: 200, posta: !!mail});
  if (['posta', 'dogrula', 'unuttum', 'yenile'].includes(path) && !mail) return out(err(503, 'E-posta gönderimi şu an kapalı'));
  if (['oyun', 'cikis', 'sil', 'posta', 'dogrula'].includes(path)) {            // oturum isteyenler; çerez yok, anahtar başlıkta
    const m = /^Bearer ([a-z0-9_.]{3,16})\.([0-9a-f]{64})$/.exec(req.headers.get('authorization') ?? ''), u = m && userKey(m[1]); if (!u) return out(err(401, 'Oturum kapanmış, yeniden gir'));
    if (path === 'oyun' && req.method === 'GET') return out(await get(u).read(m[2]));
    if (path === 'oyun' && req.method === 'PUT') return out(await get(u).write(m[2], b.save, b.rev));
    if (req.method === 'POST' && path === 'dogrula') return out(await get(u).okMail(m[2], b.kod));
    if (req.method === 'POST' && path === 'posta') {
      const to = mailKey(b.eposta); if (!to) return out(err(400, 'E-posta adresi hatalı görünüyor'));
      if (!await limit(ip, 'p', 6, 36e5)) return out(err(429, 'Bu bağlantıdan çok kod istendi, bir saat sonra dene'));
      const {m: x, ...r} = await get(u).addMail(m[2], b.sifre, to); if (!x) return out(r);
      if (!await quota()) return out(err(503, 'Bugünkü e-posta sınırı doldu, yarın dene'));
      return out(await post(x) ? r : err(502, 'E-posta gönderilemedi, biraz sonra dene'));
    }
    if (req.method === 'POST') return out(path === 'cikis' ? await get(u).logout(m[2]) : await get(u).remove(m[2], b.sifre));
    return out(err(405, 'Olmaz'));
  }
  if (req.method !== 'POST' || !['kayit', 'giris', 'kurtar', 'unuttum', 'yenile'].includes(path)) return out(err(404, 'Yok'));
  if (!await limit(ip, path === 'kayit' ? 'k' : 'g', path === 'kayit' ? 8 : 40, path === 'kayit' ? 36e5 : 6e5)) return out(err(429, 'Bu bağlantıdan çok deneme yapıldı, biraz sonra dene'));
  const u = userKey(b.ad); if (!u) return out(err(400, 'Kullanıcı adı 3-16 karakter: küçük harf, rakam, nokta, alt çizgi. Türkçe harf olmasın'));
  if (path === 'unuttum') {                                                // hesabın ya da e-postanın varlığını belli etmez
    if (!await limit(ip, 'p', 6, 36e5)) return out(err(429, 'Bu bağlantıdan çok kod istendi, bir saat sonra dene'));
    later((async () => { const m = await get(u).forgot(); if (m && await quota()) await post(m) })().catch(() => {})); return out({code: 200});
  }
  const to = path === 'kayit' && mail ? mailKey(b.eposta) : undefined; if (to === null) return out(err(400, 'E-posta adresi hatalı görünüyor'));
  if (path === 'yenile') return out(await get(u).reset(u, b.kod, b.sifre));
  return out(path === 'kayit' ? await get(u).signup(u, b.sifre, b.save, to) : path === 'giris' ? await get(u).login(u, b.sifre) : await get(u).recover(u, b.kod, b.sifre));
}
