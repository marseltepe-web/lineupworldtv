# LINEUP WORLD TV — Global TV Streaming
**https://lineupworldtv.com**


Dünyanın her ülkesinden ücretsiz, herkese açık canlı TV kanallarını tek yerde toplayan web sitesi + kurulabilir uygulama (PWA).
12.600'den fazla kanal, 182 ülke (Çin: 381 kanal).

## Özellikler
**Açılış:** Yıldızlı uzayda dönen 3B dünya küresi. Ziyaretçi küreyi fareyle ya da parmağıyla çevirir, ülkesine dokunur, açılan karttan kanalı seçip hemen izler. Ülke arama ve yakınlaştırma da var.

**16 dil:** İngilizce, Çince, Rusça, İspanyolca, Fransızca, Portekizce, Türkçe, Almanca, Japonca, Hintçe, Arapça, Bengalce, Endonezce, Vietnamca, Urduca, Tayca (Arapça ve Urduca sağdan sola). Site, bilgisayarın ya da telefonun dilinde açılır; desteklenmeyen dillerde İngilizce açılır. Ziyaretçi dili sağ üstten değiştirebilir, seçim hatırlanır. Ülke ve dil adları da seçilen dilde görünür.

**İzleme:**
- Sinema modu (T tuşu)
- Resim içinde resim
- Mini oynatıcı: aşağı kaydırınca yayın köşede küçülür
- Tam ekran (F tuşu)
- Kumanda gibi kullanım: ↑ ↓ ile kanal değiştirme, rakam tuşlarıyla kanal numarası, ekranda kanal bilgisi
- Kalite, ses dili ve altyazı seçimi (yayın sunuyorsa)
- Televizyona yansıtma: Chrome'da Chromecast, Safari'de AirPlay
- Yayın kaydetme: Chrome, Edge ve Firefox'ta. Kayıt durdurulunca dosya inner. Kayıtlar yalnızca kişisel kullanım içindir.

**Kanal bilgisi:**
- Rozetler: HD/FHD/4K, bölge kısıtlı, 7/24 değil, aktarıcı gerekli, açılmadı
- Yayın diline göre filtre
- Kanal bilgisi paneli: ülke, dil, kategori, web sitesi, kaynaklar
- Yayın akışı: ayar gerekir, aşağıya bak

**Favoriler:**
- Her kanal kartının altında "☆ Favorilere ekle" düğmesi var; kürede ülke seçince açılan kanal listesinde de yıldız düğmesi bulunuyor.
- Favoriler sayfanın üstündeki **Favorilerim** şeridinde ve "Favoriler" sekmesinde toplanıyor.
- **Kendi kanalını ekle:** Ziyaretçi bir yayın adresi (.m3u8) ya da YouTube canlı yayın bağlantısı yapıştırıp kendi kanalını oluşturabiliyor. Kanal favorilere eklenir, yalnızca o cihazda saklanır ve istenirse silinebilir.

**Keşif:**
- Her ülke için öne çıkan kanallar
- Fareyle kartın üzerinde beklenince canlı önizleme
- "Şansıma kanal"
- Favoriler ve son izlenenler
- Fareyle döndürülebilen düz dünya haritası

**Yalnızca çalışanlar (varsayılan açık):** Tarayıcıda açılamayacağı belli olan kanallar listeden gizlenir: yalnızca güvensiz (http) bağlantısı olanlar, gece kontrolünde yanıt vermeyenler ve o cihazda açılmayanlar. Gizlenen sayısı listenin üstünde yazar. Kanal listesinin yanındaki anahtarla hepsi gösterilebilir.

**Gece yayın kontrolü:** GitHub'daki gece görevi kanal listesini güncelledikten sonra her yayını tek tek dener (`tools/check_streams.py`). Yanıt vermeyenleri ve tarayıcıdan doğrudan açılamayanları işaretler. Kontrol, GitHub'ın ABD'deki sunucularından yapıldığı için yalnızca kendi ülkesinde açılan yayınlar (Çin'deki operatör yayınlarının çoğu gibi) "yayın yok" olarak işaretlenir; yurt dışındaki izleyiciler için de durum zaten böyle.

