# Kararlar

- Model adları puan kilidine kadar kullanılmayacak; kör jüri kuralı uygulanacak.
- Oyun kaynakları değiştirilmeyecek.
- Nihai ses olarak yalnızca önceden kaydedilmiş anlatım kullanılacak; yeni TTS üretilmeyecek.
- Kör jüri puanları model adları açılmadan önce kilitlendi. puanlar.json SHA-256: 88d5f88bf9ffea0393154379830f561f96a5a8c9fa52a91f9adfc25cedd28d3a
- 9 ve 10. klasör 88 toplamda eşitlendi; kararlılık eşit olduğu için oyun akışı (20 > 19) ile 9. klasör birinci oldu.
- Ses değerlendirmesi dinleme yerine Web Audio kodu, AAC kanalı ve teknik seviyelere dayandı.
- Dokunmatik yön desteği orijinal prompt gereksinimi olduğundan eksik olan oyunlarda oyun akışı puanı düşürüldü.
- Model eşleşmesi `kayit/numara.json` ve `kayit/ayar.mjs` ile doğrulandı; `PROJE_HARITASI.md` eski/oyun sıralamasıyla örtüşmediği için kullanılmadı.
- AIModelList birincil model adları kullanıldı; Hy4 için listede verilen “Hy4.1 Flash” aliası not edildi.
- Anlatım için yerel Whisper small modeli kullanıldı; model SHA-256: ca732cb1379efc49417d028465f543d83a39de2c61f3027678de103dc404ce73.
- Listede Claude modeli bulunduğu için videonun giriş kartında kullanıcı talebine uygun olarak “Jüri de Claude” ifadesi açıkça yer alacak. Bu ifade videodaki kurgusal jüriye aittir; asistanın model kimliğini açıklamaz.
- Kullanıcı çelişki sorularına yanıt verdi: kilitli 100 puanlık jüri ve sıralama, Sumi için kilitli sonuç ve AIModelList resmi adları esas alınacak.
- Anlatımın eski 50 puanlık sıralaması ses olarak korunacak; ekranda kilitli sonuçlar gösterilecek ve yayın notuyla çelişki açıklanacak.
- Video 1920×1080, 30 fps, H.264 + AAC, 696 saniye olarak planlandı. İlk 4 saniye yerel Three.js animasyonu; diğer sahneler HTML/CSS/SVG kartlar ve oyun kayıtlarıyla deterministik FFmpeg render’ı.
- Model adları/logoları anlatımın kör açılış kurgusunu bozmaması için yalnızca model açılış bölümlerinde gösterilecek; puan kartları önce oyun ve kilitli kategorileri gösterecek.
- Puan ve model açılış sahneleri kullanıcı seçen kilitli sıralamaya göre düzeltildi: kayıt sırası [8,10,4,9,6,2,1,7,3,5]. Anlatımın eski sıralamasıyla görsel sıralama arasındaki fark `cikti/CELISKILER.md` ve YouTube açıklamasında korunacak.
