# YANKI

Küçük bir yılan. Büyük bir iz.

Kıvılcımları toplayan, büyüdükçe hızlanan inci moru bir yılanın gece bahçesindeki yolculuğu. Bütün çizimler, animasyonlar, parçacıklar ve sesler kodla üretilir. Yazı tipleri Google Fonts'tan alınmış ve yerel olarak projeye eklenmiştir; çalışma sırasında internet bağlantısı gerekmez.

## Çalıştırma

- Bağımlılıkları kur: `npm install`
- Geliştirme sürümünü aç: `npm run dev`
- Tarayıcıda terminalde gösterilen yerel adresi aç.

Üretim için `npm run build`, derlenmiş oyunu yerelde açmak için `npm run preview` kullanılır. `dist/` klasörü bir statik web sunucusuyla doğrudan yayınlanabilir.

## Kontroller

| Tuş | İşlev |
| --- | --- |
| Ok tuşları / WASD | Yön ver; başlangıçta yön vererek oyunu başlat |
| Enter | Başla, sonuçtan yeniden başla veya moladan devam et |
| Boşluk / P | Duraklat ve devam et |
| R | Yeni koşu başlat |
| M | Ses aç / kapat |
| F | Tam ekran aç / kapat |

Dokunmatik ekranda oyun alanını kaydırabilir veya ekrandaki yön düğmelerini kullanabilirsin.

## Oyun

- **Klasik:** Duvarlara ve kendi gövdene çarpmadan ilerle.
- **Sonsuz:** Kenarlar birbirine bağlanır; kendi gövdene dikkat et.
- Her kıvılcım 10 puan ve bir boy kazandırır.
- Her beş kıvılcımda ritim hızlanır.
- 1, 5 ve 15 kıvılcımda yolculuk hedefleri tamamlanır.
- Kişisel rekor ve en iyi beş koşu yalnızca bu tarayıcıda saklanır.
- Alan tamamen doldurulduğunda yolculuk kazanılır.

Oyun sekmesi görünüm dışına çıktığında otomatik olarak duraklar.

## Doğrulama

Geliştirme sunucusu 5173, üretim önizleme sunucusu 4173 portunda açıkken:

- `node scripts/engine-test.mjs` — çarpışma, yön kuyruğu, sınır-yem, mola ve tam alan zaferi
- `node scripts/smoke-test.mjs` — gerçek klavye akışı, yem yeme, kaybetme, yeniden başlatma ve kayıt
- `node scripts/playtest.mjs` — uzun klavye koşuları, hızlanma, kendine çarpma ve kenar geçişi
- `node scripts/render-test.mjs` — görsel baş hizası ve kesintisiz kenar çizimi
- `node scripts/production-test.mjs` — üretim sürümü, gerçek dokunmatik kaydırma, ses ve bozuk kayıt kurtarma
- `npx tsc --noEmit` — TypeScript kontrolü
