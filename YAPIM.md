# Kapıda yapım planı

Volcano game prompt'unun (@woodxbt) çalışma düzeni, Kapıda'ya uyarlandı. Yapay zekâya her oturumda önce "Ana prompt" bölümünü ver, sonra sıradaki ayrıntı prompt'unu tek tek gönder.

## Ana prompt

**OYUN:** Tarayıcıda oynanan, üçüncü şahıs 3D kurye oyunu. three.js kullan. Boğazın iki yakasına yayılmış büyük bir şehirde kurye, paketi alıp süre dolmadan kapıya bırakır. Tek kareyi gören biri bir saniyede "kurye, motor, şehir, acele" demeli.

**KURYE:** Dikişli mont (firma renginde), beyaz kask, aynalı vizör, beş parmaklı eldiven, dizlik, kalın tabanlı bot, yansıtıcı şeritler. Arkada firma adı okunan çanta. Dizler ve kalça kasisi karşılar, üst gövde sakin kalır. Durunca ayağını yere basar.

**SÜRÜŞ:** Beş motor, farklı hız, fren ve dönüş. Yumuşak viraj hızı korur, sert fren gövdeyi öne iter. Yağmurda yol kayar. Klavye ve dokunma aynı işi yapar. Tuşa 50 ms içinde cevap verir.

**BASKI:** Süre, açlık, benzin, trafik ve paketin hassaslığı. Şehir saatle yaşar: 12-18 kalabalık, gece sakin. Bonus saat habersiz başlar.

**ŞEHİR:** Yenişehir (cam kuleler), Kulelerarası (gökdelenler), Eskiçarşı (kiremit çatılar), Limanbaşı (liman), Gülbahçe (parklar), Saatkulesi, Sahilkent ve üç köprü. Her semt tek bakışta ayırt edilmeli.

**PUAN VE GARAJ:** Para, yıldız ve firma puanı. Yedi firma, beş motor, on bir korna. Gerçek parayla satılan bir şey yok. Kayıt hesapta ve cihazda.

**EKRAN:** Açılış ekranı yaşayan oyunun kendisi. Sürerken yolu kapatan hiçbir şey olmaz.

**SIRA:** Önce 60 kare. Sonra tek bir caddeyi çok güzel yap. Sonra kurye ve hareketi. Sonra semtler teker teker. En son ses. Zamanın beşte biri sınama ve onarıma kalır.

## Ayrıntı prompt'ları

1. **YOL [ilk tur yapıldı]:** Asfalt düz renk olmasın: lastik izi, yama, çatlak, ince taş parıltısı. Alçak güneşte ve yağmurda ışığı yansıtsın. Üç ölçekte ayrıntı: 50 m, 5 m, yarım metre. Tekrar eden desen görünmesin.
2. **CEPHELER [tabelalar yapıldı]:** Okunan Türkçe tabelalar, vitrinde derinlik, tente, klima, balkon, çamaşır. Her semtin kendi malzemesi olsun. Yakından bakınca boş duvar kalmasın.
3. **HAVA [ilk tur yapıldı]:** Uzakta biriken ve güneşe bakınca ısınan pus. Bulut gölgesi, yağmurda su perdesi, ıslak yolda tabela ışığı.
4. **IŞIK [ilk tur yapıldı]:** İki ışık çarpışsın: gölgede soğuk mavi, güneşte sıcak turuncu. Alçak güneş, uzun gölge. Kurye koyu zeminde parlak, parlak zeminde koyu kalsın.
5. **HAREKET [ilk tur yapıldı]:** Gövde, baş ve kalçaya yay. Frende öne, gazda geriye. Virajın içine bakış, durunca etrafa bakış, iyi teslimatta kol kaldırma. Sırada: kapıya yürüyüp paketi elden verme.
6. **KAMERA [ilk tur yapıldı]:** 4-7 m arkada, alçak ve geniş açı. İleriye bakar, viraja yatar, hızla açılır. Duvara hiç girmez.
7. **SES:** Motorun devrine göre değişen ses, şehir uğultusu, martı, vapur düdüğü, yağmur. Müzik süre azaldıkça hızlansın. Kısa Türkçe laflar.
8. **YAŞAM:** Yürüyen, telefonla konuşan, tezgâh bekleyen insanlar. Kedi, güvercin, simitçi arabası. Hepsi trafiğe tepki versin.

## Her adımdan sonra

Aynı altı kareyi çek: açılış, gündüz cadde, gün batımı kavşak, viraj, gece, durak. Tam boyda bak. En zayıf on şeyi kötüden iyiye yaz, ilk üçünü düzelt. Aynı kareleri yeniden çekip yan yana koy. Daha iyi değilse geri al.

## En sonda

Bilgisayar, yatay telefon ve dik telefonda dene. On dakika oyna: kare süresi ve bellek düz kalmalı. Hedef 60 kare. Her şey tek sitede dursun, başka sunucuya istek gitmesin.

## Şu anki en zayıf on şey

1. İnsanlar basit ve yalnız yürüyor
2. Karakter ve araç modelleri sade, kumaş ve boya ayrıntısı az
3. Teslimat ve yakın geçişlerde sinema gibi kısa kamera anları yok
4. Kaldırımda çöp kutusu, durak, masa gibi eşya az
5. Motor sesi yapay
6. Radyoda sunucu konuşması ve reklam arası yok
7. Teslimatta kurye motordan inmiyor
8. Semtler renk olarak birbirine yakın
9. Yağmurda yolda ışık yansıması zayıf
10. Vitrin içi renkli kutucuklardan ibaret
