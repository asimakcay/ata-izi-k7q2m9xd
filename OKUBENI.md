# Ata İzi · Eskişehir Özel Atayurt Ortaokulu — kullanım ve yayınlama notu

Okul içi kullanım içindir; internette herkese açık yayımlanmaz. Bağımlılık yoktur, derleme gerekmez.

## Klasör yapısı
```
index.html  styles.css  app.js  build.py  OKUBENI.md
js/   puanlama.js (değiştirilmeden) · temel.js · test.js · sayfalar.js · rehber.js
veri/ test-icerik.json · meslek-index.json · meslek/<id>.json
      (isteğe bağlı) alanlar.json · lise-turleri.json · lise-turu-kabul-turleri.json · program-turu-tanimlari.json
      gelecegin-meslekleri.json · gelecegin-meslekleri-haberler.json · kaynaklar.json
      egitim-rotalari-tumu.json · mtal-ve-diger-alanlar.json
assets/ soru-gorselleri/ · meslek-fotograflari/ · maskot/ · school-type-images/ · gelecek/ · fonts/ · okul-logo.png
okul/ ogrenciler.csv (isteğe bağlı)
```
Veri koda gömülü değildir; uygulama dosyaları göreli yollardan okur. Eksik isteğe bağlı dosyalar sessizce atlanır.
Görseller yoksa alan rengi + alan ikonu gösterilir. Bu sürümde video yoktur.

## Çalıştırma
- **Yerel / okul bilgisayarı:** klasörde `python -m http.server 8000` → tarayıcıda `http://localhost:8000`
- **Okul sunucusu / özel GitHub Pages:** klasörü olduğu gibi yükle. Yönlendirme hash tabanlıdır (`#/meslekler/doktor`); sunucu ayarı gerekmez.
- **Çift tıklayarak (file://):** önce `python build.py` çalıştır (veri/js/ oluşturur). JSON'ları değiştirince yeniden çalıştır.

## Öğrenci listesi ve giriş
- `okul/ogrenciler.csv` (UTF-8, `;` ayırıcı): `no;ad;sınıf;şube;pin-hash`
  - Son sütun boşsa öğrenci ilk girişte kendi 4–6 haneli PIN'ini belirler.
  - 4–6 rakamsa düz PIN kabul edilir ve içe aktarılırken SHA-256 özetine çevrilir.
  - 64 haneli hex ise doğrudan `SHA-256("<no>:<PIN>")` olarak kullanılır.
- Liste açılışta otomatik okunur; ayrıca Rehber paneli → Öğrenciler'den tek tek ya da CSV ile eklenebilir.
- “Misafir olarak dene” kaydı yalnızca o cihazda tutar.
- 5 yanlış PIN → 15 dakika kilit. Rehber panelinden PIN sıfırlanabilir.

## Rehber paneli (`#/rehber`)
- Varsayılan PIN **0000**; ilk açılışta değiştirmek zorunludur (SHA-256 özeti saklanır).
- Sonuçlar: bu cihazdaki kayıtlar + öğrencilerin “Sonucumu dosyaya kaydet” ile aldığı `.json` dosyaları (çoklu içe aktarma).
- Sınıf/şube filtresi, sınıf özeti (alan dağılımı, tip adları), **CSV dışa aktarma** (UTF-8 BOM, `;`, formül enjeksiyonu korumalı):
  `Tarih;Ad;Sinif;Sube;Kademe;Alan1;Alan1_Puan;Alan2;Alan2_Puan;Alan3;Alan3_Puan;IlgiYonu1;IlgiYonu2;TipAdi;HedefMeslek;HedefMeslek_Yuzde`

## Depolama ve gizlilik
Önce `window.storage`, yoksa `localStorage`, o da yoksa bellek kullanılır (anahtar öneki `atayurt-mi:`).
Alt bilgide durum rozeti görünür. Hiçbir veri sunucuya gönderilmez; analitik/çerez yoktur.
Aynı tarayıcıyı paylaşan öğrenciler aynı cihaz kaydını görür; ortak bilgisayarda “Çıkış yap” kullanılmalıdır.

## Yazı tipleri ve logo
`assets/fonts/Baloo2.woff2` (ya da `Baloo2-VariableFont_wght.ttf`) ve `assets/fonts/Inter.woff2`
(ya da `Inter-VariableFont_opsz,wght.ttf`) varsa kullanılır; yoksa sistem yazı tipi. Okul logosu: `assets/okul-logo.png`
(yoksa `assets/logo-symbol.png`, o da yoksa ikon).

## Sınırlar
Sunucu özellikleri (yapay zekâ ile meslek yazısı yorumlama, “Meslekte 1 gün” talep formu, okul haritası/listeleri,
üniversite/bölüm sıralama verisi, e-posta) bu sürümde yoktur; ilgili yerlerde rehber öğretmene yönlendirme gösterilir.
Ödeme/paket/PDF satış ekranları yoktur; tüm içerik açıktır.

## Demo testi sonrası notlar (8 Aralık 2026)
- 146 ek meslek eklendi (toplam 468). Yeniden eklemek/güncellemek için: `python3 ../scripts/ek-meslekleri-ekle.py --build` (doğrular, idempotent).
- `assets/okul-logo.png` şu an yer tutucu: okulun gerçek logosuyla değiştirin.
- `build.py` artık `okul/ogrenciler.csv` ve Atabot pozlarını da paketler (file:// açılışında giriş çalışır). JSON/CSV değişince yeniden çalıştırın.
- Güvenlik: `okul/ogrenciler.csv`'de PIN sütununu boş bırakmayın; boşsa numarayı bilen ilk kişi PIN belirler.

## Ad, logo ve Atabot
- **Uygulama adı tek yerde:** `js/ayar.js` (`adBas: 'Ata'`, `adVurgu: 'İzi'`). Başlık, sekme adı, logo, alt bilgi, yazdırma başlığı ve veri dosyalarındaki `{{AD}}` yer tutucuları buradan gelir. Adı değiştirmek için yalnız bu dosyayı düzenleyin (statik `index.html` içindeki ilk metin yedektir, açılışta üzerine yazılır).
- **Okul logosu:** `assets/okul-logo.png` (şeffaf arka planlı). Değiştirmek için aynı adla koyun.
- **Atabot maskotu:** `assets/maskot/pozlar/<poz>-govde.webp` (selam, dusunuyor, merak, kutlama, sunum, destek) + `avatar.webp`; poz tanımı `assets/maskot/maskot-pozlari.json`. Eski baykuş dosyaları `assets/_eski-baykus/` altında saklanıyor.
