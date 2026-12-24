/* Ata İzi · Eskişehir Özel Atayurt Ortaokulu — uygulama girişi
 * Veri yükleme (göreli yollar), hash tabanlı yönlendirme, ana sayfa, üst çubuk ve adım göstergesi.
 * Bağımlılık yok; derleme gerekmez. Yerelde:  python -m http.server  →  http://localhost:8000
 */
(function () {
  'use strict';
  const MI = window.MI;
  const { el, ikon, Depo, Oturum } = MI;
  const kok = () => document.getElementById('ana-icerik');

  /* ======================= Veri ======================= */
  async function veriYukle() {
    const [icerik, index, alanlarEk] = await Promise.all([
      MI.Veri.yukle('veri/test-icerik.json'),
      MI.Veri.yukle('veri/meslek-index.json'),
      MI.Veri.yukle('veri/alanlar.json', true),
    ]);
    const hamListe = Array.isArray(index) ? index : (index && (index.meslekler || index.liste)) || [];
    const meslekler = hamListe.map((m) => {
      const alanIdleri = (m.ilgiKategoriIds && m.ilgiKategoriIds.length ? m.ilgiKategoriIds : (m.alanlar || []).map((a) => (typeof a === 'string' ? a : a.id))).filter(Boolean);
      return { ...m, alanlar: alanIdleri, ilgiKategoriIds: alanIdleri, kisa: m.kisa || m.kisaTanim || '', katalogDurumu: m.katalogDurumu || 'onaylandi' };
    });
    // alanlar: test-icerik.json esas; veri/alanlar.json varsa yalnızca eksik alanları tamamlar
    const ekListe = Array.isArray(alanlarEk) ? alanlarEk : (alanlarEk && (alanlarEk.alanlar || alanlarEk.liste)) || [];
    const alanlar = icerik.alanlar.map((a) => { const e = ekListe.find((x) => x.id === a.id) || {}; return { ...e, ...a }; });

    const d = MI.durum;
    d.icerik = icerik;
    d.meslekler = meslekler;
    d.meslekById = new Map(meslekler.map((m) => [m.id, m]));
    d.alanlar = alanlar;
    d.alanById = new Map(alanlar.map((a) => [a.id, a]));
    d.kesifKategoriById = new Map(icerik.meslek_kesfi.kategoriler.map((k) => [k.soruKategoriId, k]));
    // puanlama.js — değiştirilmeden kullanılır
    d.P = window.Puanlama.olustur(icerik, meslekler);
  }

  /* ======================= Üst çubuk ======================= */
  function menuGuncelle() {
    const a = document.getElementById('ogrenci-menu');
    if (!a) return;
    const k = Oturum.kullanici();
    MI.temizle(a);
    if (k && !k.misafir) a.append(ikon('kullanici'), ' ', (k.ad || 'Öğrenci').split(/\s+/)[0]);
    else if (k && k.misafir) a.append(ikon('kullanici'), ' Misafir · Giriş yap');
    else a.append('Öğrenci girişi');
  }
  function adimGostergesi(aktif) {
    const nav = document.getElementById('adim-gezinme');
    if (!aktif) { nav.hidden = true; document.body.classList.remove('adimli'); return; }
    nav.hidden = false;
    document.body.classList.add('adimli');
    const adimlar = ['Kendini tanı', 'İlgi alanların', 'Eğitim yolları', 'Sonuç'];
    MI.temizle(nav).append(el('ol', null, adimlar.map((t, i) => el('li', { class: i + 1 === aktif ? 'aktif' : i + 1 < aktif ? 'gecti' : '', 'aria-current': i + 1 === aktif ? 'step' : null },
      el('span', { class: 'adim-no' }, '0' + (i + 1)), el('span', { class: 'adim-ad' }, t)))));
  }

  /* ======================= Ana sayfa ======================= */
  function anaSayfa(k) {
    MI.sayfaBasligi('');
    const o = Oturum.aktif();
    const kullanici = Oturum.kullanici();
    const devam = o && !o.tamamlandi && (o.cevaplar.length || o.asama !== 'form' || o.hedef !== null);
    const basla = () => {
      if (!kullanici) return (location.hash = '#/ogrenci/giris');
      Oturum.yeni();
      MI.yonlendir('#/basla');
    };
    const ic = I().urun_tanitim || [];
    const ucretsizMi = (t) => /\b\d[\d.]*\s*TL\b|paket|ödeme|uzman görüşmesi|kurum/i.test(t);
    const nasil = () => MI.modal('Nasıl çalışır?', el('div', { class: 'nasil' },
      ic.filter((x) => !ucretsizMi(x.metin)).map((x) => el('section', null, el('h3', { class: 'kucuk-baslik' }, x.baslik), el('p', null, x.metin))),
      el('p', { class: 'ipucu' }, 'Okul sürümünde tüm içerik açıktır; veriler yalnızca bu cihazda tutulur.')), { genis: true });

    const heroGorsel = el('div', { class: 'hero-gorsel' });
    const hImg = el('img', { src: 'assets/kurumlar/hero-cihazlar-lise.webp', alt: '', class: 'hero-illus', decoding: 'async' });
    hImg.addEventListener('error', () => {
      hImg.remove();
      heroGorsel.classList.add('kolaj-modu');
      heroGorsel.append(...MI.durum.alanlar.slice(0, 6).map((a, i) => el('span', { class: 'kolaj-hucre', css: { ...MI.renkCss(a.renk), '--i': String(i) } },
        MI.resim(MI.alanFoto(a), '', 'kapla'), el('span', { class: 'kolaj-ikon' }, ikon(a.ikon)))));
    });
    heroGorsel.append(hImg);

    const adimKartlari = [
      ['Kendini tanı', 'Adını ve sınıfını yaz; 10 kısa soruyla seni tanıyalım.', 'kullanici'],
      ['İlgi alanların', 'Fotoğraflı sorularda yapmaktan hoşlandığın etkinlikleri seç.', 'sparkles'],
      ['Eğitim yolları', 'Alanlara giden lise türlerini ve eğitim yollarını incele.', 'yol'],
      ['Sonuç', 'Öne çıkan ilgi alanlarını, ilgi profilini ve örnek meslekleri gör.', 'hedef'],
    ];
    const sss = (I().sss || []).filter((s) => !ucretsizMi(s.soru + ' ' + s.cevap));

    MI.temizle(k).append(
      el('section', { class: 'ana-hero' },
        el('div', { class: 'ana-hero-ic' },
          el('div', { class: 'ana-hero-sol' },
            MI.ustEtiket('Eskişehir Özel Atayurt Ortaokulu · Meslek keşfi'),
            el('h1', { class: 'ana-baslik' }, 'Geleceğinde senin ', el('span', { class: 'iz' }, 'İZ'), '’in olsun.'),
            el('p', { class: 'ana-aciklama' }, 'İlgi alanlarını, meslekleri ve lise seçeneklerini adım adım keşfet. Doğru ya da yanlış cevap yok; bu bir keşif yolculuğu.'),
            el('div', { class: 'hero-dugmeler' },
              devam ? MI.pill('DEVAM ET', null, 'gradyan', { ok: true, onclick: () => MI.yonlendir(MI.devamYolu(o)) }) : null,
              MI.pill(devam ? 'Yeniden başla' : 'BAŞLA', null, devam ? 'ikincil' : 'gradyan', { ok: !devam, onclick: basla }),
              el('button', { class: 'nasil-dugme', type: 'button', onclick: nasil }, el('span', { class: 'nasil-ikon' }, ikon('soru')), 'Nasıl çalışır?')),
            o && o.tamamlandi ? el('p', null, el('a', { class: 'metin-dugme', href: '#/sonuc' }, 'Son sonucumu gör', ikon('ok-sag'))) : null),
          heroGorsel)),
      el('section', { class: 'sayfa' },
        el('ol', { class: 'adim-kartlari' }, adimKartlari.map(([b, t, ik], i) => el('li', { class: 'adim-kart' },
          el('span', { class: 'adim-rakam' }, '0' + (i + 1)), el('div', null, el('h2', { class: 'kucuk-baslik' }, b), el('p', null, t)), el('span', { class: 'adim-ikon' }, ikon(ik))))),
        el('div', { class: 'ana-kesfet' },
          el('a', { class: 'kart ana-link', href: '#/meslekler' }, ikon('briefcase', 'buyuk-ikon'), el('h2', { class: 'kucuk-baslik' }, 'Tüm meslekleri incele'), el('p', null, MI.durum.meslekler.length + ' meslek: ne iş yaptıkları, eğitim yolları ve bir günleri.')),
          el('a', { class: 'kart ana-link', href: '#/gelecegin-meslekleri' }, ikon('sparkles', 'buyuk-ikon'), el('h2', { class: 'kucuk-baslik' }, 'Geleceğin mesleklerini keşfet'), el('p', null, 'Mesleklerin nasıl değiştiğini ve öne çıkan becerileri gör.')),
          el('a', { class: 'kart ana-link', href: '#/lise-turleri' }, ikon('okul', 'buyuk-ikon'), el('h2', { class: 'kucuk-baslik' }, 'Lise türleri'), el('p', null, 'Dokuz lise türünü, nasıl girildiğini ve eğitim ortamını incele.')),
          el('a', { class: 'kart ana-link', href: '#/alanlar' }, ikon('palette', 'buyuk-ikon'), el('h2', { class: 'kucuk-baslik' }, '15 ilgi alanı'), el('p', null, 'Dijital Dünya’dan Spor ve Hareket’e alanları ve mesleklerini gör.'))),
        sss.length ? MI.bolum('Sık sorulan sorular', sss.map((s) => el('details', { class: 'acilir' }, el('summary', null, s.soru), el('p', null, s.cevap)))) : null,
        MI.uyariNotu('İlgi keşfi bir yetenek ölçümü değil; nelerden hoşlandığını görmene yardımcı olur.')));
    MI.Baykus.sayfa(devam ? 'Tekrar hoş geldin! ‘DEVAM ET’ düğmesiyle keşfine kaldığın yerden devam edebilirsin.' : 'Merhaba! İlgi alanlarını, meslekleri ve lise seçeneklerini birlikte keşfedelim. Hazırsan başlayalım!', 'selam',
      ['Sitenin nasıl işlediğini merak edersen ‘Nasıl çalışır?’ bağlantısına bakabilirsin.', 'Acele yok; hazır olduğunda başlayabilirsin.', 'Üstteki adımlar nerede olduğunu gösteriyor: Kendini tanı, İlgi alanların, Eğitim yolları, Sonuç.']);
  }
  const I = () => MI.durum.icerik;

  function bulunamadi(k) {
    MI.sayfaBasligi('Sayfa bulunamadı');
    MI.temizle(k).append(el('div', { class: 'sayfa dar' }, el('div', { class: 'kart orta' },
      el('h1', { class: 'sayfa-baslik' }, 'Aradığın sayfayı bulamadık'),
      el('p', null, 'Bağlantı değişmiş ya da yanlış yazılmış olabilir.'),
      el('div', { class: 'form-dugmeler orta' }, MI.pill('Ana sayfaya dön', '#/', 'birincil'), MI.pill('Tüm meslekler', '#/meslekler', 'ikincil')))));
    MI.Baykus.sayfa('Bu sayfayı bulamadım. Ana sayfadan devam edebilirsin.', 'dusunuyor');
  }

  /* ======================= Yönlendirici ======================= */
  const dc = (x) => { try { return decodeURIComponent(x); } catch (_) { return x; } };
  // 24 Aralık 2026: Meslek İzi'nin yeni kataloğuyla aynı olan okul-eki kopyaları kaldırıldı; eski bağlantılar yeni kayda yönlenir.
  const ESKI_MESLEK_KIMLIKLERI = { 'yazilim-test-uzmani': 'yazilim-test-muhendisi', 'makine-ogrenmesi-uzmani': 'makine-ogrenmesi-muhendisi', 'pratisyen-hekim': 'aile-hekimi' };
  const ROTALAR = [
    [/^\/?$/, (k) => (Oturum.kullanici() && MI.Portal ? MI.Portal.anaSayfa(k) : anaSayfa(k)), 0],
    [/^\/planim$/, (k) => MI.Portal.anaSayfa(k), 0],
    [/^\/tercihler$/, (k) => MI.Portal.tercihler(k), 0],
    [/^\/yol-haritam(?:\/(ilgi|kesif))?$/, (k, m) => MI.Portal.yolHaritam(k, m[1]), 0],
    [/^\/profilim$/, (k) => MI.Portal.profilim(k), 0],
    [/^\/ogrenci\/giris$/, (k) => MI.Test.giris(k), 1],
    [/^\/basla(?:\/([\w-]+))?$/, (k, m) => MI.Test.basla(k, m[1]), 1],
    [/^\/test(?:\/(\d+))?$/, (k, m) => MI.Test.test(k, m[1] || '1'), 2],
    [/^\/sonuc$/, (k) => MI.Test.sonuc(k), 4],
    [/^\/kesif\/([^/]+)(?:\/(\d+|sonuc))?$/, (k, m) => MI.Test.kesif(k, dc(m[1]), m[2]), 2],
    [/^\/meslekler$/, (k) => MI.Sayfalar.meslekler(k), 0],
    [/^\/meslekler\/([^/]+)$/, (k, m, q) => MI.Sayfalar.meslekDetay(k, dc(m[1]), q), 0],
    [/^\/gelecegin-meslekleri$/, (k) => MI.Sayfalar.gelecek(k, null), 0],
    [/^\/gelecegin-meslekleri\/is-dunyasi-2032(?:\/(ortaokul))?$/, (k, m) => MI.Sayfalar.isDunyasi(k, m[1] === 'ortaokul'), 0],
    [/^\/gelecegin-meslekleri\/haberler(?:\/([^/]+))?$/, (k, m) => (m[1] ? MI.Sayfalar.haberDetay(k, dc(m[1])) : MI.Sayfalar.gelecek(k, null)), 0],
    [/^\/gelecegin-meslekleri\/([^/]+)$/, (k, m) => MI.Sayfalar.gelecek(k, dc(m[1])), 0],
    [/^\/okullar$/, (k) => MI.Sayfalar.okullar(k), 0],
    [/^\/okullar\/yurt-disi$/, (k) => MI.Sayfalar.yurtDisi(k), 0],
    [/^\/okullar\/yurt-disi\/([a-z-]+)$/, (k, m) => MI.Sayfalar.yurtDisiUlke(k, m[1]), 0],
    [/^\/okullar\/([a-z]+)(?:\/([0-9]+))?$/, (k, m) => (m[2] ? MI.Sayfalar.okulDetay(k, m[1], m[2]) : MI.Sayfalar.okullar(k)), 0],
    [/^\/kaynaklar$/, (k) => MI.Sayfalar.kaynaklar(k), 0],
    [/^\/lise-turleri(?:\/([^/]+))?$/, (k, m) => MI.Sayfalar.liseTurleri(k, m[1] && dc(m[1])), 3],
    [/^\/alanlar$/, (k) => MI.Sayfalar.alanlar(k), 0],
    [/^\/alan\/([^/]+)$/, (k, m) => MI.Sayfalar.alanDetay(k, dc(m[1])), 3],
    [/^\/rehber(?:\/(\w+))?$/, (k, m) => MI.Rehber.rehber(k, m[1]), 0],
    [/^\/kvkk$/, (k) => MI.Rehber.kvkk(k), 0],
  ];
  let oncekiYol = null;

  function yonlendir() {
    const ham = location.hash.replace(/^#/, '') || '/';
    const [yol, sorguMetni] = ham.split('?');
    const sorgu = new URLSearchParams(sorguMetni || '');
    const k = kok();
    menuKapat();
    const eskiKimlik = yol.match(/^\/(meslekler|kesif)\/([^/]+)(\/.*)?$/);
    if (eskiKimlik && ESKI_MESLEK_KIMLIKLERI[dc(eskiKimlik[2])]) {
      location.replace('#/' + eskiKimlik[1] + '/' + ESKI_MESLEK_KIMLIKLERI[dc(eskiKimlik[2])] + (eskiKimlik[3] || ''));
      return;
    }
    const rehberde = yol.startsWith('/rehber');
    MI.Baykus.gizle(rehberde);
    let bulundu = false;
    for (const [re, fn, adim] of ROTALAR) {
      const m = yol.match(re);
      if (!m) continue;
      bulundu = true;
      // adım göstergesi yalnızca keşif akışında (test, sonuç, öğrencinin eğitim adımı)
      const akis = Oturum.aktif();
      const akistaMi = adim === 1 || adim === 2 || adim === 4 || (adim === 3 && akis && akis.tamamlandi);
      adimGostergesi(akistaMi ? adim : 0);
      try {
        const r = fn(k, m, sorgu);
        if (r && r.catch) r.catch(hataGoster);
      } catch (e) { hataGoster(e); }
      break;
    }
    if (MI.Portal) MI.Portal.rotaSonrasi();
    if (!bulundu) { adimGostergesi(0); bulunamadi(k); }
    if (oncekiYol !== yol) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (oncekiYol !== null && !k.contains(document.activeElement)) k.focus({ preventScroll: true });
    }
    oncekiYol = yol;
  }
  function hataGoster(e) {
    console.error(e);
    MI.temizle(kok()).append(el('div', { class: 'sayfa dar' }, el('div', { class: 'kart orta' },
      el('h1', { class: 'sayfa-baslik' }, 'Bir sorun oluştu'),
      el('p', null, 'Şu an işlemi tamamlayamadık. Sayfayı yenileyip tekrar dene.'),
      el('p', { class: 'ipucu' }, String(e && e.message ? e.message : e)),
      MI.pill('Ana sayfaya dön', '#/', 'birincil'))));
  }

  function menuKapat() {
    const b = document.getElementById('menu-dugme');
    document.body.classList.remove('menu-acik');
    if (b) b.setAttribute('aria-expanded', 'false');
  }

  /* ======================= Açılış ======================= */
  async function baslat() {
    await Depo.baslat();
    MI.rozetGuncelle();
    const logo = document.getElementById('logo-sembol');
    if (logo) {
      logo.addEventListener('error', function yedek() {
        logo.removeEventListener('error', yedek); logo.replaceWith(ikon('hedef', 'logo-ikon'));
      });
      if (logo.complete && logo.naturalWidth === 0) logo.dispatchEvent(new Event('error'));
    }
    // Uygulama adı (js/ayar.js) — başlık, logo ve alt bilgi
    document.title = MI.AD + ' · ' + MI.OKUL;
    document.querySelectorAll('[data-ata]').forEach((n) => {
      const t = n.dataset.ata;
      if (t === 'logo') { MI.temizle(n).append(MI.AD_BAS + ' ', el('b', null, MI.AD_VURGU)); }
      else if (t === 'alt') n.textContent = MI.AD + ' · ' + MI.OKUL;
      else if (t === 'aria-ana') n.setAttribute('aria-label', MI.AD + ' ana sayfa');
    });
    const mb = document.getElementById('menu-dugme');
    mb.addEventListener('click', () => { const a = !document.body.classList.contains('menu-acik'); document.body.classList.toggle('menu-acik', a); mb.setAttribute('aria-expanded', String(a)); });
    try {
      await veriYukle();
    } catch (e) {
      console.error(e);
      MI.temizle(kok()).append(el('div', { class: 'sayfa dar' }, el('div', { class: 'kart orta' },
        el('h1', { class: 'sayfa-baslik' }, 'Veriler yüklenemedi'),
        el('p', null, 'veri/test-icerik.json ve veri/meslek-index.json dosyalarının uygulama klasöründe olduğundan emin ol.'),
        el('p', { class: 'ipucu' }, location.protocol === 'file:' ? 'Dosyayı çift tıklayarak açtıysan tarayıcı veri dosyalarını okuyamaz. Klasörde “python -m http.server” çalıştırıp http://localhost:8000 adresini aç ya da önce “python build.py” çalıştır.' : String(e.message || e)))));
      return;
    }
    await MI.okulListesiniYukle();
    MI.Baykus.kur();
    menuGuncelle();
    window.addEventListener('hashchange', yonlendir);
    window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('atayurt-mi:kullanici')) menuGuncelle(); });
    yonlendir();
  }

  MI.uygulama = { menuGuncelle, bulunamadi, yonlendir };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat); else baslat();
})();
