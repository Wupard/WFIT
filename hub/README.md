# Wupard Hub

Wupard'ın tek sayfalık uygulama kataloğu. Hub, Ryven ve Zyro ayrı Vercel projelerinden güncellenebilir.

## Yerel derleme

Node.js 22 veya üzeriyle `node build.mjs --local` çalıştır. Statik çıktı `.vercel/output/static` dizinindedir. Üretim rotaları `.vercel/output/config.json` dosyasına yazılır.

Yeni bir ürün için [src/apps.mjs](src/apps.mjs) dosyasına kayıt ekle. `logo` ve `banner.src` yolları için dosyaları `src/assets/` altına koy, URL'leri `/hub-assets/` ile başlat. `banner` null ise yer tutucu gösterilir. Görsel eklenince `src`, `alt`, `width` ve `height` değerlerini tanımla. Yayındaki ürünler için `status: 'active'` ve `action` düğme metnini kullan, ileride açılacak ürünler için `status: 'upcoming'` kullan.

Zyro kartındaki ekran görüntüsü mevcut yayının misafir panosundan alınmıştır. Kart bağımsız Zyro origin'ine bağlantı verir. Mevcut Zyro kodu kök kapsamda servis çalışanları kaydettiği için yeni karttan açılan sürüm kendi origin'ini kullanır. Tarihî `/zyro/` ve `/windex/` istekleri mevcut upstream'lerine iletilir. `/Zyro` ve diğer harf varyantları eski Zyro adresine yönlenir.

## Yayına alma sırası

1. [Wupard/Ryven](https://github.com/Wupard/Ryven) reposundaki Ryven dalını ayrı Vercel projesine bağla. Ryven README dosyasındaki proje kökü, ortam değişkenleri ve Firebase ön izleme ayarlarını uygula. Standalone yayın adresinde `/Ryven/`, `/Ryven/workout`, `/Ryven/manifest.webmanifest`, `/Ryven/sw.js` ve bunların kullandığı statik dosyaları kontrol et.
2. WFIT reposunu ayrı bir Hub Vercel projesine bağla. **Root Directory** değerini `hub`, **Framework Preset** değerini `Other` seç. **Output Directory** için override kullanma. `RYVEN_ORIGIN` değerini doğruladığın Ryven HTTPS origin'ine, yol eklemeden, ayarla. Build Output API dosyalarını `node build.mjs` üretir.
3. Hub Preview üzerinden `/Ryven`, `/ryven/`, antrenman alt sayfası, yenileme, statik dosyalar, Auth ve PWA kapsamını kontrol et. Preview origin'i için ayrı Firebase oturumu kullanılır. Ön izlemedeki uygulama adresinin görünen kısmı Hub üzerinde `/Ryven/` olarak kalmalı. Bilinmeyen varlıklar 404 dönmeli. Eski WFIT kurulumu olan profilde PWA geçişini ve eski kayıtlarla açılışı da doğrula.
4. Ryven giriş ve kayıt testleri geçtikten sonra Vercel'de `wupard.xyz` alan adını eski WFIT projesinden doğrulanmış Hub projesine geçir. Canlı ortamda aynı Auth, veri ve PWA testlerini yinele. Geri dönüş gerekirse alan adını önceki WFIT Production dağıtımına bağla. [Kaynak geri dönüş dalı](https://github.com/Wupard/WFIT/tree/codex/wfit-pre-ryven), canlı WFIT temel sürümünü işaret eder.

Hub `/sw.js` üzerinden önceki WFIT kök servis çalışanını kaldırır ve yalnızca ona ait Workbox önbelleğini temizler. Hub kendi servis çalışanını kaydetmez. Önceki manifest adresi Ryven manifestine gider. Firebase'in mevcut `/__/auth` iletimi de sürer.
