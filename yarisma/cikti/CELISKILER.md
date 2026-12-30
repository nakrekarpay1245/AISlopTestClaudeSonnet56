# Anlatım ve kilitli jüri çelişkileri

## Kesin çelişkiler

1. **Puan sistemi:** Anlatım 5 kategori × 10 puan = 50 toplam diyor (313–318. saniyeler). Kilitli `puanlar.json` 5 kategori × 20 puan = 100 toplam kullanıyor.
2. **Sıralama:** Anlatımın birincisi Sir (kayıt 3), kilitli jürinin birincisi Abis (klasör 9).
3. **Sumi toplamı:** Anlatımda Teknik 5, Görsel 4, Oynanış 3, Ses 7, Yaratıcılık 2 verilmiş; bunlar 21 eder. Anlatım ayrıca “Toplam 20” diyor (323–344. saniyeler; ikinci transkripsiyonla doğrulandı).
4. **Model adı:** Anlatımın Yankı açıklamasını STT “Xiaomi Vivo 2.6 Pro” olarak algıladı; `AIModelList.md` resmi adı “MiMo-V2.6-Pro” diyor. Bu bir STT belirsizliği de olabilir.
5. **Model adı:** Yılan Loop açıklamasını STT “Mini Max” olarak algıladı; liste “MiniMax M3” diyor. STT belirsizliği olabilir.

## Kayıt / klasör / model eşleşmesi ve sıralamalar

`kayit/numara.json` ve `kayit/ayar.mjs` kullanıldı. “Kilitli sıra” `puanlar.json` sıralamasıdır.

| Kayıt | Oyun | Doğrulanmış model | Anlatım sıra/toplam | Kilitli sıra/toplam |
|---|---|---|---|---|
| 1 | Ay Sarmalı | DeepSeek-V4.1-Flash (High) | 6 / 37 | 7 / 81 (klasör 8) |
| 2 | Kintsugi | Gemini 4 Hydrogen | 3 / 43 | 6 / 82 (klasör 1) |
| 3 | Sir | Claude Sonnet 5.6 | 1 / 46 | 9 / 78 (klasör 2) |
| 4 | KuyrukYıldızı | Hy4 Flash | 5 / 38 | 3 / 87 (klasör 6) |
| 5 | Pelagic | GPT-6 Luna | 9 / 22 | 10 / 75 (klasör 3) |
| 6 | Yıldız Yılanı | DeepSeek-V4.1-Flash (Max) | 4 / 42 | 5 / 83 (klasör 7) |
| 7 | Sumi | Amazon Ergo 1.0 | 10 / 20 (kategoriler 21) | 8 / 79 (klasör 5) |
| 8 | Abis | Kimi K3.1 Pro | 2 / 45 | 1 / 88 (klasör 9) |
| 9 | YılanLoop | MiniMax M3 | 7 / 36 | 4 / 84 (klasör 4) |
| 10 | Yankı | MiMo-V2.6-Pro | 8 / 31 | 2 / 88 (klasör 10) |

## Not

Transkript yerel Whisper small ile üretilmiştir; model adlarındaki bazı algılama hataları (`Sonet`, `Hydroge'n`, `High 4 Flash`) kesin anlatım hatası olarak sayılmamıştır. Nihai videoda hangi adların ekranda kullanılacağı ayrıca netleştirilmelidir. Anlatım kesilmeyecek, hızlandırılmayacak veya yeniden seslendirilmeyecek.

## Render kararı

Kullanıcının kilitli puan/sıralama seçimi gereği puan ve model açılış kartları kilitli sıraya göre düzenlendi. Bu, anlatımın eski sıralamasını düzeltmez; ses aynı zaman çizelgesinde korunur. İzleyiciye bu fark `youtube_aciklamasi.txt` içinde açıkça bildirilir.
