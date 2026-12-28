# Kapıda

3D şehir kuryesi oyunu. Aynı depo hem web sitesini hem iPhone uygulamasını üretir: oyun `Web/`, sunucu `server/`, uygulama `App/`.

## Web yayını: site, giriş, kayıt ve çok oyunculu (Cloudflare)

Hepsi tek seferde yayınlanır, bilgisayarın açık kalması gerekmez.

1. dash.cloudflare.com'da ücretsiz hesap aç.
2. Workers & Pages → Create → Import a repository → bu depoyu seç.
3. Proje adı `kapida`. Kök klasörü boş bırak (`/`). Deploy komutu `npx wrangler deploy`. Yayınla.
4. Worker → Settings → Variables and Secrets → `ADMIN_KEY` adlı bir **Secret** ekle, en az 12 karakter, başka yerde kullanmadığın bir anahtar.
5. Verilen adres (`https://kapida.HESABIN.workers.dev`) oyunun kendisidir. `/canli` eklenince `{"ok":true}` dönmeli.
6. Kendi alan adın için: Worker → Settings → Domains & Routes → Custom Domain.

- `/yonetim`: bildirimler ve yasaklar, ADMIN_KEY ile açılır.
- `BANNED_WORDS` değişkeni: ek yasaklı kelimeler, virgülle.
- Her `git push` siteyi kendiliğinden günceller.
- Denemek için bilgisayarda: `npx wrangler dev`.

### Hesaplar

Kullanıcı adı, e-posta ve şifre. Kayıtta doğrulama kodu istenmez; şifre yenileme ve e-posta değiştirme koda bağlıdır. E-posta gönderimi kapalıyken e-posta yerine kurtarma kodu kullanılır. Şifreler geri çevrilemez biçimde (PBKDF2, 600.000 tur) saklanır. Oyuncu hesabını garajdan silebilir.

### Şifre yenileme e-postası (Resend)

Worker → Settings → Variables and Secrets altına ikisi de eklenince özellik kendiliğinden açılır, biri yoksa oyunda görünmez.

1. Resend hesabında siparisgeldi.net onaylı, ek DNS kaydı gerekmez. Günlük 100 e-posta hakkı ortak; oyun günde en çok 40 kod gönderir.
2. `RESEND_KEY`: Resend → API Keys, yalnız gönderim yetkili anahtar. Türü **Secret**.
3. `MAIL_FROM`: örnek `Kapıda <kapida@siparisgeldi.net>`. Türü **Secret** seç; düz metin değişkenleri sonraki yayında silinir.

### iPhone uygulamasını aynı hesaba bağlama

Uygulama `https://kapida.canakboyraz.workers.dev` adresine bağlanır. Adres değişirse `Web/index.html` içindeki `window.KAPIDA_SERVER` satırını güncelle ve uygulamayı yeniden derle.

## iPhone uygulaması (Codemagic + TestFlight)

Düzen Bağlantı Tutucu ile aynı, Mac gerekmez.

1. **Site adresi:** `Web/index.html` içindeki `window.KAPIDA_SERVER` satırında yayındaki site adresi yazılı (`https://kapida.canakboyraz.workers.dev`).
2. **Bundle ID:** developer.apple.com → Identifiers → + → App IDs → App → `com.canakboyraz.kapida`. Ek yetenek gerekmez.
3. **Uygulama kaydı:** App Store Connect → Uygulamalar → + → Yeni Uygulama → iOS, birincil dil Türkçe, bu Bundle ID. "Kapıda" adı alınmışsa "Kapıda: Şehir Kuryesi" dene.
4. **Profil:** developer.apple.com → Profiles → + → App Store Connect → bu Bundle ID → mevcut Distribution sertifikası. Sonra Codemagic → Team settings → Code signing identities → iOS provisioning profiles → Fetch profiles. Referans adı: `kapida_appstore`.
5. **Codemagic:** Add application → bu depo → codemagic.yaml → `main`. API anahtarı `kickoff_asc`, sertifika `kickoff_distribution`.
6. **TestFlight:** derleme işlenince Dahili Test grubuna kendini ekle, iPhone'dan yükle.

Mağazadaki sürümden sonra `project.yml` içindeki `MARKETING_VERSION` artırılır.

## App Store'a çevrimiçi sürümü göndermeden önce

- Gizlilik politikası adresi: sitenin `/gizlilik` sayfası. Bu sayfaya ve uygulama kaydına bir iletişim adresi ekle.
- App Privacy: kullanıcı kimliği, kullanıcı içeriği (sohbet) ve oyun verisi yanıtlarını işaretle; izleme yok.
- Yaş anketinde kullanıcılar arası mesajlaşmayı belirt. Bildirimleri her gün kontrol et.
