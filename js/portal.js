/* Ata İzi · Öğrenci portalı (24 Aralık 2026)
 * Öğrenci portalı: alt gezinme, portal ana sayfası,
 * profil menüsü, kaydedilen meslekler, tercihler (liseler ve yurt dışı hedefler), Yol haritam
 * (Keşif sonucum / İlgi alanlarım, 4 adımlı rozet ilerlemesi) ve tek sayfalık keşif özeti (PDF / yazdır).
 * Tüm kayıtlar öğrenci numarasına göre ayrı tutulur (Depo: atayurt-mi:portal:<no>).
 */
(function () {
  'use strict';
  const MI = window.MI;
  const { el, ikon, Depo, Oturum } = MI;
  const d = () => MI.durum;
  const yonlendir = (h) => MI.yonlendir(h);

  /* ---------- Portal ikonları ---------- */
  const IKON = {
    yerimi: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/>',
    cikis: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
    arti: '<path d="M12 5v14M5 12h14"/>',
    pusula: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
    dosya: '<path d="M7 3h7l5 5v13H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  };
  function pik(ad, sinif) {
    if (!IKON[ad]) return ikon(ad, sinif);
    const s = el('span', { class: 'ikon ' + (sinif || ''), 'aria-hidden': 'true' });
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + IKON[ad] + '</svg>';
    return s;
  }

  /* ---------- Kullanıcı ve kayıtlar ---------- */
  const girisli = () => !!Oturum.kullanici();
  function sahip() {
    const k = Oturum.kullanici();
    if (!k) return null;
    return k.misafir ? 'misafir' : String(k.no);
  }
  const anahtar = () => 'portal:' + sahip();
  const BOS = () => ({ meslekler: [], okullar: [], yurtdisi: [], okulIncelendi: false, ozetGoruldu: false });
  function kayitlar() {
    if (!sahip()) return BOS();
    const v = Depo.al(anahtar(), null) || {};
    return { ...BOS(), ...v, meslekler: Array.isArray(v.meslekler) ? v.meslekler : [], okullar: Array.isArray(v.okullar) ? v.okullar : [], yurtdisi: Array.isArray(v.yurtdisi) ? v.yurtdisi : [] };
  }
  function kayitYaz(v) { if (sahip()) Depo.yaz(anahtar(), v); }

  function girisGerekli(eylem) {
    if (girisli()) return true;
    const kapat = MI.modal('Önce giriş yap', el('div', null,
      el('p', null, eylem + ' için öğrenci numaran ve PIN’inle giriş yap. Misafir olarak da deneyebilirsin.'),
      el('div', { class: 'form-dugmeler' }, MI.pill('Öğrenci girişi', '#/ogrenci/giris', 'birincil', { ok: true, onclick: () => kapat() }))));
    return false;
  }

  const meslekKayitli = (id) => kayitlar().meslekler.some((x) => x.id === id);
  function meslekDegistir(m) {
    if (!girisGerekli('Meslek kaydetmek')) return null;
    const v = kayitlar();
    const i = v.meslekler.findIndex((x) => x.id === m.id);
    if (i >= 0) { v.meslekler.splice(i, 1); MI.bildirim(m.ad + ' kaydedilenlerden çıkarıldı.'); }
    else { v.meslekler.push({ id: m.id, ad: m.ad, tarih: Date.now() }); MI.bildirim(m.ad + ' kaydedildi.'); }
    kayitYaz(v);
    return i < 0;
  }
  const okulKimlik = (il, kod) => il + '/' + kod;
  const okulKayitli = (il, kod) => kayitlar().okullar.some((x) => x.kimlik === okulKimlik(il, kod));
  function okulDegistir(il, ilAd, o, tur) {
    if (!girisGerekli('Tercihlere eklemek')) return null;
    const v = kayitlar();
    const kimlik = okulKimlik(il, o.kurumKodu);
    const i = v.okullar.findIndex((x) => x.kimlik === kimlik);
    if (i >= 0) { v.okullar.splice(i, 1); MI.bildirim(o.ad + ' tercihlerinden çıkarıldı.'); }
    else { v.okullar.push({ kimlik, il, ilAd, kod: String(o.kurumKodu), ad: o.ad, ilce: o.ilce || '', tur: tur || '', tarih: Date.now() }); MI.bildirim(o.ad + ' tercihlerine eklendi.'); }
    kayitYaz(v);
    return i < 0;
  }
  const ydKayitli = (id) => kayitlar().yurtdisi.some((x) => x.id === id);
  function ydDegistir(p, yolAd) {
    if (!girisGerekli('Tercihlere eklemek')) return null;
    const v = kayitlar();
    const i = v.yurtdisi.findIndex((x) => x.id === p.id);
    if (i >= 0) { v.yurtdisi.splice(i, 1); MI.bildirim(p.name + ' tercihlerinden çıkarıldı.'); }
    else { v.yurtdisi.push({ id: p.id, ad: p.name, ulke: p.country || '', yol: yolAd || '', tarih: Date.now() }); MI.bildirim(p.name + ' tercihlerine eklendi.'); }
    kayitYaz(v);
    return i < 0;
  }
  function okulIncelendiIsaretle() {
    if (!girisli()) return;
    const v = kayitlar();
    if (!v.okulIncelendi) { v.okulIncelendi = true; kayitYaz(v); }
  }

  /* ---------- Öğrencinin oturumu ---------- */
  function ogrenciOturumu() {
    const s = sahip();
    if (!s) return null;
    const ayni = (o) => o && o.ogrenci && (s === 'misafir' ? !!o.ogrenci.misafir : String(o.ogrenci.no) === s);
    const aktif = Oturum.aktif();
    const hepsi = Depo.anahtarlar().filter((k) => k.startsWith('oturum:')).map((k) => Depo.al(k, null)).filter(ayni);
    hepsi.sort((a, b) => (b.guncelleme || b.baslangic || 0) - (a.guncelleme || a.baslangic || 0));
    const tamamlar = hepsi.filter((o) => o.tamamlandi && o.cevaplar && o.cevaplar.length);
    if (ayni(aktif) && aktif.tamamlandi && aktif.cevaplar.length) return { o: aktif, tamam: true };
    if (tamamlar.length) return { o: tamamlar[0], tamam: true };
    if (ayni(aktif)) return { o: aktif, tamam: false };
    return hepsi.length ? { o: hepsi[0], tamam: false } : null;
  }
  function oturumuEtkinlestir(o) { if (o && Oturum.aktifId() !== o.id) Depo.yaz('aktif', o.id); }

  function sonucVerisi() {
    const d0 = ogrenciOturumu();
    if (!d0 || !d0.tamam) return null;
    const o = d0.o;
    try {
      const { g, ilgi, profil } = MI.sonucHesapla(o);
      return { o, g, ilgi, profil, yetersiz: !!g.hasInsufficientSignal };
    } catch (e) { console.warn('Portal sonuç verisi hesaplanamadı', e); return null; }
  }

  function hedefKesifPuani(o) {
    if (!o || !o.hedef || !o.hedef.meslekId) return null;
    const m = d().meslekById.get(o.hedef.meslekId);
    const kat = m && MI.Test.kesifKategori(m);
    const ks = o.kesifler && o.kesifler[o.hedef.meslekId];
    if (!kat || !ks) return null;
    try {
      const s = d().P.meslekKesfiSonucu(kat.soruKategoriId, m.id, ks.cevaplar, o.tanima, ks.cubuklar && Object.keys(ks.cubuklar).length ? ks.cubuklar : null);
      return s && s.hedef && s.hedef.yuzde != null ? { yuzde: s.hedef.yuzde, digerleri: s.digerleri || [], onPuan: s.hedef.cevapSayisi !== undefined } : null;
    } catch (_) { return null; }
  }

  /** Cevaplara göre en yakın meslekler: 4 soruluk keşif yapıldıysa o kategorideki puanlar; yoksa öne çıkan alanların örnek meslekleri. */
  function yakinMeslekler(sv, adet = 8) {
    if (!sv || sv.yetersiz) return [];
    const { o, g } = sv;
    const P = d().P;
    const cikti = [];
    const ekle = (id, yuzde) => { const m = d().meslekById.get(id); if (m && !cikti.some((x) => x.m.id === id)) cikti.push({ m, yuzde }); };
    const hk = hedefKesifPuani(o);
    if (hk) {
      if (o.hedef && o.hedef.meslekId) ekle(o.hedef.meslekId, hk.yuzde);
      hk.digerleri.forEach((x) => { if (x.yuzde != null) ekle(x.meslekId, x.yuzde); });
      cikti.sort((a, b) => (b.yuzde ?? -1) - (a.yuzde ?? -1));
    }
    if (cikti.length < adet) {
      const ust = [...g.scores].sort((a, b) => b.normalizedScore - a.normalizedScore).slice(0, 3);
      const listeler = ust.map((s) => P.alanMeslekleri(s.categoryId));
      for (let i = 0; cikti.length < adet && listeler.some((l) => i < l.length); i++) for (const l of listeler) if (l[i] && cikti.length < adet) ekle(l[i].id, null);
    }
    return cikti.slice(0, adet);
  }

  /* ---------- 4 adımlı rozet ---------- */
  const ADIMLAR = [
    ['Testi tamamla', '20 soruluk ilgi keşfini bitir.'],
    ['En az bir meslek kaydet', 'Merak ettiğin mesleğin sayfasında “Kaydet”e bas.'],
    ['Okul ya da tercih incele', 'Okullar sayfasına bak ya da bir tercihi kaydet.'],
    ['Keşif özetini görüntüle', 'Tek sayfalık keşif özetini aç.'],
  ];
  const ROZETLER = [
    [0, 'Keşfe hazır'],
    [1, 'Meraklı kaşif'],
    [2, 'İz süren kaşif'],
    [3, 'Yolu bulan kaşif'],
    [4, 'Yolunu çizen kaşif'],
  ];
  function ilerleme() {
    const d0 = ogrenciOturumu();
    const v = kayitlar();
    const adim = [!!(d0 && d0.tamam), v.meslekler.length > 0, !!(v.okulIncelendi || v.okullar.length || v.yurtdisi.length), !!v.ozetGoruldu];
    const n = adim.filter(Boolean).length;
    return { adim, n, rozet: ROZETLER.find((r) => r[0] === n)[1] };
  }

  /* ---------- Düğmeler (meslek, okul, yurt dışı) ---------- */
  function kaydetDugmesi(tur, al, degistir, etiketler, secenek = {}) {
    const b = el('button', { type: 'button', class: 'kaydet-dugme kaydet-' + tur + (secenek.kucuk ? ' kucuk' : '') });
    const boya = () => {
      const on = girisli() && al();
      b.classList.toggle('kayitli', !!on);
      b.setAttribute('aria-pressed', String(!!on));
      MI.temizle(b).append(pik(on ? 'tik' : tur === 'meslek' ? 'yerimi' : 'arti'), el('span', null, on ? etiketler[1] : etiketler[0]));
    };
    b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (degistir() === null) return;
      document.querySelectorAll('.kaydet-dugme').forEach((x) => x._boya && x._boya());
      if (secenek.sonra) secenek.sonra();
    });
    b._boya = boya;
    boya();
    return b;
  }
  const meslekDugmesi = (m, secenek) => kaydetDugmesi('meslek', () => meslekKayitli(m.id), () => meslekDegistir(m), ['Kaydet', 'Kaydedildi'], secenek);
  const okulDugmesi = (il, ilAd, o, tur, secenek) => kaydetDugmesi('okul', () => okulKayitli(il, o.kurumKodu), () => okulDegistir(il, ilAd, o, tur), ['Tercihlerime ekle', 'Eklendi'], secenek);
  const ydDugmesi = (p, yolAd, secenek) => kaydetDugmesi('yd', () => ydKayitli(p.id), () => ydDegistir(p, yolAd), ['Tercihlerime ekle', 'Eklendi'], secenek);

  /** Sayfa çizildikten sonra kaydet düğmelerini yerleştirir. */
  async function sayfaSonrasi(yol) {
    if (/^\/okullar(\/|$)/.test(yol) || /^\/lise-turleri(\/|$)/.test(yol)) okulIncelendiIsaretle();
    // Meslek listesi: her kartın altına kaydet düğmesi
    if (yol === '/meslekler') meslekListesiSekmeleri();
    // Meslek detayı
    const md = yol.match(/^\/meslekler\/([^/]+)$/);
    if (md) {
      let id = md[1]; try { id = decodeURIComponent(id); } catch (_) { /* ham */ }
      const m = d().meslekById.get(id);
      const kap = document.querySelector('.meslek-hero .hero-dugmeler');
      if (m && kap && !kap.querySelector('.kaydet-meslek')) kap.append(meslekDugmesi(m));
    }
    // Okul listesi
    if (yol === '/okullar') {
      const kartlar = [...document.querySelectorAll('a.okul-kart[href^="#/okullar/"]')].filter((a) => /^#\/okullar\/[a-z]+\/[0-9]+$/.test(a.getAttribute('href')));
      if (kartlar.length) {
        let iller = [];
        try { const v = await MI.Veri.yukle('veri/okullar-iller.json', true); iller = Array.isArray(v) ? v : (v && v.iller) || []; } catch (_) { /* veri yok */ }
        kartlar.forEach((a) => {
          if (a.parentElement && a.parentElement.classList.contains('okul-kart-kap')) return;
          const [, , il, kod] = a.getAttribute('href').split('/');
          const p = iller.find((x) => x.ilKodu === il);
          const o = p && p.okullar.find((x) => String(x.kurumKodu) === kod);
          if (!o) return;
          const turEl = a.querySelector('.kucuk-etiket');
          const tur = turEl ? turEl.textContent.split(' · ').slice(1).join(' · ') : '';
          const kap = el('div', { class: 'okul-kart-kap' });
          a.replaceWith(kap);
          kap.append(a, okulDugmesi(il, p.il, o, tur, { kucuk: true }));
        });
      }
    }
    // Okul detayı
    const od = yol.match(/^\/okullar\/([a-z]+)\/([0-9]+)$/);
    if (od) {
      try {
        const v = await MI.Veri.yukle('veri/okullar-iller.json', true);
        const iller = Array.isArray(v) ? v : (v && v.iller) || [];
        const p = iller.find((x) => x.ilKodu === od[1]);
        const o = p && p.okullar.find((x) => String(x.kurumKodu) === od[2]);
        const bas = document.querySelector('main .liste-ust');
        if (o && bas && !bas.querySelector('.kaydet-okul')) {
          const rozet = bas.querySelector('.rozet');
          bas.append(el('div', { class: 'kaydet-satir' }, okulDugmesi(od[1], p.il, o, rozet ? rozet.textContent : '')));
        }
      } catch (_) { /* veri yok */ }
    }
    // Yurt dışı programları
    if (/^\/okullar\/yurt-disi(\/[a-z-]+)?$/.test(yol)) {
      const kartlar = [...document.querySelectorAll('details.yd-kart')];
      if (kartlar.length) {
        try {
          const v = await MI.Veri.yukle('veri/yurt-disi-liseler.json', true);
          kartlar.forEach((k) => {
            const ic = k.querySelector('.yd-icerik');
            if (!ic || ic.querySelector('.kaydet-yd')) return;
            const ad = (k.querySelector('h3') || {}).textContent;
            const p = v.programlar.find((x) => x.name === ad);
            if (p) ic.append(el('div', { class: 'kaydet-satir' }, ydDugmesi(p, (v.yolTurleri || {})[p.pathwayType])));
          });
        } catch (_) { /* veri yok */ }
      }
    }
  }

  /* Meslekler: Katalog / Kaydedilenler sekmeleri (öğrenci girişliyse) */
  function meslekListesiSekmeleri() {
    const sayfa = document.querySelector('main .sayfa');
    if (!sayfa) return;
    const kartlariDonat = () => {
      sayfa.querySelectorAll('.meslek-izgara > a.meslek-kart').forEach((a) => {
        if (a.parentElement.classList.contains('meslek-kart-kap')) return;
        let id = a.getAttribute('href').replace('#/meslekler/', ''); try { id = decodeURIComponent(id); } catch (_) { /* ham */ }
        const m = d().meslekById.get(id);
        if (!m) return;
        const kap = el('div', { class: 'meslek-kart-kap' });
        a.replaceWith(kap);
        kap.append(a, meslekDugmesi(m, { kucuk: true }));
      });
    };
    kartlariDonat();
    const izgara = sayfa.querySelector('.meslek-izgara');
    if (izgara && !izgara._gozcu) { izgara._gozcu = new MutationObserver(kartlariDonat); izgara._gozcu.observe(izgara, { childList: true }); }
    if (!girisli() || sayfa.querySelector('.portal-sekmeler')) return;
    const sorgu = new URLSearchParams((location.hash.split('?')[1] || ''));
    const kayitliSekme = sorgu.get('sekme') === 'kaydedilenler';
    const sek = (ad, aktif, href) => el('a', { class: 'portal-sekme' + (aktif ? ' aktif' : ''), href, role: 'tab', 'aria-selected': String(aktif) }, ad);
    const n = kayitlar().meslekler.length;
    const sekmeler = el('div', { class: 'portal-sekmeler', role: 'tablist', 'aria-label': 'Meslekler sekmeleri' },
      sek('Katalog', !kayitliSekme, '#/meslekler'), sek('Kaydedilenler' + (n ? ' (' + n + ')' : ''), kayitliSekme, '#/meslekler?sekme=kaydedilenler'));
    sayfa.prepend(sekmeler);
    if (kayitliSekme) {
      [...sayfa.children].forEach((c) => { if (c !== sekmeler) c.hidden = true; });
      sayfa.append(kaydedilenlerBolumu());
    }
  }
  function kaydedilenlerBolumu() {
    const v = kayitlar();
    const ms = v.meslekler.map((x) => d().meslekById.get(x.id)).filter(Boolean);
    const kap = el('section', { class: 'kaydedilenler-bolum' },
      el('header', { class: 'liste-ust' }, MI.ustEtiket('Kaydedilenler'), el('h1', { class: 'sayfa-baslik' }, 'Kaydettiğin ', el('span', { class: 'vurgu' }, 'meslekler')),
        el('p', { class: 'aciklama' }, 'Meslek sayfalarında “Kaydet”e bastığın meslekler burada durur. İstediğin zaman kaldırabilirsin.')));
    if (!ms.length) {
      kap.append(el('div', { class: 'kart orta bos-kayit' }, pik('yerimi', 'buyuk-ikon'), el('h2', { class: 'kucuk-baslik' }, 'Henüz meslek kaydetmedin.'),
        el('p', null, 'Katalog’da “Kaydet”e bastığın meslekler burada görünür.'), MI.pill('Katalog’a git', '#/meslekler', 'birincil', { ok: true })));
    } else {
      kap.append(el('p', { class: 'liste-sayac' }, ms.length + ' meslek kaydettin.'),
        el('div', { class: 'meslek-izgara' }, ms.map((m) => el('div', { class: 'meslek-kart-kap' }, MI.meslekKarti(m),
          kaydetDugmesi('meslek', () => meslekKayitli(m.id), () => meslekDegistir(m), ['Kaydet', 'Kaydedildi'], { kucuk: true, sonra: () => { if (!meslekKayitli(m.id)) yonlendir('#/meslekler?sekme=kaydedilenler'); } })))));
    }
    kap.append(el('section', { class: 'bolum' }, MI.ustEtiket('Sırada ne var?'),
      el('div', { class: 'kart portal-link-liste' },
        el('a', { href: '#/yol-haritam' }, el('div', null, el('strong', null, 'Yol haritam'), el('span', null, 'Hedefini ve keşif özetini aç')), ikon('ok-sag')),
        el('a', { href: '#/tercihler' }, el('div', null, el('strong', null, 'Tercihler'), el('span', null, 'Kaydettiğin liseleri ve yurt dışı hedeflerini gör')), ikon('ok-sag')))));
    return kap;
  }

  /* ---------- Üst çubuk: profil menüsü ---------- */
  let menuAcik = false;
  function cikisYap() {
    Oturum.kullaniciYaz(null); Depo.sil('aktif');
    menuAcik = false;
    if (MI.uygulama) MI.uygulama.menuGuncelle();
    yonlendir('#/ogrenci/giris');
    MI.bildirim('Çıkış yaptın.');
  }
  function yenidenBasla() {
    menuAcik = false; profilMenuKapat();
    const baslat = () => { Oturum.yeni(); yonlendir('#/basla'); };
    if (!Oturum.aktif()) return baslat();
    const kapat = MI.modal('Teste yeniden başla', el('div', null,
      el('p', null, 'Teste baştan başlayacaksın. Kaydettiğin meslekler ve tercihlerin silinmez.'),
      el('div', { class: 'form-dugmeler' },
        MI.pill('Evet, baştan başla', null, 'birincil', { onclick: () => { kapat(); baslat(); } }),
        MI.pill('Vazgeç', null, 'ikincil', { onclick: () => kapat() }))));
  }
  function profilMenuKapat() {
    menuAcik = false;
    const m = document.getElementById('profil-acilir');
    if (m) m.hidden = true;
    const b = document.getElementById('ogrenci-menu');
    if (b && b.tagName === 'BUTTON') b.setAttribute('aria-expanded', 'false');
  }
  function ustCubuk() {
    const a = document.getElementById('ogrenci-menu');
    if (!a) return;
    const k = Oturum.kullanici();
    const eski = document.getElementById('profil-acilir');
    if (eski) eski.remove();
    if (!k) {
      if (a.tagName === 'BUTTON') { // çıkış yapıldı: bağlantıya geri dön
        const yeni = el('a', { class: a.className, id: 'ogrenci-menu', href: '#/ogrenci/giris' }, 'Öğrenci girişi');
        a.replaceWith(yeni);
      }
      document.body.classList.remove('portalli');
      altMenuGuncelle();
      return;
    }
    let b = a;
    if (a.tagName !== 'BUTTON') {
      b = el('button', { type: 'button', class: a.className + ' profil-dugme', id: 'ogrenci-menu', 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
      a.replaceWith(b);
    }
    MI.temizle(b).append(pik('kullanici'), ' ', k.misafir ? 'Misafir' : 'Profil', el('span', { class: 'profil-ok', 'aria-hidden': 'true' }, '▾'));
    const acilir = el('div', { class: 'profil-acilir', id: 'profil-acilir', role: 'menu', hidden: !menuAcik },
      el('a', { href: '#/profilim', role: 'menuitem', onclick: () => profilMenuKapat() }, pik('kullanici'), 'Profilim'),
      el('button', { type: 'button', role: 'menuitem', onclick: yenidenBasla }, pik('yenile'), 'Teste yeniden başla'),
      el('button', { type: 'button', role: 'menuitem', class: 'profil-cikis', onclick: cikisYap }, pik('cikis'), 'Çıkış yap'));
    b.parentElement.append(acilir);
    b.onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      menuAcik = !menuAcik;
      acilir.hidden = !menuAcik;
      b.setAttribute('aria-expanded', String(menuAcik));
    };
    document.body.classList.add('portalli');
    altMenuGuncelle();
  }
  document.addEventListener('click', (e) => { if (menuAcik && !e.target.closest('#profil-acilir')) profilMenuKapat(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') profilMenuKapat(); });

  /* ---------- Alt gezinme ---------- */
  const ALT = [
    ['ana', 'Ana sayfa', '#/planim', 'ev', /^\/(planim)?$/],
    ['meslekler', 'Meslekler', '#/meslekler', 'briefcase', /^\/(meslekler|kesif|gelecegin-meslekleri|alan|alanlar)(\/|$)/],
    ['tercihler', 'Tercihler', '#/tercihler', 'okul', /^\/(tercihler|okullar|lise-turleri)(\/|$|\?)/],
    ['yol', 'Yol haritam', '#/yol-haritam', 'pusula', /^\/(yol-haritam|sonuc|profilim)/],
  ];
  function altMenuGuncelle(yol) {
    let nav = document.getElementById('portal-alt');
    if (!nav) {
      nav = el('nav', { class: 'portal-alt', id: 'portal-alt', 'aria-label': 'Öğrenci portalı' });
      document.body.append(nav);
    }
    const goster = girisli();
    nav.hidden = !goster;
    document.body.classList.toggle('portal-alt-var', goster);
    if (!goster) return;
    yol = yol || (location.hash.replace(/^#/, '') || '/').split('?')[0];
    const sorgu = location.hash.split('?')[1] || '';
    MI.temizle(nav);
    ALT.forEach(([id, ad, href, ik, re]) => {
      let aktif = re.test(yol);
      if (id === 'meslekler' && /^\/okullar/.test(yol)) aktif = false;
      if (id === 'ana' && yol === '/' ) aktif = true;
      nav.append(el('a', { href, class: 'portal-alt-oge' + (aktif ? ' aktif' : ''), 'aria-current': aktif ? 'page' : null, dataset: { sekme: id } }, pik(ik), el('span', null, ad)));
    });
    void sorgu;
  }

  /* ---------- Ortak parçalar ---------- */
  function karsilamaAdi() {
    const k = Oturum.kullanici() || {};
    if (k.misafir) { const o = ogrenciOturumu(); return (o && o.o.ogrenci.ad) || 'Misafir'; }
    return (k.ad || 'Öğrenci').split(/\s+/)[0];
  }
  function girisYokSayfasi(kok, ne) {
    MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, el('div', { class: 'kart orta' },
      el('h1', { class: 'sayfa-baslik' }, ne + ' için giriş yap'),
      el('p', null, 'Öğrenci numaran ve PIN’inle giriş yapınca burası sana özel olur.'),
      MI.pill('Öğrenci girişi', '#/ogrenci/giris', 'birincil', { ok: true }))));
  }
  function maskot(poz, sinif) {
    return MI.resim('assets/maskot/pozlar/' + poz + '-govde.webp', MI.MASKOT, 'portal-maskot ' + (sinif || ''), 'assets/maskot/pozlar/avatar.webp');
  }
  const sinifMetni = (k) => [k && k.sinif ? k.sinif + '. sınıf' : '', k && k.sube ? k.sube : ''].filter(Boolean).join(' · ');

  /* ---------- Portal ana sayfası ---------- */
  async function anaSayfa(kok) {
    if (!girisli()) return girisYokSayfasi(kok, 'Ana sayfan');
    MI.sayfaBasligi('Ana sayfa');
    const k = Oturum.kullanici();
    const d0 = ogrenciOturumu();
    const v = kayitlar();
    const tamam = !!(d0 && d0.tamam);
    const devam = !!(d0 && !d0.tamam && (d0.o.cevaplar.length || d0.o.asama !== 'form' || d0.o.hedef !== null));
    const sv = tamam ? sonucVerisi() : null;
    const il = ilerleme();

    const durumKarti = el('section', { class: 'portal-test-kart' },
      el('div', { class: 'portal-test-metin' },
        tamam ? MI.ustEtiket('Test durumu') : null,
        el('h2', { class: 'portal-test-baslik' }, tamam ? 'Testini tamamladın' : devam ? 'Testin yarım kaldı' : 'Meslek testini çöz'),
        el('p', null, tamam ? 'İlgi alanlarını, yetkinlik profilini ve sana yakın meslekleri gör.' : devam ? 'Kaldığın yerden devam edebilirsin.' : 'Birkaç soruyla ilgilerini fark et, sana yakın meslekleri gör.'),
        el('div', { class: 'hero-dugmeler' },
          tamam ? MI.pill('SONUCUMU GÖR', null, 'koyu', { ok: true, onclick: () => { oturumuEtkinlestir(d0.o); yonlendir('#/sonuc'); } }) : null,
          devam ? MI.pill('DEVAM ET', null, 'koyu', { ok: true, onclick: () => { oturumuEtkinlestir(d0.o); yonlendir(MI.Test.devamYolu(d0.o)); } }) : null,
          !tamam && !devam ? MI.pill('TESTE BAŞLA', null, 'koyu', { ok: true, onclick: () => { Oturum.yeni(); yonlendir('#/basla'); } }) : null),
        tamam || devam ? el('button', { class: 'metin-dugme portal-tekrar', type: 'button', onclick: yenidenBasla }, tamam ? 'Testi tekrar çöz' : 'Baştan başla') : null),
      el('div', { class: 'portal-test-gorsel' }, maskot(tamam ? 'kutlama' : 'selam')));

    const kayitliM = v.meslekler.map((x) => d().meslekById.get(x.id)).filter(Boolean);
    const ozetKart = (bas, sayi, alt, href, ik) => el('a', { class: 'kart portal-ozet-kart', href },
      el('span', { class: 'portal-ozet-ikon' }, pik(ik)),
      el('strong', { class: 'portal-ozet-sayi' }, String(sayi)),
      el('span', { class: 'portal-ozet-bas' }, bas),
      el('span', { class: 'ipucu' }, alt));

    const rozetKart = el('a', { class: 'kart portal-rozet-ozet', href: '#/yol-haritam' },
      el('div', { class: 'portal-rozet-madalya', dataset: { n: String(il.n) } }, pik('pusula')),
      el('div', null, MI.ustEtiket('Yol haritam'), el('h3', { class: 'kucuk-baslik' }, il.rozet),
        el('p', { class: 'ipucu' }, il.n + ' / 4 adım tamamlandı'),
        el('div', { class: 'portal-mini-ilerleme' }, il.adim.map((x) => el('span', { class: x ? 'dolu' : '' })))),
      ikon('ok-sag'));

    const haberKap = el('div', { class: 'portal-haberler' });
    MI.temizle(kok).append(el('div', { class: 'sayfa portal-sayfa' },
      el('section', { class: 'portal-karsilama' },
        el('div', null, el('h1', { class: 'portal-merhaba' }, 'Merhaba ', el('span', { class: 'portal-ad' }, karsilamaAdi())),
          el('p', { class: 'portal-alt-bilgi' }, [sinifMetni(k.misafir ? (d0 && d0.o.ogrenci) : k), MI.OKUL].filter(Boolean).join(' · ')))),
      durumKarti,
      el('section', { class: 'portal-atabot kart' }, maskot('sunum'),
        el('div', null, el('h2', { class: 'kucuk-baslik' }, MI.MASKOT + '’tan'),
          el('p', null, tamam ? 'Harika! Şimdi merak ettiğin meslekleri kaydet, liseleri incele ve yol haritandaki 4 adımı tamamla.' : 'Acele etme; doğru ya da yanlış cevap yok. Hazır olduğunda teste başlayabilir, istersen önce meslekleri gezebilirsin.'),
          el('div', { class: 'form-dugmeler' }, MI.pill('Meslekleri keşfet', '#/meslekler', 'ikincil'), MI.pill('Okulları incele', '#/okullar', 'ikincil')))),
      el('section', { class: 'bolum' }, el('h2', { class: 'bolum-baslik' }, 'Kaydettiklerin'),
        el('div', { class: 'portal-ozet-izgara' },
          ozetKart('Kaydedilen meslek', kayitliM.length, kayitliM.length ? kayitliM.slice(0, 2).map((m) => m.ad).join(', ') + (kayitliM.length > 2 ? '…' : '') : 'Henüz meslek kaydetmedin', '#/meslekler?sekme=kaydedilenler', 'yerimi'),
          ozetKart('Kaydedilen tercih', v.okullar.length + v.yurtdisi.length, v.okullar.length + v.yurtdisi.length ? v.okullar.length + ' lise · ' + v.yurtdisi.length + ' yurt dışı hedef' : 'Henüz lise ya da yurt dışı hedef eklemedin', '#/tercihler', 'okul'),
          rozetKart)),
      sv && !sv.yetersiz ? el('section', { class: 'bolum' }, el('h2', { class: 'bolum-baslik' }, 'Keşif özetin'),
        el('div', { class: 'kart portal-kesif-ozet' },
          el('p', null, el('strong', null, 'İlgi yönün: '), sv.ilgi.baslik),
          sv.profil ? el('p', null, el('strong', null, 'Kişilik tipin: '), sv.profil.tipAdi, ' (', sv.profil.kod.join(''), ')') : null,
          el('p', null, el('strong', null, 'Öne çıkan alanların: '), sv.g.topCategoryIds.map((id) => (d().alanById.get(id) || {}).ad).filter(Boolean).join(', ')),
          el('div', { class: 'form-dugmeler' }, MI.pill('Yol haritamı aç', '#/yol-haritam', 'birincil', { ok: true }), MI.pill('Keşif özetimi görüntüle', null, 'ikincil', { onclick: () => ozetAc() })))) : null,
      el('section', { class: 'bolum' },
        el('div', { class: 'portal-bolum-ust' }, el('h2', { class: 'bolum-baslik' }, 'Geleceğin meslekleri'), el('a', { class: 'metin-dugme', href: '#/gelecegin-meslekleri/haberler' }, 'Tümünü gör', ikon('ok-sag'))),
        haberKap,
        el('div', { class: 'form-dugmeler' }, MI.pill('Geleceğin mesleklerini keşfet', '#/gelecegin-meslekleri', 'ikincil'), MI.pill('İş dünyası 2032', '#/gelecegin-meslekleri/is-dunyasi-2032', 'ikincil')))));

    try {
      const h = await MI.Veri.yukle('veri/gelecegin-meslekleri-haberler.json', true);
      const liste = (Array.isArray(h) ? h : (h && (h.haberler || h.liste)) || []).slice(0, 4);
      MI.temizle(haberKap).append(...liste.map((x) => el('a', { class: 'portal-haber', href: '#/gelecegin-meslekleri/haberler/' + encodeURIComponent(x.id) },
        (x.gorseller || [])[0] ? el('div', { class: 'portal-haber-gorsel' }, MI.resim('assets' + x.gorseller[0].src, '', 'kapla')) : null,
        el('div', { class: 'portal-haber-govde' }, el('span', { class: 'kucuk-etiket' }, [x.kaynakAdi, x.tarih].filter(Boolean).join(' · ')), el('h3', null, x.baslik)))));
    } catch (_) { haberKap.append(el('p', { class: 'ipucu' }, 'Haberler şu an yüklenemedi.')); }
    MI.Baykus.sayfa('Merhaba ' + karsilamaAdi() + '! Burası senin ana sayfan. Alttaki menüden Meslekler, Tercihler ve Yol haritam bölümlerine geçebilirsin.', tamam ? 'kutlama' : 'selam');
  }

  /* ---------- Tercihler ---------- */
  function tercihler(kok) {
    if (!girisli()) return girisYokSayfasi(kok, 'Tercihlerin');
    MI.sayfaBasligi('Tercihler');
    okulIncelendiIsaretle();
    const v = kayitlar();
    const sayfa = el('div', { class: 'sayfa portal-sayfa' },
      el('header', { class: 'liste-ust' }, MI.ustEtiket('Tercihler'), el('h1', { class: 'sayfa-baslik' }, 'Tercih', el('span', { class: 'vurgu' }, 'lerim')),
        el('p', { class: 'aciklama' }, 'Kaydettiğin liseler ve yurt dışı hedeflerin burada toplanır.')));
    if (!v.okullar.length) {
      sayfa.append(el('div', { class: 'kart orta bos-kayit' }, ikon('okul', 'buyuk-ikon'), el('h2', { class: 'kucuk-baslik' }, 'Henüz kaydettiğin bir okul yok'),
        el('p', null, 'Okul kartındaki “Tercihlerime ekle” düğmesine basarsan okul burada görünür.'), MI.pill('Okulları keşfet →', '#/okullar', 'birincil')));
    } else {
      sayfa.append(MI.bolum('Kaydettiğim liseler (' + v.okullar.length + ')', el('div', { class: 'tercih-liste' }, v.okullar.map((x) => el('div', { class: 'kart tercih-satir' },
        el('a', { class: 'tercih-bilgi', href: '#/okullar/' + x.il + '/' + x.kod }, el('span', { class: 'kucuk-etiket' }, [x.ilAd, x.ilce, x.tur].filter(Boolean).join(' · ')), el('strong', null, x.ad)),
        el('button', { type: 'button', class: 'kaydet-dugme kayitli kucuk', 'aria-label': x.ad + ' tercihini kaldır', onclick: () => { const w = kayitlar(); w.okullar = w.okullar.filter((y) => y.kimlik !== x.kimlik); kayitYaz(w); MI.bildirim(x.ad + ' tercihlerinden çıkarıldı.'); tercihler(kok); } }, ikon('cop'), el('span', null, 'Kaldır')))))));
    }
    const yd = el('div', { class: 'kart tercih-yd' }, el('h2', { class: 'kucuk-baslik' }, pik('plane'), ' Yurt dışı hedeflerim'));
    if (!v.yurtdisi.length) yd.append(el('p', { class: 'ipucu' }, 'Henüz yurt dışı seçeneği eklemedin.'));
    else yd.append(el('div', { class: 'tercih-liste' }, v.yurtdisi.map((x) => el('div', { class: 'tercih-satir' },
      el('div', { class: 'tercih-bilgi' }, el('span', { class: 'kucuk-etiket' }, [x.ulke, x.yol].filter(Boolean).join(' · ')), el('strong', null, x.ad)),
      el('button', { type: 'button', class: 'kaydet-dugme kayitli kucuk', 'aria-label': x.ad + ' tercihini kaldır', onclick: () => { const w = kayitlar(); w.yurtdisi = w.yurtdisi.filter((y) => y.id !== x.id); kayitYaz(w); MI.bildirim(x.ad + ' tercihlerinden çıkarıldı.'); tercihler(kok); } }, ikon('cop'), el('span', null, 'Kaldır'))))));
    yd.append(el('div', { class: 'form-dugmeler' }, MI.pill('Yurt dışı seçeneklerini keşfet →', '#/okullar/yurt-disi', 'birincil')));
    sayfa.append(yd, el('p', { class: 'ipucu' }, 'Tercihlerin yalnızca bu cihazda, senin öğrenci numarana bağlı olarak saklanır.'));
    MI.temizle(kok).append(sayfa);
    MI.Baykus.sayfa('Kaydettiğin liseleri ve yurt dışı hedeflerini burada görebilirsin.', 'sunum');
  }

  /* ---------- Yol haritam ---------- */
  function ilerlemeKarti() {
    const il = ilerleme();
    const sonraki = il.adim.findIndex((x) => !x);
    const hedefler = ['#/basla', '#/meslekler', '#/okullar', null];
    return el('aside', { class: 'kart yol-ilerleme' },
      el('div', { class: 'yol-rozet' }, maskot(il.n === 4 ? 'kutlama' : 'dusunuyor'),
        el('div', null, MI.ustEtiket(MI.MASKOT + ' rozetin'), el('h2', { class: 'yol-rozet-ad' }, il.rozet), el('p', { class: 'ipucu' }, il.n + ' / 4 adım tamamlandı'))),
      el('ol', { class: 'yol-adimlar', 'aria-label': '4 adımlı ilerleme' }, ADIMLAR.map(([ad, acik], i) => el('li', { class: (il.adim[i] ? 'tamam' : '') + (i === sonraki ? ' siradaki' : '') },
        el('span', { class: 'yol-adim-no' }, il.adim[i] ? ikon('tik') : String(i + 1)),
        el('div', null, el('strong', null, ad), el('span', null, acik),
          i === sonraki && hedefler[i] ? el('a', { class: 'metin-dugme', href: hedefler[i] }, 'Bu adıma git', ikon('ok-sag')) : null,
          i === sonraki && i === 3 ? el('button', { class: 'metin-dugme', type: 'button', onclick: () => ozetAc() }, 'Özeti aç', ikon('ok-sag')) : null)))),
      el('p', { class: 'ipucu yol-not' }, 'İstersen özetini PDF olarak kaydedip rehber öğretmeninle birlikte değerlendirebilirsin.'));
  }

  function yolHaritam(kok, sekme) {
    if (!girisli()) return girisYokSayfasi(kok, 'Yol haritan');
    MI.sayfaBasligi('Yol haritam');
    const ilgiSekme = sekme === 'ilgi';
    const k = Oturum.kullanici();
    const d0 = ogrenciOturumu();
    const sv = sonucVerisi();
    const o = d0 ? d0.o : null;
    const hedefAd = o && o.hedef ? (o.hedef.ad || o.hedef.metin) : null;
    const sek = (ad, alt, aktif, href, ik) => el('a', { class: 'yol-sekme' + (aktif ? ' aktif' : ''), href, role: 'tab', 'aria-selected': String(aktif) },
      el('span', { class: 'yol-sekme-ikon' }, pik(ik)), el('span', null, el('strong', null, ad), el('small', null, alt)));
    const icerik = el('div', { class: 'yol-icerik' });
    MI.temizle(kok).append(el('div', { class: 'sayfa portal-sayfa yol-sayfa' },
      el('header', { class: 'yol-ust' }, el('h1', { class: 'sayfa-baslik' }, 'Yol haritam'),
        el('span', { class: 'yol-etiket' }, [sinifMetni(k.misafir ? (o && o.ogrenci) : k), hedefAd ? 'Hedef: ' + hedefAd : ''].filter(Boolean).join(' · '))),
      el('div', { class: 'yol-sekmeler', role: 'tablist' },
        sek('İlgi alanlarım', 'Cevaplarına yakın meslekler', ilgiSekme, '#/yol-haritam/ilgi', 'pusula'),
        sek('Keşif sonucum', 'Becerilerin, karakterin, ilgilerin', !ilgiSekme, '#/yol-haritam', 'hedef')),
      el('div', { class: 'yol-izgara' }, icerik, ilerlemeKarti()),
      el('div', { class: 'yol-ozet-dugme' }, MI.pill('Keşif özetimi görüntüle', null, 'birincil', { ok: true, onclick: () => ozetAc() }))));

    if (!sv) {
      icerik.append(el('div', { class: 'kart orta' }, el('h2', { class: 'kucuk-baslik' }, 'Keşfine başlamadın'),
        el('p', null, 'Testi tamamlayınca ilgi alanların, yetkinlik profilin ve sana yakın meslekler burada görünecek.'),
        MI.pill(d0 && !d0.tamam ? 'Teste devam et' : 'Teste başla', null, 'birincil', { ok: true, onclick: () => { if (d0) { oturumuEtkinlestir(d0.o); yonlendir(MI.Test.devamYolu(d0.o)); } else { Oturum.yeni(); yonlendir('#/basla'); } } })));
    } else if (sv.yetersiz) {
      icerik.append(el('div', { class: 'kart orta' }, el('h2', { class: 'kucuk-baslik' }, 'Özet için birkaç cevap daha gerekiyor'),
        el('p', null, sv.ilgi.aciklama), MI.pill('Sonucuma git', null, 'birincil', { onclick: () => { oturumuEtkinlestir(sv.o); yonlendir('#/sonuc'); } })));
    } else if (ilgiSekme) ilgiIcerik(icerik, sv);
    else kesifIcerik(icerik, sv);
    MI.Baykus.sayfa('Yol haritanda keşif sonucunu, ilgi alanlarını ve 4 adımlık rozet ilerlemeni görebilirsin.', 'sunum');
  }

  function meslekSatiri(x) {
    return el('div', { class: 'yol-meslek' },
      el('a', { class: 'yol-meslek-ad', href: '#/meslekler/' + encodeURIComponent(x.m.id) }, x.m.ad),
      x.yuzde != null ? el('span', { class: 'yol-meslek-yuzde' }, '%' + x.yuzde) : el('span', { class: 'yol-meslek-yuzde ipucu' }, (d().alanById.get(x.m.alanlar && x.m.alanlar[0]) || {}).ad || ''),
      x.yuzde != null ? el('div', { class: 'yon-bar' }, el('span', { style: { width: x.yuzde + '%' } })) : null,
      meslekDugmesi(x.m, { kucuk: true }));
  }

  function ilgiIcerik(kap, sv) {
    const { g } = sv;
    const skor = new Map(g.scores.map((s) => [s.categoryId, Math.round(s.normalizedScore * 100)]));
    const ust = g.topCategoryIds.map((id) => d().alanById.get(id)).filter(Boolean);
    const yakin = yakinMeslekler(sv, 8);
    const hk = hedefKesifPuani(sv.o);
    kap.append(
      el('section', { class: 'kart yol-kart koyu-kart' }, MI.ustEtiket('İlgi alanlarım'), el('h2', { class: 'profil-baslik' }, 'Cevaplarına göre meslekler'),
        el('p', { class: 'yol-kart-not' }, hk ? 'Hayalindeki mesleğin 4 soruluk keşfine ve cevaplarına göre.' : 'Öne çıkan ilgi alanlarındaki örnek meslekler.'),
        el('div', { class: 'yol-meslek-izgara' }, yakin.map(meslekSatiri))),
      el('section', { class: 'kart yol-kart' }, MI.ustEtiket('Öne çıkan ilgi alanların'),
        el('div', { class: 'yol-alanlar' }, ust.map((a, i) => el('a', { class: 'yol-alan', href: '#/alan/' + a.id, css: MI.renkCss(a.renk) },
          el('span', { class: 'yol-alan-sira' }, String(i + 1)), ikon(a.ikon), el('strong', null, a.ad), el('span', { class: 'ilgi-puan-k' }, '%' + (skor.get(a.id) ?? '')))))),
      el('section', { class: 'kart yol-kart' }, MI.ustEtiket('Piyasa ve gelecek'), el('h3', { class: 'kucuk-baslik' }, 'Mesleklerin geleceğini incele'),
        el('p', null, 'Meslek sayfalarındaki “Piyasa Gerçeği” bölümü ve İş dünyası 2032 raporu, mesleklerin nasıl değiştiğini gösterir.'),
        el('div', { class: 'form-dugmeler' }, MI.pill('İş dünyası 2032', '#/gelecegin-meslekleri/is-dunyasi-2032', 'ikincil'), MI.pill('Geleceğin meslekleri', '#/gelecegin-meslekleri', 'ikincil'))),
      el('section', { class: 'kart yol-kart' }, MI.ustEtiket('Bir sonraki adımın'), el('h3', { class: 'kucuk-baslik' }, 'Liseleri ve eğitim yollarını incele'),
        el('div', { class: 'form-dugmeler' }, MI.pill('Okulları incele', '#/okullar', 'birincil', { ok: true }), MI.pill('Lise türleri', '#/lise-turleri', 'ikincil'))));
  }

  function kesifIcerik(kap, sv) {
    const { ilgi, profil, o } = sv;
    const et = d().icerik.ilgi_yonu_durum_etiketleri || {};
    const hk = hedefKesifPuani(o);
    const hedefM = o.hedef && o.hedef.meslekId ? d().meslekById.get(o.hedef.meslekId) : null;
    if (profil) {
      const one = [...profil.yetkinlikler].sort((a, b) => b.deger - a.deger).slice(0, 3);
      kap.append(el('section', { class: 'kart yol-kart koyu-kart' }, MI.ustEtiket('Yetkinlik öz-değerlendirmesi'), el('h2', { class: 'profil-baslik' }, 'Öne çıkan becerilerin'),
        el('div', { class: 'yol-yetkinlik' },
          el('ul', { class: 'yetkinlik-liste' }, profil.yetkinlikler.map((y) => el('li', { class: one.includes(y) ? 'one' : '' },
            el('span', { class: 'yk-ad' }, y.ad), el('span', { class: 'yk-durum' }, y.deger >= 70 ? 'Güçlü' : y.deger >= 50 ? 'Orta' : 'Gelişime açık'), el('span', { class: 'yk-deger' }, String(y.deger))))),
          el('div', { class: 'yol-one-cikan' }, one.map((y) => el('div', { class: 'yol-one' }, el('strong', null, y.ad, ' ', el('span', null, y.deger + '/100')), el('div', { class: 'yon-bar' }, el('span', { style: { width: y.deger + '%' } })), y.detay ? el('p', null, y.detay) : null))))));
    }
    kap.append(el('section', { class: 'kart yol-kart' }, MI.ustEtiket('İlgi yönlerin'), el('h3', { class: 'profil-baslik' }, ilgi.baslik), el('p', null, ilgi.aciklama),
      el('div', { class: 'ilgi-yonleri' }, ilgi.boyutlar.map((b) => el('div', { class: 'yon-satir durum-' + b.durum },
        el('div', { class: 'yon-ust' }, el('span', { class: 'yon-ad' }, ikon(b.boyut.ikon), b.boyut.ad), el('span', { class: 'yon-durum' }, et[b.durum] || '')),
        el('div', { class: 'yon-bar' }, el('span', { style: { width: (b.oran == null ? 0 : Math.round(b.oran * 100)) + '%' } }))))),
      ilgi.kanitlar && ilgi.kanitlar.length ? el('ul', { class: 'kanitlar' }, ilgi.kanitlar.map((x) => el('li', null, x.cumle))) : null));
    if (profil) {
      kap.append(el('section', { class: 'kart yol-kart' }, MI.ustEtiket('Karakter eksenleri'), el('h3', { class: 'profil-baslik' }, profil.tipAdi),
        el('p', { class: 'ipucu' }, 'Keşif kodun: ', profil.kod.join(', ')),
        profil.eksenler.map((e) => {
          const solBaskin = e.sol.yuzde >= e.sag.yuzde;
          return el('div', { class: 'eksen' }, el('p', { class: 'eksen-tema' }, e.tema),
            el('div', { class: 'eksen-ust' }, el('span', { class: solBaskin ? 'baskin' : '' }, e.sol.ad, ' %', String(e.sol.yuzde)), el('span', { class: !solBaskin ? 'baskin' : '' }, '%', String(e.sag.yuzde), ' ', e.sag.ad)),
            el('div', { class: 'eksen-bar' }, el('span', { class: 'sol', style: { width: e.sol.yuzde + '%' } }), el('span', { class: 'sag', style: { width: e.sag.yuzde + '%' } })));
        })));
    }
    kap.append(el('section', { class: 'kart yol-kart hedef-kart' }, MI.ustEtiket('Hayalindeki meslek'),
      hedefM ? el('h3', { class: 'profil-baslik' }, hedefM.ad) : el('h3', { class: 'profil-baslik' }, o.hedef && o.hedef.metin ? o.hedef.metin : 'Henüz bir hedef seçmedin'),
      hedefM ? (hk ? el('p', null, hedefM.ad, ': yüzde ', String(hk.yuzde), hk.onPuan ? ' ön puan' : ' keşif puanı') : el('p', { class: 'ipucu' }, 'Bu meslek için 4 soruluk keşfi henüz çözmedin.')) : null,
      el('div', { class: 'form-dugmeler' },
        hedefM ? MI.pill('Mesleği incele', '#/meslekler/' + hedefM.id, 'ikincil') : null,
        hedefM ? meslekDugmesi(hedefM) : null,
        MI.pill('Tüm sonucumu gör', null, 'ikincil', { onclick: () => { oturumuEtkinlestir(o); yonlendir('#/sonuc'); } }))));
  }

  /* ---------- Profilim ---------- */
  function profilim(kok) {
    if (!girisli()) return girisYokSayfasi(kok, 'Profilin');
    MI.sayfaBasligi('Profilim');
    const k = Oturum.kullanici();
    const d0 = ogrenciOturumu();
    const o = d0 ? d0.o : null;
    const bilgi = (k.misafir && o ? o.ogrenci : k) || {};
    const ad = k.misafir ? (bilgi.ad || 'Misafir') : (k.ad || 'Öğrenci');
    const hedefAd = o && o.hedef ? (o.hedef.ad || o.hedef.metin) : null;
    const il = ilerleme();
    const v = kayitlar();
    const satir = (b, x) => el('div', { class: 'profil-bilgi' }, el('span', { class: 'kucuk-etiket' }, b), el('strong', null, x || '—'));
    const menu = (href, bas, alt, ik) => el('a', { class: 'kart profil-menu-kart', href }, el('span', { class: 'portal-ozet-ikon' }, pik(ik)), el('div', null, el('strong', null, bas), el('span', null, alt)));
    MI.temizle(kok).append(el('div', { class: 'sayfa portal-sayfa profil-sayfa' },
      el('section', { class: 'profil-kapak' },
        el('span', { class: 'profil-harf' }, (ad || 'Ö').charAt(0).toLocaleUpperCase('tr')),
        el('div', null, MI.ustEtiket('Profil'), el('h1', { class: 'sayfa-baslik' }, ad), el('p', null, [sinifMetni(bilgi), hedefAd ? 'Hedef: ' + hedefAd : ''].filter(Boolean).join(' · ')))),
      MI.ustEtiket('Menü'), el('h2', { class: 'bolum-baslik' }, 'Nereye gitmek istersin?'),
      el('div', { class: 'profil-menu-izgara' },
        menu('#/planim', 'Ana sayfa', 'Test, kayıtların ve haberler', 'ev'),
        menu('#/meslekler', 'Meslekler', 'Meslekleri ve kaydettiklerini gör', 'briefcase'),
        menu('#/yol-haritam', 'Yol haritam', 'Keşif sonucum · ' + il.rozet, 'pusula'),
        menu('#/tercihler', 'Tercihler', v.okullar.length + ' lise · ' + v.yurtdisi.length + ' yurt dışı hedef', 'okul')),
      MI.bolum('Bilgilerim', el('div', { class: 'kart profil-bilgiler' },
        el('p', { class: 'ipucu' }, 'Ad, sınıf ve kurum bilgin rehber öğretmeninin listesinden gelir; değişiklik için ona söyle.'),
        el('div', { class: 'profil-bilgi-izgara' },
          satir('Ad soyad', ad), satir(k.misafir ? 'Giriş türü' : 'Öğrenci numarası', k.misafir ? 'Misafir' : String(k.no)),
          satir('Sınıf', bilgi.sinif ? bilgi.sinif + '. sınıf' : ''), satir('Şube', bilgi.sube),
          satir('Hedef meslek', hedefAd || 'Seçilmedi'), satir('Rozet', il.rozet + ' (' + il.n + '/4)')))),
      el('div', { class: 'form-dugmeler' },
        MI.pill('Teste yeniden başla', null, 'ikincil', { onclick: yenidenBasla }),
        MI.pill('Çıkış yap', null, 'ikincil', { class: 'profil-cikis-dugme', onclick: cikisYap }))));
    MI.Baykus.sayfa('Profilinde bilgilerini ve portal bölümlerine kısayolları görebilirsin.', 'selam');
  }

  /* ---------- Tek sayfalık keşif özeti (PDF) ---------- */
  function ozetSayfasi() {
    const k = Oturum.kullanici() || {};
    const sv = sonucVerisi();
    const d0 = ogrenciOturumu();
    const o = sv ? sv.o : d0 ? d0.o : null;
    const bilgi = (k.misafir && o ? o.ogrenci : k) || {};
    const ad = k.misafir ? (bilgi.ad || 'Misafir') : (k.ad || 'Öğrenci');
    const v = kayitlar();
    const il = ilerleme();
    const tarih = new Date((o && (o.bitis || o.guncelleme)) || Date.now()).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const sayfa = el('article', { class: 'pdf-sayfa', id: 'pdf-sayfa' });
    sayfa.append(el('header', { class: 'pdf-ust' },
      el('div', { class: 'pdf-marka' }, el('img', { src: 'assets/okul-logo.png', alt: '' }), el('div', null, el('strong', null, MI.AD_BAS + ' ', el('b', null, MI.AD_VURGU)), el('span', null, MI.OKUL))),
      el('div', { class: 'pdf-baslik' }, el('h2', null, 'KEŞİF ÖZETİM'), el('span', null, tarih))));
    const hk = o ? hedefKesifPuani(o) : null;
    const hedefAd = o && o.hedef ? (o.hedef.ad || o.hedef.metin) : null;
    sayfa.append(el('section', { class: 'pdf-kimlik' },
      el('div', { class: 'pdf-ogrenci' }, el('strong', null, ad), el('span', null, [sinifMetni(bilgi), k.misafir ? 'Misafir' : k.no ? 'No: ' + k.no : ''].filter(Boolean).join(' · '))),
      el('div', { class: 'pdf-kutu' }, el('span', null, 'Hayalindeki meslek'), el('strong', null, hedefAd || 'Seçilmedi'), hk ? el('em', null, '%' + hk.yuzde + (hk.onPuan ? ' ön puan' : ' keşif puanı')) : null),
      el('div', { class: 'pdf-kutu' }, el('span', null, 'Kişilik tipi'), el('strong', null, sv && sv.profil ? sv.profil.tipAdi : '—'), sv && sv.profil ? el('em', null, sv.profil.kod.join('')) : null),
      el('div', { class: 'pdf-kutu pdf-rozet' }, el('span', null, 'Rozet'), el('strong', null, il.rozet), el('em', null, il.n + '/4 adım'))));

    if (!sv || sv.yetersiz) {
      sayfa.append(el('section', { class: 'pdf-bolum' }, el('p', null, 'İlgi keşif testi tamamlanınca ilgi alanların, yetkinlik profilin ve sana yakın meslekler burada görünecek.')));
    } else {
      const { g, ilgi, profil } = sv;
      const skor = new Map(g.scores.map((s) => [s.categoryId, Math.round(s.normalizedScore * 100)]));
      const ust = g.topCategoryIds.map((id) => d().alanById.get(id)).filter(Boolean);
      sayfa.append(el('section', { class: 'pdf-bolum pdf-ilgi' },
        el('h3', null, 'İlgi yönlerin: ', ilgi.baslik),
        el('div', { class: 'pdf-alanlar' }, ust.map((a, i) => el('div', { class: 'pdf-alan' }, el('span', { class: 'pdf-sira' }, String(i + 1)), el('strong', null, a.ad), el('em', null, '%' + (skor.get(a.id) ?? '')))))));
      const yakin = yakinMeslekler(sv, 6);
      const sutunlar = el('div', { class: 'pdf-sutunlar' });
      sutunlar.append(el('div', { class: 'pdf-bolum' }, el('h3', null, 'Cevaplarına göre yakın meslekler'),
        el('ol', { class: 'pdf-meslekler' }, yakin.map((x) => el('li', null, el('span', null, x.m.ad), x.yuzde != null ? el('em', null, '%' + x.yuzde) : null)))));
      if (profil) {
        sutunlar.append(el('div', { class: 'pdf-bolum' }, el('h3', null, 'Yetkinlik profili'),
          el('ul', { class: 'pdf-yetkinlik' }, profil.yetkinlikler.map((y) => el('li', null, el('span', null, y.ad),
            el('span', { class: 'pdf-bar' }, el('span', { style: { width: y.deger + '%' } })), el('em', null, String(y.deger)))))));
      }
      sayfa.append(sutunlar);
      if (profil) {
        sayfa.append(el('section', { class: 'pdf-bolum' }, el('h3', null, 'Karakter eksenleri'),
          el('div', { class: 'pdf-eksenler' }, profil.eksenler.map((e) => el('div', { class: 'pdf-eksen' },
            el('span', null, e.sol.ad, ' %', String(e.sol.yuzde)), el('span', { class: 'pdf-eksen-bar' }, el('span', { class: 'sol', style: { width: e.sol.yuzde + '%' } })), el('span', null, '%', String(e.sag.yuzde), ' ', e.sag.ad))))));
      }
    }
    const kayitliM = v.meslekler.map((x) => d().meslekById.get(x.id)).filter(Boolean);
    const yollar = [];
    kayitliM.forEach((m) => { const a = d().alanById.get(m.alanlar && m.alanlar[0]); if (a && !yollar.includes(a.ad)) yollar.push(a.ad); });
    sayfa.append(el('div', { class: 'pdf-sutunlar' },
      el('section', { class: 'pdf-bolum' }, el('h3', null, 'Kaydettiğim meslekler (' + kayitliM.length + ')'),
        kayitliM.length ? el('ul', { class: 'pdf-liste' }, kayitliM.slice(0, 8).map((m) => el('li', null, m.ad)), kayitliM.length > 8 ? el('li', null, '… ve ' + (kayitliM.length - 8) + ' meslek daha') : null) : el('p', { class: 'pdf-bos' }, 'Henüz meslek kaydedilmedi.')),
      el('section', { class: 'pdf-bolum' }, el('h3', null, 'Tercihlerim (' + (v.okullar.length + v.yurtdisi.length) + ')'),
        v.okullar.length + v.yurtdisi.length ? el('ul', { class: 'pdf-liste' }, v.okullar.slice(0, 5).map((x) => el('li', null, x.ad)), v.yurtdisi.slice(0, 3).map((x) => el('li', null, x.ad + ' (yurt dışı)'))) : el('p', { class: 'pdf-bos' }, 'Henüz lise ya da yurt dışı hedef eklenmedi.'),
        yollar.length ? el('p', { class: 'pdf-yollar' }, el('strong', null, 'İlgili ilgi alanları: '), yollar.join(', ')) : null)));
    sayfa.append(el('footer', { class: 'pdf-alt' },
      el('span', null, 'Keşif başlangıcıdır, kesin karar değildir. Sonuçlarını rehber öğretmeninle birlikte değerlendirebilirsin.'),
      el('strong', null, MI.AD + ' · ' + MI.OKUL)));
    return sayfa;
  }

  function ozetAc() {
    if (!girisli()) return girisGerekli('Keşif özetini görmek');
    const v = kayitlar();
    if (!v.ozetGoruldu) { v.ozetGoruldu = true; kayitYaz(v); }
    const kok = document.getElementById('katman-kok');
    const onceki = document.activeElement;
    const kapat = () => {
      perde.remove(); kap.remove(); document.body.classList.remove('pdf-acik');
      document.removeEventListener('keydown', tus);
      if (onceki && onceki.focus) onceki.focus();
      // rozet ilerlemesini tazele
      if (/^#\/(yol-haritam|planim)/.test(location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
    };
    const tus = (e) => { if (e.key === 'Escape') kapat(); };
    const yazdir = () => { document.body.classList.add('pdf-yazdir'); window.print(); };
    const sayfa = ozetSayfasi();
    const kap = el('div', { class: 'pdf-yazdir-kap', id: 'pdf-yazdir-kap' }, sayfa.cloneNode(true));
    const kutu = el('div', { class: 'pdf-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'PDF önizleme' },
      el('div', { class: 'pdf-modal-ust' }, el('h2', null, 'PDF önizleme'), el('span', { class: 'ipucu' }, 'Sayfa 1 / 1'),
        el('button', { class: 'modal-kapat', type: 'button', 'aria-label': 'Kapat', onclick: kapat }, ikon('carpi'))),
      el('div', { class: 'pdf-onizleme' }, el('div', { class: 'pdf-olcek' }, sayfa)),
      el('div', { class: 'pdf-modal-alt' },
        el('button', { class: 'pill pill-birincil genis', type: 'button', onclick: yazdir }, ikon('yazici'), 'PDF kaydet / Yazdır'),
        el('p', { class: 'ipucu orta' }, 'Açılan pencerede hedef olarak “PDF olarak kaydet”i seçebilirsin.')));
    const perde = el('div', { class: 'perde pdf-perde', onclick: (e) => { if (e.target === perde) kapat(); } }, kutu);
    kok.append(perde);
    document.body.append(kap);
    document.body.classList.add('pdf-acik');
    document.addEventListener('keydown', tus);
    const olcekle = () => {
      const alan = kutu.querySelector('.pdf-onizleme');
      const ic = kutu.querySelector('.pdf-olcek');
      sayfa.style.transform = '';
      const genislik = sayfa.offsetWidth, yukseklik = sayfa.offsetHeight;
      const o = Math.min(1, (alan.clientWidth - 8) / genislik);
      sayfa.style.transform = 'scale(' + o + ')';
      ic.style.width = genislik * o + 'px';
      ic.style.height = yukseklik * o + 'px';
    };
    requestAnimationFrame(olcekle);
    window.addEventListener('resize', olcekle);
    kutu.querySelector('.modal-kapat').focus();
  }
  window.addEventListener('afterprint', () => document.body.classList.remove('pdf-yazdir'));

  /* ---------- Yönlendirme kancası ---------- */
  function rotaSonrasi() {
    const ham = location.hash.replace(/^#/, '') || '/';
    const yol = ham.split('?')[0];
    profilMenuKapat();
    ustCubuk();
    altMenuGuncelle(yol);
    // girişli öğrenci kök adreste portal ana sayfasını görür
    if (yol === '/' && girisli() && !document.querySelector('main .portal-karsilama')) { anaSayfa(document.getElementById('ana-icerik')); }
    setTimeout(() => { sayfaSonrasi(yol).catch((e) => console.warn(e)); if (yol === '/meslekler') setTimeout(() => sayfaSonrasi(yol), 50); }, 0);
    // meslek detayı veri yüklenince çizilir
    if (/^\/meslekler\/[^/]+$/.test(yol) || /^\/okullar/.test(yol)) [300, 900, 2000].forEach((t) => setTimeout(() => sayfaSonrasi(yol).catch(() => {}), t));
  }

  MI.Portal = { anaSayfa, tercihler, yolHaritam, profilim, rotaSonrasi, ustCubuk, ilerleme, ozetAc, cikisYap, kayitlar };
})();
