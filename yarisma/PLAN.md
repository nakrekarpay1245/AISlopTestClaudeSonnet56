# Plan ve zaman tahmini

## Ortam kontrolü (30.12.2026)

- Disk: yaklaşık 19 GB boş; RAM: 3,8 GB; CPU: 2 çekirdek.
- İnternet: GitHub erişilebilir. Sistem FFmpeg/tarayıcı yoktu; yerel npm araçları kuruldu.
- FFmpeg kısa test: 1920×1080, 30 fps, 60 kare, H.264: yaklaşık 0,59 saniye.
- Lokal Chromium + Puppeteer tarayıcı testi ve ekran görüntüsü başarılı.
- On oyun kaydı da en az 180 saniye ve AAC ses kanalı içeriyor; sağlık taraması sürüyor.

## Öncelik ve uygulama

1. Oyun kurulumu, derleme, tarayıcı testleri ve kör jüri puanları.
2. Anlatım kilidi sonrası zaman kodlu sahne planı ve oynatılabilir MP4.
3. Animasyon, logo, skor panosu ve son rötuşlar; çalışan sürümü bozmayacak şekilde.

## Tahmin

Anlatım dosyası kör jüri kilidine kadar açılmadığı için kesin süre henüz ölçülemedi. Geçici iş planı 12–15 dakikalık bir video varsayımıyla; ham video kodlama için 15–40 dakika, tarayıcı tabanlı animasyon ve testler eklendiğinde toplam 45–90 dakika olarak öngörülüyor. Kesin süre, anlatım transkripsiyonu ve sahne süreleri netleşince güncellenecek. Uzun işlerden önce kısa test yapılacak; çıktılar parçalara ayrılacak ve `yarisma/cikti/` içinde tutulacak.

Kalan kredi görünür değil; kesinti ihtimaline karşı her aşamada oynatılabilir ara çıktı ve `DURUM.md` tutulacak.
