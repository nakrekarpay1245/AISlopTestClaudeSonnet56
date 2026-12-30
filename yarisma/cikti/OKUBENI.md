# Video teslim paketi

Erkan Yaprak için hazırlanan 10 model / aynı Snake promptu karşılaştırma videosunun oynatılabilir teslimidir.

## Oynatma

- Ana video: [`FINAL.mp4`](FINAL.mp4)
- Süre: 11:36 (696 saniye)
- Görüntü: 1920×1080, 30 fps, H.264 High / yuv420p
- Ses: AAC-LC, 48 kHz stereo
- Ses seviyesi: −14,2 LUFS entegre; true peak −0,5 dBFS
- Toplam video karesi: 20.880
- Küçük resim: [`thumbnail.png`](thumbnail.png)
- Bölüm zamanları: [`youtube_bolumler.txt`](youtube_bolumler.txt)
- Başlık önerileri: [`youtube_basliklari.txt`](youtube_basliklari.txt)
- Açıklama: [`youtube_aciklamasi.txt`](youtube_aciklamasi.txt)
- Kilitli puanlar: [`puanlar.json`](puanlar.json)
- Bölüm parçaları: [`parcalar/`](parcalar/)

## Kilitli sonuç

1. Abis — Kimi K3.1 Pro — 88/100
2. Yankı — MiMo-V2.6-Pro — 88/100
3. KuyrukYıldızı — Hy4 Flash — 87/100
4. YılanLoop — MiniMax M3 — 84/100
5. Yıldız Yılanı — DeepSeek-V4.1-Flash (Max) — 83/100
6. Kintsugi — Gemini 4 Hydrogen — 82/100
7. Ay Sarmalı — DeepSeek-V4.1-Flash (High) — 81/100
8. Sumi — Amazon Ergo 1.0 — 79/100
9. Sir — Claude Sonnet 5.6 — 78/100
10. Pelagic — GPT-6 Luna — 75/100

88 puanlık beraberlik, kilitli jüri kararına göre oyun akışı ve tepki kriterindeki 20 > 19 farkıyla çözüldü. Puan dosyasının SHA-256 değeri: `88d5f88bf9ffea0393154379830f561f96a5a8c9fa52a91f9adfc25cedd28d3a`.

## Önemli yayın notu

Mevcut `film.m4a` anlatımı eski 50 puanlık puanlama ve sıralamayı içeriyor. Kullanıcı kararıyla videodaki puan ve model açılış kartları kilitli 100 puanlık sonuçları ve `AIModelList.md` resmî model adlarını gösterir. Anlatım kesilmedi, hızlandırılmadı, sıralaması değiştirilmedi ve yeni TTS üretilmedi. Bu nedenle ses ile ekrandaki kilitli sonuçlar arasında bilinçli bir fark vardır; ayrıntılar [`CELISKILER.md`](CELISKILER.md) içinde.

## Doğrulama

- Final MP4 tam decode edildi; kod çözme hatası: 0.
- Video akışında 20.880 kare sayıldı.
- Siyah kare taraması: 0 algı.
- Orijinal anlatımla final sesinin zaman korelasyonu: 0,000 sn gecikme; 0–120 s korelasyon 0,9959, 570–690 s korelasyon 0,9998.
- Oyun kaynakları değiştirilmedi; mevcut kayıtlar kullanıldı.
- Commit, push veya PR yapılmadı.
- Final MP4 SHA-256: `aa83d7e74ea854a600e68ff96212960b9029d1538a1c843ddac96a13300ce75d`.
- Puan ve model açılış kartları kullanıcı seçen kilitli sıraya düzeltildi; 21 kontrol karesi görsel olarak doğrulandı.
