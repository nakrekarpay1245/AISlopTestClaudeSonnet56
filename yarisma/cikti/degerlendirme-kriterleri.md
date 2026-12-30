# Kör jüri değerlendirme kriterleri

Puanlar oyun dosyaları veya model adları açılmadan önce belirlenmiştir. Her kategori 1–20 puandır; toplam en fazla 100 puan olur.

1. **Oyun akışı ve tepki (20):** Menü, klavye ve dokunma tepkisi, akıcı hareket, yem, büyüme, çarpışma, puan, ara verme ve yeniden başlatma. 20: eksiksiz ve akıcı; 1: temel işleyiş hatalı.
2. **Görsel okunabilirlik ve tasarım (20):** 1920×1080 ekranlarda oyun alanı, yem, yılan, puan ve menülerin görünürlüğü; tutarlı ve profesyonel görünüm. 20: mobilde de okunur ve net; 1: kullanılamaz.
3. **Oyun hissi ve zorluk dengesi (20):** Kontrol hassasiyeti, hız, yem yerleşimi, çarpışma geri bildirimi ve tekrar oynanabilirlik. 20: dengeli ve keyifli; 1: aşırı kolay/zor veya hissedilir biçimde hatalı.
4. **Ses ve geri bildirim (20):** Oyun sesleri, olay geri bildirimi ve teknik ses kanalı. Ses duyulamıyorsa değerlendirme kod ve ölçümlere dayanır. 20: net ve iyi eşlenmiş; 1: yok veya çalışmıyor.
5. **Kararlılık ve hatasızlık (20):** Konsol hataları, oyun sonu/yeniden başlatma kararlılığı, uzun süreli otomatik oyun ve çökme/takılma davranışı. 20: kararlı; 1: sık hata veya kilitlenme.

**Çözüm kuralı:** Aynı toplamda **kararlılık ve hatasızlık** kategorisi daha yüksek olan öne geçer; bunun da eşit olması durumunda **oyun akışı ve tepki** belirler. Her iki ölçüt de eşitse sıralama eşit kabul edilir; uydurma üstünlük verilmez.

Bir oyun kendi kaynak hatası nedeniyle açılmaz/çalışmazsa her kategoriye 0 verilir. Ortam kaynaklı sorunlar önce kendi ortamımızda giderilir; bot hatası oyuna mal edilmez. React/Vite/TypeScript iskeleti için ceza verilmez. Her puan somut test kanıtına dayanır.