**Sağlık kontrolü:** Açılmayan kanal o cihazda işaretlenir ve listenin sonuna iner. Bir kaynak açılmazsa sıradaki otomatik denenir. Ziyaretçiler "Çalışmıyor mu?" düğmesiyle bildirim yapabilir.

## Yayına alma (önerilen: Cloudflare Pages + GitHub)
Neden bu ikili: Cloudflare Pages'in ücretsiz planında bant genişliği sınırsız; alan adı, site ve aktarıcı tek hesapta toplanıyor. GitHub ise kodu saklıyor ve her gece kanal listesini güncelleyip yayınları kontrol ediyor. Her güncellemeden sonra Cloudflare siteyi kendiliğinden yeniden yayınlıyor.

**1. Cloudflare hesabı ve alan adı**
- dash.cloudflare.com adresinden ücretsiz hesap aç.
- Domain Registration › Register Domains bölümünden `lineupworldtv.com` adresini satın al.

**2. Kodu GitHub'a yükle**
- github.com'da yeni bir depo aç (Public, adı ör. `lineupworldtv`).
- "uploading an existing file" ile klasörün içeriğini sürükle-bırak. Web arayüzü tek seferde 100 dosya aldığı için `flags` klasörünü ikinci seferde yükle. Gizli `.github` klasörünü görmüyorsan "Add file › Create new file" ile `.github/workflows/update-catalog.yml` adını verip içeriğini yapıştır. GitHub Desktop kullanırsan hepsi tek seferde gider.
- Settings › Actions › General › Workflow permissions › **Read and write permissions** › Save.
- Actions › "Kanal kataloğunu güncelle" › **Run workflow**: ilk kanal güncellemesini ve yayın kontrolünü hemen yapar (20-60 dk sürebilir).

