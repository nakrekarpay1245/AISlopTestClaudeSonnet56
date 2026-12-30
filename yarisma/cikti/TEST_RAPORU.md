# Kör jüri test raporu

Model adları ve yasaklı dosyalar açılmadan önce doldurulmuştur. Klasör numaraları oyun kimliğidir; model adı olarak kullanılmamıştır.

## Ortak yöntem

- On oyun `npm ci` ve `npm run build` ile derlendi. 4. klasördeki ilk kurulum hatası, bağımlılığın harici Chrome indirmesiydi; `PUPPETEER_SKIP_DOWNLOAD=1` ile yerel tarayıcı kullanılarak giderildi ve oyun hatası sayılmadı.
- Derlenmiş oyunlar yerel tarayıcıda açıldı. Menü, Enter/başlatma, yön tuşları, pauz, çarpışma/oyun sonu ve yeniden başlatma denendi.
- Google Fonts istekleri ortamın ağ kısıtından dolayı kapandığı için ikinci testte bu istekler yerel olarak nötrleştirildi. Bu nötrleştirmeden sonra on oyun için de iç konsol hatası ve sayfa hatası kaydedilmedi.
- Masaüstü ve 390×844 dokunmatik viewport testleri yapıldı. Menü/dokunma tepkisi alındı; yönlendirme için ayrıca kaynaktaki dokunmatik olay işleyicileri kontrol edildi.
- Kısa çarpışma testlerinde 2. klasörde skor 20/uzunluk 11, 5. klasörde skor 100, 8. klasörde skor 10, 9. klasörde skor 100/yem 1/uzunluk 9 ve 10. klasörde skor 20 görüldü. Diğer oyunlardaki yem/büyüme/skor kanıtı kök oyun görüntüleri ve oyun mantığıyla desteklendi.
- Ses dinlenmedi. Ses puanı; Web Audio API kodunun varlığı, kayıtların AAC kanalı ve teknik ses seviyeleriyle sınırlı olarak verildi.

## Klasör kanıtları

| Klasör | Derleme/akış | Pauz | Çarpışma, oyun sonu, yeniden başlama | Dokunmatik yön | Görsel not | Ses kanıtı |
|---|---|---|---|---|---|---|
| 1 | Başladı, yön tuşları çalıştı | P ile ekran görüntülendi | Başarılı | Menü dokunması var; yön kaydırma işleyicisi bulunamadı | Masaüstü güçlü; mobil üst HUD kırpılıyor | Web Audio; karşılık gelen kayıt ortalama -20,0 dB |
| 2 | Başladı, yön tuşları çalıştı | P ile ekran görüntülendi | Skor 20, uzunluk 11; yeniden başlama başarılı | Pointer yalnızca ses/audio odaklama; yön kaydırma yok | Zengin tema; yan panel ve mobil metinler yoğun | Web Audio; kayıt ortalama -22,5 dB |
| 3 | Başladı, yön tuşları çalıştı | Boşluk ile ekran görüntülendi | Oyun sonu ve yeniden başlama başarılı | Yön kaydırma işleyicisi bulunamadı | Minimal ve karanlık; küçük etiketler düşük kontrastlı | Web Audio; kayıt ortalama -27,9 dB (düşük seviye) |
| 4 | Başladı, yön tuşları çalıştı | P ile ekran görüntülendi | Oyun sonu ve yeniden başlama başarılı | Pointer yalnızca ses açma; yön kaydırma yok | Neon tema net; mobil menü yoğun | Web Audio; kayıt ortalama -19,1 dB |
| 5 | Başladı, yön tuşları çalıştı | P ile ekran görüntülendi | Skor 100; yeniden başlama başarılı | Yön kaydırma işleyicisi bulunamadı | Zarif fakat koyu ve küçük HUD | Web Audio; kayıt ortalama -22,6 dB |
| 6 | Başladı, yön tuşları çalıştı | P ile ekran görüntülendi | Oyun sonu ve yeniden başlama başarılı | Touch start/end ile kaydırma yönü var | Yıldızlı alan okunur; bazı küçük etiketler | Web Audio; kayıt ortalama -19,8 dB |
| 7 | Başladı, yön tuşları çalıştı | P ile ekran görüntülendi | Oyun sonu ve yeniden başlama başarılı | Yön kaydırma işleyicisi bulunamadı | Cilalı ve okunur masaüstü görünümü | Web Audio; kayıt ortalama -20,0 dB |
| 8 | Başladı, yön tuşları çalıştı | P ile ekran görüntülendi | Skor 10; yeniden başlama başarılı | Pointer yalnızca ses açma; yön kaydırma yok | Renkli ve okunur | Web Audio; kayıt ortalama -18,3 dB |
| 9 | Başladı, yön tuşları çalıştı | P/Escape ile destek var | Skor 100, yem 1, uzunluk 9; yeniden başlama başarılı | Dedicated dokunmatik oklar ve pulse düğmesi var | Zengin ancak yoğun/küçük metinli arayüz | Web Audio; kayıt ortalama -20,1 dB |
| 10 | Başladı, yön tuşları çalıştı | P ile ekran görüntülendi | Skor 20; yeniden başlama başarılı | Pointer swipe ile yön var | Duyarlı ve okunur arayüz | Web Audio; kayıt ortalama -20,3 dB |

## Kayıt sağlığı

On kaydın hepsi 1920×1080, 60 fps, en az 180 saniye ve AAC ses kanallıdır. Siyah bölüm başlangıcı bulunamadı. Donma algısı yalnızca kayıt sonlarındaki yaklaşık 1,6–7,8 saniyelik sabit oyun sonu/görüntü bölümlerindedir; ana oyun görüntüsü için yeniden kayıt yapılmadı. Ses ortalama seviyeleri -27,9 ile -18,3 dB arasındadır; hiçbiri sessiz değildir.

## Sınırlar

- Sesler dinlenemediği için ses kalitesi değil, teknik kanal/kod/seviye kanıtı puanlandı.
- Kısa otomasyon testleri uzun süreli soak testinin yerine geçmez.
- Dokunmatik yön eksikliği, orijinal promptun açık gereksinimi olduğu için oyun akışı kategorisinde cezalandırıldı; oyun tamamen çalışmadığı için tüm kategorilere 0 verilmedi.