**3. Siteyi Cloudflare Pages'e bağla**
- Cloudflare › Workers & Pages › Create › **Pages** › Connect to Git › GitHub hesabını bağla › depoyu seç.
- Framework preset: **None**; Build command: **boş**; Build output directory: **/** › Save and Deploy.
- Site birkaç dakikada `lineupworldtv.pages.dev` adresinde açılır.
- Proje › Custom domains › `lineupworldtv.com` ve `www.lineupworldtv.com` ekle. Alan adı aynı hesapta olduğu için DNS ve SSL kendiliğinden ayarlanır.

**4. Aktarıcıyı kur (önerilir)** — aşağıdaki bölüm.

Bu yolda GitHub Pages'i açmana gerek yok; `CNAME` dosyası yalnızca GitHub Pages içindir, Cloudflare'de zararsızdır. `_headers` dosyası Cloudflare'e önbellek ayarlarını söyler.

**Alternatif: GitHub Pages.** Settings › Pages › Branch: main ile de yayınlanabilir; DNS kayıtları: A @ 185.199.108.153 / .109 / .110 / .111, CNAME www › `KULLANICI.github.io`. Ama aylık 100 GB yumuşak bant sınırı var ve ticari kullanım için tasarlanmamış.

Bilgisayarda denemek için `index.html` dosyasına çift tıklaman yeterli (YouTube kanalları için `python3 -m http.server` ile http://localhost:8000).

## Güvensiz (http) yayınlar için aktarıcı — önerilir
Kanalların yaklaşık %15'inin (1.859 kanal) yalnızca `http://` adresi var. Çin'de bu oran daha yüksek: 381 kanalın 105'i doğrudan açılıyor. HTTPS sitelerde tarayıcı bu bağlantıları engeller. Bunları açmak için ücretsiz bir aktarıcı kur:
1. https://dash.cloudflare.com › Workers & Pages › Create › Worker
2. `proxy/worker.js` dosyasının içeriğini yapıştır › Deploy. Dosyada yalnızca lineupworldtv.com'a izin verildiği için aktarıcıyı başkaları kullanamaz.
3. Worker › Settings › Domains & Routes › Add › Custom domain: `proxy.lineupworldtv.com`
4. `config.js` içindeki `proxy` alanına `'https://proxy.lineupworldtv.com'` yaz.

Aktarıcı, tarayıcıdan erişime kapalı (CORS) bazı https yayınları da açar. Ücretsiz planda günde 100.000 istek sınırı var; çok ziyaretçin olursa ücretli plana geçmen gerekebilir.

## Kendi kanalını ekleme (ör. Koza TV)
Kanal listesinde olmayan bir kanalı `custom-channels.js` dosyasına ekle. Dosyada Koza TV örnek olarak duruyor; kopyalayıp düzenlemen yeterli. Bu dosya gece güncellemesinde değişmez.
- **Yayın adresi:** Doğrudan bir yayın adresi (`.m3u8`) ya da bir YouTube canlı yayını olabilir.
- **YouTube için:** Kanalın canlı yayın adresini yaz: `https://www.youtube.com/channel/UC.../live`. Video kimliği yayın her yeniden başladığında değişir, kanal adresi değişmez.
- **YouTube sınırları:** Kayıt, kalite seçimi ve Chromecast YouTube yayınlarında çalışmaz. Bunların yerine YouTube'un kendi düğmeleri kullanılır. Ayrıca YouTube yayınları yalnızca site bir web adresinden açıldığında oynar; bilgisayardaki dosyaya çift tıklayınca oynamaz.

## Yayın akışı (şimdi / sonra)
`config.js` içindeki `epg` alanına bir XMLTV adresi yaz (.xml veya .xml.gz). Kanal kimlikleri iptv-org ile aynı olmalı, örneğin `CCTV1.cn` ya da `TRT1.tr`. iptv-org/epg aracıyla kendi yayın akışı dosyanı üretebilirsin. Alan boşsa bu bölüm görünmez.

## "Çalışmıyor" bildirimleri
`config.js` içindeki `reportUrl` alanına bildirimlerin gönderileceği bir adres yaz, örneğin bir Formspree formu. Boşsa bildirimler yalnızca ziyaretçinin cihazında tutulur ve o kanal onun listesinde sona iner.

## Uygulama olarak kurma
- **Android / Chrome / Edge:** Sitedeki "Uygulamayı yükle" düğmesi.
- **iPhone:** Safari › Paylaş › Ana Ekrana Ekle.
- **Mağaza paketleri:** https://www.pwabuilder.com adresine `https://lineupworldtv.com` yaz; oradan Google Play, Microsoft Store ve iOS paketlerini indirebilirsin.

## Notlar
- LINEUP WORLD TV hiçbir yayını barındırmaz; yalnızca internette herkese açık yayınlanan kanalların bağlantılarını listeler (kaynak: github.com/iptv-org/iptv). Yetişkin içerikli ve kaldırılması istenen kanallar listeye alınmaz.
- Bazı kanallar yalnızca kendi ülkesinden izlenebilir. Örneğin Çin kanallarının bir kısmı yurt dışında açılmaz.
- Ticari kullanım düşünüyorsan her kanalın yayın haklarını ayrıca kontrol et.

## Dosyalar
| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `style.css` | Sayfa ve tasarım |
| `app.js` | Uygulama: oynatıcı, kanal listesi, harita, kayıt, yansıtma |
| `globe.js`, `globe-data.js` | Açılıştaki 3B küre ve dünya haritası verisi |
| `i18n.js` | 7 dilde arayüz metinleri |
| `custom-channels.js` | Elle eklenen kanallar (Koza TV burada) |
| `config.js` | Aktarıcı, yayın akışı ve bildirim ayarları |
| `catalog.js` | Kanal kataloğu (her gece güncellenir; yoksa liste doğrudan iptv-org'dan çekilir) |
| `extra.json` | Kanal kimliği olmayan yayınlar; catalog.js'e eklenir |
| `tools/` | Kataloğu üreten betikler |
| `proxy/worker.js` | Cloudflare aktarıcısı |
| `lib/` | hls.js, d3-geo, topojson |
| `_headers` | Cloudflare Pages önbellek ayarları |
| `CNAME`, `robots.txt`, `sitemap.xml` | Alan adı (lineupworldtv.com) ve arama motorları |
| `flags/` | Ülke bayrakları |
| `sw.js`, `manifest.webmanifest`, ikonlar | Çevrimdışı çalışma ve uygulama kurulumu |
