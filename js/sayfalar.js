/* Ata İzi · Atayurt — rehber sayfaları
 * Tüm meslekler, meslek detayı, geleceğin meslekleri, lise türleri, ilgi alanları.
 * Bu sürümde video yoktur: tüm görsel alanlarda meslek fotoğrafı, alan kolajı ya da alan ikonu kullanılır.
 * Veri şeması bilinmeyen dosyalar (lise-turleri.json, gelecegin-meslekleri.json …) esnek okunur.
 */
(function () {
  'use strict';
  const MI = window.MI;
  const { el, ikon } = MI;
  const d = () => MI.durum;
  const I = () => MI.durum.icerik;

  const HEDEF_CIPLERI = [
    { id: '2_yilda_meslek', ad: '2 Yılda Meslek' },
    { id: 'hizli_istihdam', ad: 'Hızlı İstihdam' },
    { id: 'uygulamali_teknik', ad: 'Uygulamalı & Teknik' },
    { id: 'global_uzaktan', ad: 'Global / Uzaktan' },
  ];
  const SEVIYE = { lise: 'Lise', onlisans: 'Önlisans', 'on-lisans': 'Önlisans', lisans: 'Lisans', yukseklisans: 'Yüksek lisans', 'yuksek-lisans': 'Yüksek lisans', uzmanlik: 'Uzmanlık', doktora: 'Doktora', sertifika: 'Sertifika', kurs: 'Kurs', mesem: 'MESEM', ortaokul: 'Ortaokul' };

  /* ---------- esnek veri yardımcıları ---------- */
  const ilk = (o, ...anahtarlar) => { if (!o) return undefined; for (const k of anahtarlar) { const v = o[k]; if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)) return v; } return undefined; };
  const dizi = (v, ...anahtarlar) => { if (Array.isArray(v)) return v; if (v && typeof v === 'object') { for (const k of anahtarlar) if (Array.isArray(v[k])) return v[k]; const ilkDizi = Object.values(v).find(Array.isArray); if (ilkDizi) return ilkDizi; } return []; };
  const metinOf = (x) => (x == null ? '' : typeof x === 'string' || typeof x === 'number' ? String(x) : ilk(x, 'metin', 'ad', 'baslik', 'text', 'name', 'etiket', 'aciklama') || '');
  const insanAdi = (k) => MI.ilkBuyuk(String(k).replace(/_/g, ' ').replace(/([a-zçğıöşü])([A-ZÇĞİÖŞÜ])/g, '$1 $2').toLocaleLowerCase('tr'));
  const URL_ALANI = /^(url|link|href|baglanti|canonical|seo|og:|jsonld|@)/i;


  /** Veri dosyasındaki piyasa_gercegi (competition_label, ai_shift_summary … şeması) → arayüzün okuduğu anahtarlar.
   *  Böylece teknik anahtar adları ekranda ham metin olarak görünmez. Tanınmayan şema olduğu gibi bırakılır. */
  const YZ_ETKI = { donusuyor: 'Dönüşüyor', dusuk: 'Etkisi düşük', yuksek: 'Güçlü etki' };
  function piyasaNormal(pg) {
    if (!pg || typeof pg !== 'object' || !('competition_label' in pg || 'ai_shift_summary' in pg || 'standout_actions' in pg)) return pg;
    const gun = Array.isArray(pg.typical_day_breakdown) ? pg.typical_day_breakdown.map((x) => ({ baslik: x.label, yuzde: parseInt(String(x.share || '').replace(/\D/g, ''), 10) || 0, aciklama: x.detail })) : [];
    return { rekabet: pg.competition_label, rekabet_nasil: pg.competition_note, yapay_zeka: YZ_ETKI[pg.ai_impact_level] || '', yapay_zeka_neyi_degistiriyor: pg.ai_shift_summary,
      hamleler: pg.standout_actions, is_gunu: gun };
  }
  /** Bilinmeyen nesneyi okunur bölümlere çevirir (yalnızca textContent) */
  function genelIcerik(obj, atla = []) {
    const kap = el('div', { class: 'genel-icerik' });
    for (const [k, v] of Object.entries(obj || {})) {
      if (atla.includes(k) || URL_ALANI.test(k) || v == null || v === '' || typeof v === 'boolean') continue;
      if (/(^id$|Id$|Ids$|_id$|_idleri$|idleri$|^kaynakIds$|dogrulamaDurumu|fotograf|gorsel|resim|video|ikon|renk)/i.test(k)) continue;
      if (typeof v === 'string' || typeof v === 'number') kap.append(el('div', { class: 'gi-satir' }, el('h3', null, insanAdi(k)), el('p', null, String(v))));
      else if (Array.isArray(v)) {
        if (!v.length) continue;
        kap.append(el('div', { class: 'gi-satir' }, el('h3', null, insanAdi(k)),
          el('ul', { class: 'tik-liste' }, v.map((x) => {
            if (typeof x !== 'object') return el('li', null, ikon('tik'), el('span', null, String(x)));
            const bas = metinOf(x), ac = ilk(x, 'aciklama', 'metin', 'ozet', 'cevap');
            return el('li', null, ikon('tik'), el('span', null, bas ? el('strong', null, bas) : null, ac && ac !== bas ? [' — ', ac] : null));
          }))));
      } else if (typeof v === 'object') {
        const alt = genelIcerik(v, atla);
        if (alt.childNodes.length) kap.append(el('div', { class: 'gi-satir' }, el('h3', null, insanAdi(k)), alt));
      }
    }
    return kap;
  }

  /* ======================= Tüm meslekler ======================= */
  const liste = { arama: '', kategori: null, hedef: null };

  function meslekler(kok) {
    MI.sayfaBasligi('Tüm meslekler');
    const tum = d().meslekler;
    const kategoriler = [...new Set(tum.map((m) => m.kategori).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const sayac = el('p', { class: 'liste-sayac', 'aria-live': 'polite' });
    const izgara = el('div', { class: 'meslek-izgara' });
    const bos = el('div', { class: 'bos-durum', hidden: true }, el('p', null, 'Bu aramada meslek çıkmadı.'), el('button', { class: 'pill pill-ikincil', type: 'button', onclick: () => { liste.arama = ''; liste.kategori = null; liste.hedef = null; ara.value = ''; ciz(); cipleriGuncelle(); } }, 'Hepsini göster'));
    const nobet = el('div', { class: 'nobetci', 'aria-hidden': 'true' });
    let suzulmus = [], cizilen = 0, gozcu = null;

    const ara = el('input', { class: 'girdi ara-girdi', type: 'search', id: 'meslek-ara', placeholder: 'Meslek ara (ör. yazılım, hemşire, pilot)', value: liste.arama, autocomplete: 'off' });
    let zaman = null;
    ara.addEventListener('input', () => { clearTimeout(zaman); zaman = setTimeout(() => { liste.arama = ara.value; ciz(); }, 140); });

    const cip = (ad, aktif, fn) => el('button', { type: 'button', class: 'cip' + (aktif ? ' aktif' : ''), 'aria-pressed': String(!!aktif), onclick: fn }, ad);
    const kategoriCipleri = el('div', { class: 'cipler', role: 'group', 'aria-label': 'Alana göre süz' });
    const hedefCipleri = el('div', { class: 'cipler', role: 'group', 'aria-label': 'Hedefe göre süz' });
    function cipleriGuncelle() {
      MI.temizle(kategoriCipleri).append(cip('Hepsi', !liste.kategori, () => { liste.kategori = null; cipleriGuncelle(); ciz(); }),
        ...kategoriler.map((k) => cip(k, liste.kategori === k, () => { liste.kategori = liste.kategori === k ? null : k; cipleriGuncelle(); ciz(); })));
      MI.temizle(hedefCipleri).append(...HEDEF_CIPLERI.map((h) => cip(h.ad, liste.hedef === h.id, () => { liste.hedef = liste.hedef === h.id ? null : h.id; cipleriGuncelle(); ciz(); })));
    }

    function suz() {
      let l = tum;
      if (liste.kategori) l = l.filter((m) => m.kategori === liste.kategori);
      if (liste.hedef) l = l.filter((m) => (m.hedefler || []).includes(liste.hedef));
      if (liste.arama.trim().length >= 2) {
        const sira = new Map(MI.meslekAra(liste.arama, 400).map((x, i) => [x.m.id, i]));
        const q = MI.normal(liste.arama);
        l = l.filter((m) => sira.has(m.id) || MI.normal(m.kisa + ' ' + m.kategori).includes(q));
        l = [...l].sort((a, b) => (sira.get(a.id) ?? 999) - (sira.get(b.id) ?? 999));
      } else l = [...l].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
      return l;
    }
    function dahaCiz() {
      const parca = suzulmus.slice(cizilen, cizilen + 36);
      parca.forEach((m) => izgara.appendChild(MI.meslekKarti(m)));
      cizilen += parca.length;
      nobet.hidden = cizilen >= suzulmus.length;
    }
    function ciz() {
      suzulmus = suz();
      cizilen = 0;
      MI.temizle(izgara);
      bos.hidden = suzulmus.length > 0;
      sayac.textContent = suzulmus.length === tum.length ? tum.length + ' meslek' : suzulmus.length + ' / ' + tum.length + ' meslek';
      dahaCiz();
    }

    const sansima = () => { const l = suzulmus.length ? suzulmus : tum; const m = l[Math.floor(Math.random() * l.length)]; location.hash = '#/meslekler/' + m.id; };

    MI.temizle(kok).append(el('div', { class: 'sayfa' },
      el('header', { class: 'liste-ust' },
        MI.ustEtiket('MESLEK REHBERİ'),
        el('h1', { class: 'sayfa-baslik' }, 'Tüm meslekler'),
        el('p', { class: 'aciklama' }, 'Meslekleri tanı: ne iş yaptıklarını, bir günlerini ve eğitim yollarını incele. Merak ettiğin mesleği 4 soruyla keşfet.'),
        el('ul', { class: 'sayaclar' },
          el('li', null, el('strong', null, String(tum.length)), ' meslek'),
          el('li', null, el('strong', null, String(kategoriler.length)), ' alan'),
          el('li', null, el('strong', null, String(d().alanlar.length)), ' ilgi alanı'))),
      el('section', { class: 'alan-seridi', 'aria-label': 'İlgi alanları' },
        el('h2', { class: 'kucuk-baslik' }, 'Hangi meslek seni ', el('span', { class: 'vurgu' }, 'çağırıyor?')),
        el('div', { class: 'serit' }, d().alanlar.map((a) => el('a', { class: 'serit-kart', href: '#/alan/' + a.id, css: MI.renkCss(a.renk) },
          MI.resim(MI.alanFoto(a), '', 'kapla'), el('span', { class: 'serit-ikon' }, ikon(a.ikon)), el('span', { class: 'serit-ad' }, a.ad))))),
      el('div', { class: 'suzgec' },
        el('div', { class: 'ara-satir' }, el('label', { class: 'gorunmez', for: 'meslek-ara' }, 'Meslek ara'), ikon('ara', 'ara-ikon'), ara,
          el('button', { class: 'pill pill-vurgu', type: 'button', onclick: sansima }, ikon('zar'), 'Şansıma bir meslek')),
        el('p', { class: 'kucuk-etiket' }, 'Alana göre süz'), kategoriCipleri,
        el('p', { class: 'kucuk-etiket' }, 'Hedefe göre süz'), hedefCipleri,
        sayac),
      izgara, bos, nobet,
      el('p', { class: 'ipucu' }, 'Meslek tanıtımları genel bilgidir; eğitim yollarındaki bilgiler kaynak durumuyla birlikte gösterilir. Bu bir keşif yolculuğu; kesin bir meslek kararı değil.')));
    cipleriGuncelle();
    ciz();
    if ('IntersectionObserver' in window) {
      gozcu = new IntersectionObserver((g) => { if (g.some((x) => x.isIntersecting)) dahaCiz(); }, { rootMargin: '600px' });
      gozcu.observe(nobet);
    } else { while (cizilen < suzulmus.length) dahaCiz(); }
    MI.Baykus.sayfa('Merak ettiğin mesleği arayabilir ya da ‘Şansıma bir meslek’ düğmesine basabilirsin.', 'sunum');
  }

  /* ======================= Meslek detayı ======================= */
  async function meslekDetay(kok, id, sorgu) {
    const kart = d().meslekById.get(id);
    if (!kart) return MI.uygulama.bulunamadi(kok);
    MI.sayfaBasligi(kart.ad + ' nedir, ne iş yapar?');
    MI.temizle(kok).append(el('div', { class: 'yukleniyor', role: 'status' }, el('span', { class: 'donen', 'aria-hidden': 'true' }), 'Yükleniyor…'));
    let det = null;
    try { det = await MI.Veri.yukle('veri/meslek/' + encodeURIComponent(id) + '.json', true); } catch (_) { det = null; }
    if (location.hash.split('?')[0] !== '#/meslekler/' + id) return; // bu arada başka sayfaya geçildi
    const m = Object.assign({}, kart, det || {});
    const alanIdleri = (m.ilgiKategoriIds && m.ilgiKategoriIds.length ? m.ilgiKategoriIds : kart.alanlar) || [];
    const alan = d().alanById.get(alanIdleri[0]);
    const renk = MI.renkCss(alan ? alan.renk : 'teal');
    const rotalar = dizi(m.egitim_rotalari);
    const birincil = rotalar.find((r) => r.oneriDurumu === 'birincil') || rotalar[0];
    const asamalar = birincil ? dizi(birincil.asamalar).slice().sort((a, b) => (a.sira || 0) - (b.sira || 0)) : [];
    const toplamYil = asamalar.reduce((t, a) => t + (Number(a.sureYil) || 0), 0);
    const liseAsama = asamalar.find((a) => a.seviye === 'lise');
    const liseTurleri = liseAsama ? liseAsama.programAdi || (liseAsama.liseTuruIdleri || []).map(liseAdi).join(', ') : '';
    const kazanilan = asamalar.length ? asamalar[asamalar.length - 1].kazanilanUnvanBelge : '';
    const kat = MI.Test.kesifKategori(kart);
    const sayfaV = m.sayfa || {};
    const bolumMetni = (bas) => { const b = dizi(sayfaV.bolumler).find((x) => x.baslik && MI.normal(x.baslik).includes(MI.normal(bas))); return b ? b.satirlar || [] : null; };

    const bilgiKart = (bas, deger, ek) => deger ? el('div', { class: 'cam-kart' }, el('span', { class: 'cam-etiket' }, bas), el('strong', null, deger), ek ? el('span', { class: 'cam-ek' }, ek) : null) : null;

    const hero = el('section', { class: 'meslek-hero', css: renk },
      el('div', { class: 'hero-ic' },
        el('nav', { class: 'kirinti', 'aria-label': 'Sayfa yolu' }, el('a', { href: '#/meslekler' }, 'Tüm meslekler'), ' / ', el('span', null, m.ad)),
        el('div', { class: 'hero-sol' },
          MI.ustEtiket(m.kategori || (m.soru_kategorisi && m.soru_kategorisi.ad) || ''),
          el('h1', { class: 'hero-baslik' }, m.ad),
          m.resmiAd && m.resmiAd !== m.ad ? el('p', { class: 'resmi-ad' }, 'Resmî adı: ', m.resmiAd) : null,
          el('p', { class: 'hero-aciklama' }, m.kisaTanim || m.kisa || ''),
          m.okulEki ? el('p', { class: 'okul-eki-not' }, el('span', { class: 'rozet rozet-ek' }, 'Okul eki'), ' Bu meslek sayfası okulumuzca eklendi; bilgiler henüz resmî kaynakla doğrulanmadı.') : null,
          m.gelecegin_meslegi_id ? el('a', { class: 'rozet rozet-gelecek', href: '#/gelecegin-meslekleri/' + m.gelecegin_meslegi_id }, 'Geleceğin Meslekleri’nde yer alıyor') : null,
          el('div', { class: 'hero-dugmeler' },
            kat && m.boyutProfili ? MI.pill('Bu mesleği 4 soruyla keşfet', '#/kesif/' + m.id, 'neon', { ok: true }) : null,
            MI.pill('Eğitim yollarını gör', null, 'vurgu', { onclick: () => { const h = document.getElementById('egitim-yollari'); if (h) h.scrollIntoView({ behavior: MI.azHareket() ? 'auto' : 'smooth' }); } }))),
        el('div', { class: 'hero-sag' },
          el('div', { class: 'hero-foto' }, MI.resim(MI.meslekFoto(kart), m.ad + ' mesleğinden bir görüntü', 'kapla'), el('span', { class: 'hero-foto-ikon' }, ikon(alan ? alan.ikon : 'sparkles'))),
          el('div', { class: 'cam-izgara' },
            bilgiKart('Alan', (m.soru_kategorisi && m.soru_kategorisi.ad) || m.kategori || (alan && alan.ad)),
            bilgiKart('Önerilen eğitim yolu', birincil && birincil.ad, toplamYil ? 'Toplam ' + MI.sayiTr(toplamYil) + ' yıllık eğitim' : null),
            bilgiKart('Mesleğe giden lise türleri', liseTurleri),
            bilgiKart('Yolun sonunda kazanılan', kazanilan)))));

    // Mesleği tanı
    const gunluk = dizi(ilk(m, 'gunlukIsler', 'gunluk_isler'));
    const uzman = dizi(ilk(m, 'uzmanliklar', 'uzmanlik_dallari'));
    const kosul = dizi(ilk(m, 'calismaKosullari', 'calisma_kosullari'));
    const CUBUK = I().meslek_kesfi.meslek_boyutlari_cubuklari;
    const profil = m.boyutProfili || {};
    const cubuklar = CUBUK.filter((c) => typeof profil[c.id] === 'number').map((c) => {
      const v = profil[c.id];
      const duzey = v >= 70 ? 'Yüksek' : v <= 35 ? 'Düşük' : 'Orta';
      return el('div', { class: 'cubuk salt' },
        el('div', { class: 'cubuk-ust' }, el('strong', null, c.ad), el('span', { class: 'rozet rozet-duzey duzey-' + MI.normal(duzey) }, duzey)),
        el('div', { class: 'cubuk-ray', role: 'img', 'aria-label': c.ad + ': ' + duzey }, el('span', { class: 'cubuk-dolgu', style: { width: v + '%' } }), el('span', { class: 'cubuk-tutamac', style: { left: v + '%' } })),
        el('div', { class: 'cubuk-uclar' }, el('span', null, c.dusukUc), el('span', null, c.yuksekUc)));
    });
    const tani = el('section', { class: 'bolum', id: 'meslegi-tani' },
      el('h2', { class: 'bolum-baslik' }, 'Mesleği tanı'),
      el('div', { class: 'tani-izgara' },
        el('div', { class: 'kart' },
          el('h3', { class: 'kucuk-baslik' }, 'Ne yapar?'),
          el('p', null, m.kisaTanim || m.kisa),
          gunluk.length ? el('ul', { class: 'tik-liste' }, gunluk.map((g) => el('li', null, ikon('tik'), el('span', null, metinOf(g))))) : null,
          uzman.length ? [el('h3', { class: 'kucuk-baslik' }, 'Uzmanlık dalları'), el('div', { class: 'cipler statik' }, uzman.map((u) => el('span', { class: 'cip' }, metinOf(u))))] : null,
          kosul.length ? [el('h3', { class: 'kucuk-baslik' }, 'Çalışma koşulları'), el('ul', { class: 'tik-liste' }, kosul.map((k) => el('li', null, ikon('tik'), el('span', null, metinOf(k)))))] : null),
        cubuklar.length ? el('div', { class: 'kart' }, el('h3', { class: 'kucuk-baslik' }, 'Bu meslek nasıl bir meslek?'), cubuklar,
          el('p', { class: 'ipucu' }, MI.AD + '’nin genel tanıtım değerlendirmesidir; resmî bir veri ya da senin yeteneğin hakkında bir ölçü değildir.')) : null));

    // Piyasa gerçeği
    const pgHam = m.piyasa_gercegi || null;
    const pg = piyasaNormal(pgHam);
    const tuik = m.tuik || kart.tuik;
    const piyasaKartlari = [];
    const rek = pg && ilk(pg, 'rekabet', 'rekabet_yogunlugu', 'rekabetYogunlugu');
    if (rek || kart.rekabet_etiketi) piyasaKartlari.push(el('div', { class: 'piyasa-kart' }, ikon('hedef'), el('span', { class: 'kucuk-etiket' }, 'Rekabet yoğunluğu'), el('strong', null, metinOf(rek) || kart.rekabet_etiketi), rek && typeof rek === 'object' && ilk(rek, 'aciklama', 'metin') ? el('p', null, ilk(rek, 'aciklama', 'metin')) : null));
    if (tuik && tuik.ilk_is_ay != null) piyasaKartlari.push(el('div', { class: 'piyasa-kart' }, ikon('saat'), el('span', { class: 'kucuk-etiket' }, 'Ortalama ilk iş süresi'), el('strong', null, MI.sayiTr(tuik.ilk_is_ay) + ' ay'), el('p', null, tuik.ilk_is_ay <= 6 ? '0-6 ay' : tuik.ilk_is_ay <= 12 ? '6-12 ay' : '12+ ay')));
    if (pgHam && pgHam.first_job_timeline && !(tuik && tuik.ilk_is_ay != null)) piyasaKartlari.push(el('div', { class: 'piyasa-kart' }, ikon('saat'), el('span', { class: 'kucuk-etiket' }, 'İlk işe girme süresi'), el('strong', null, String(pgHam.first_job_timeline)), el('p', null, 'Editör tahmini; resmî istatistik değildir.')));
    if (pgHam && pgHam.future_outlook_short) piyasaKartlari.push(el('div', { class: 'piyasa-kart' }, ikon('sparkles'), el('span', { class: 'kucuk-etiket' }, 'Önümüzdeki yıllar'), el('p', null, String(pgHam.future_outlook_short))));
    if (tuik && tuik.kazanc_etiketi) piyasaKartlari.push(el('div', { class: 'piyasa-kart' }, ikon('para'), el('span', { class: 'kucuk-etiket' }, 'Kazanç grubu'), el('strong', null, tuik.kazanc_etiketi), tuik.kazanc_grubu ? el('p', null, 'Kazanç grubu: ' + tuik.kazanc_etiketi + ', beş gruptan ' + tuik.kazanc_grubu + '.') : null));
    const yz = pg && ilk(pg, 'yapay_zeka', 'yapay_zeka_etkisi', 'yapayZeka', 'yapayZekaEtkisi', 'yz');
    if (yz) piyasaKartlari.push(el('div', { class: 'piyasa-kart' }, ikon('robot'), el('span', { class: 'kucuk-etiket' }, 'Yapay zekâ dönüşümü'), el('strong', null, metinOf(yz))));
    const rekAc = pg && ilk(pg, 'rekabet_nasil', 'rekabetNasil', 'rekabet_aciklama');
    const yzAc = pg && ilk(pg, 'yapay_zeka_neyi_degistiriyor', 'yapayZekaNeyiDegistiriyor', 'yapay_zeka_aciklama', 'yz_aciklama');
    const hamle = pg ? dizi(ilk(pg, 'hamleler', 'uc_hamle', 'ucHamle', '3_hamle', 'oneCikanlarinHamleleri')) : [];
    const gun = pg ? dizi(ilk(pg, 'is_gunu', 'is_gunu_dagilimi', 'isGunu', 'isGunuDagilimi', 'gun_dagilimi', 'siradan_bir_is_gunu')) : [];
    const piyasaYedek = !pg ? null : genelIcerik(pg, ['rekabet', 'rekabet_yogunlugu', 'rekabetYogunlugu', 'yapay_zeka', 'yapay_zeka_etkisi', 'yapayZeka', 'yapayZekaEtkisi', 'yz', 'rekabet_nasil', 'rekabetNasil', 'rekabet_aciklama', 'yapay_zeka_neyi_degistiriyor', 'yapayZekaNeyiDegistiriyor', 'yapay_zeka_aciklama', 'yz_aciklama', 'hamleler', 'uc_hamle', 'ucHamle', '3_hamle', 'oneCikanlarinHamleleri', 'is_gunu', 'is_gunu_dagilimi', 'isGunu', 'isGunuDagilimi', 'gun_dagilimi', 'siradan_bir_is_gunu', 'kaynak', 'ilk_is', 'kazanc']);
    const gunMetin = !gun.length ? bolumMetni('Sıradan Bir İş Günü') : null;
    const piyasa = (piyasaKartlari.length || pg) ? el('section', { class: 'bolum', id: 'piyasa' },
      el('h2', { class: 'bolum-baslik' }, 'Piyasa Gerçeği'),
      el('p', { class: 'bolum-aciklama' }, 'Rekabet, ilk iş süresi, kazanç ve yapay zekâ etkisi.'),
      el('div', { class: 'piyasa-izgara' }, piyasaKartlari),
      rekAc ? el('div', { class: 'kart' }, el('h3', { class: 'kucuk-baslik' }, 'Rekabet nasıl?'), el('p', null, metinOf(rekAc))) : null,
      yzAc ? el('div', { class: 'kart' }, el('h3', { class: 'kucuk-baslik' }, 'Yapay zekâ neyi değiştiriyor?'), el('p', null, metinOf(yzAc))) : null,
      hamle.length ? el('div', { class: 'kart' }, el('h3', { class: 'kucuk-baslik' }, 'Bu Alanda Öne Çıkanların 3 Hamlesi'),
        el('ol', { class: 'hamle-liste' }, hamle.map((h) => el('li', null, el('strong', null, metinOf(h)), typeof h === 'object' && ilk(h, 'aciklama') && ilk(h, 'aciklama') !== metinOf(h) ? el('p', null, ilk(h, 'aciklama')) : null)))) : null,
      piyasaYedek && piyasaYedek.childNodes.length ? el('div', { class: 'kart' }, piyasaYedek) : null,
      pgHam && pgHam.source_note ? el('p', { class: 'ipucu' }, String(pgHam.source_note)) : null,
      tuik ? el('p', { class: 'ipucu' }, 'Kaynak: ', tuik.kaynak || 'TÜİK', ' (ilgili ', tuik.duzey === 'onlisans' ? 'önlisans' : 'lisans', ' mezunları). Süre, mezuniyetten ilk sigortalı işe kadardır; kazanç grubu brüt aylık kazanca göredir.') : null) : null;

    const isGunu = gun.length || (gunMetin && gunMetin.length) ? el('section', { class: 'bolum', id: 'is-gunu' },
      el('h2', { class: 'bolum-baslik' }, 'Sıradan Bir İş Günü'),
      el('p', { class: 'bolum-aciklama' }, 'Bu meslekte bir günün yaklaşık olarak nasıl bölündüğü; her gün aynı geçmez.'),
      gun.length ? el('div', { class: 'kart gun-dagilim' }, gun.map((g) => {
        const y = Number(ilk(g, 'yuzde', 'oran', 'pay', 'deger')) || 0;
        return el('div', { class: 'gun-satir' }, el('div', { class: 'gun-ust' }, el('span', null, metinOf(g)), el('strong', null, '%' + Math.round(y > 1 ? y : y * 100))),
          el('div', { class: 'yon-bar' }, el('span', { style: { width: Math.round(y > 1 ? y : y * 100) + '%' } })),
          typeof g === 'object' && ilk(g, 'aciklama') ? el('p', { class: 'ipucu' }, ilk(g, 'aciklama')) : null);
      })) : el('div', { class: 'kart' }, el('ul', { class: 'tik-liste' }, gunMetin.filter((s) => s.length > 2).map((s) => el('li', null, el('span', null, s)))))) : null;

    // Eğitim yolları
    const egitim = el('section', { class: 'bolum', id: 'egitim-yollari' },
      el('h2', { class: 'bolum-baslik' }, 'Eğitim yolları'),
      rotalar.length ? el('div', { class: 'rota-izgara' }, rotalar.map((r) => {
        const as = dizi(r.asamalar).slice().sort((a, b) => (a.sira || 0) - (b.sira || 0));
        return el('article', { class: 'kart rota-kart' },
          el('p', { class: 'kucuk-etiket' }, r.oneriDurumu === 'birincil' ? 'Önerilen yol' : 'Alternatif yol'),
          el('h3', { class: 'profil-baslik' }, r.ad),
          el('ol', { class: 'asama-liste' }, as.map((a) => el('li', { class: 'asama' },
            el('div', { class: 'asama-ust' }, el('span', { class: 'asama-seviye' }, SEVIYE[a.seviye] || MI.ilkBuyuk(a.seviye || '')), a.sureYil ? el('span', null, '· ', MI.sayiTr(a.sureYil), ' yıl') : null,
              (a.dogrulamaDurumu || r.dogrulamaDurumu) === 'dogrulandi' ? el('span', { class: 'rozet rozet-dogru' }, ikon('tik'), 'Doğrulandı') : null),
            el('strong', { class: 'asama-ad' }, a.programAdi),
            a.girisKosulu ? el('p', null, el('b', null, 'Giriş: '), a.girisKosulu) : null,
            a.kazanilanUnvanBelge ? el('p', null, el('b', null, 'Kazanılan: '), a.kazanilanUnvanBelge) : null,
            a.liseTuruIdleri && a.liseTuruIdleri.length ? el('div', { class: 'cipler statik' }, a.liseTuruIdleri.map((l) => el('a', { class: 'cip', href: '#/lise-turleri/' + l }, liseAdi(l)))) : null))),
          r.nedenOnerildi ? el('p', { class: 'ipucu' }, r.nedenOnerildi) : null,
          dizi(r.uyarilar).length ? el('ul', { class: 'uyari-liste' }, dizi(r.uyarilar).map((u) => el('li', null, metinOf(u)))) : null);
      })) : el('div', { class: 'kart' }, el('p', null, 'Bu meslek için eğitim yolu kartı henüz hazırlanmadı.'),
        el('p', { class: 'ipucu' }, 'Eğitim yollarını yalnızca resmî kaynaklarla doğruladıktan sonra gösteriyoruz; tahmine dayalı bir yol göstermiyoruz. Bu arada lise türlerini inceleyebilir, ayrıntıları rehber öğretmeninle konuşabilirsin.'),
        MI.pill('Lise türlerine genel bakış', '#/lise-turleri', 'ikincil')),
      el('p', { class: 'ipucu' }, 'Yol etiketleri ' + MI.AD + '’nin yorumudur, resmî bir sınıflama değildir.'));

    // Bölüm sıralamaları (bu pakette sıralama verisi yok)
    const lisanslar = [];
    rotalar.forEach((r) => dizi(r.asamalar).forEach((a) => { if (a.seviye && a.seviye !== 'lise' && a.programAdi && !lisanslar.some((x) => x.programAdi === a.programAdi)) lisanslar.push(a); }));
    const siralama = lisanslar.length ? el('section', { class: 'bolum' },
      el('h2', { class: 'bolum-baslik' }, 'Bölüm sıralamaları'),
      el('div', { class: 'kart' },
        el('p', null, m.ad, ' olmak için okuyabileceğin bölümler:'),
        el('ul', { class: 'siralama-liste' }, lisanslar.map((a) => el('li', null, el('strong', null, a.programAdi), el('span', null, SEVIYE[a.seviye] || a.seviye, a.sureYil ? ' · ' + a.sureYil + ' yıl' : ''), el('span', { class: 'rozet' }, 'Sıralama: yakında')))),
        el('p', { class: 'ipucu' }, 'Bölümlerin başarı sıralamaları her yıl ÖSYM ve YÖK Atlas’ta yayımlanır; güncel sıralamalara oradan bak, seçeneklerini rehber öğretmeninle birlikte konuş.'))) : null;

    // Meslekte 1 gün
    const g1 = m.meslekte_1_gun;
    const birGun = g1 ? el('section', { class: 'bolum' },
      el('div', { class: 'kart bir-gun', css: renk },
        el('p', { class: 'bir-gun-logo' }, 'MESLEKTE ', el('span', null, '1'), ' GÜN'),
        el('h2', { class: 'profil-baslik' }, m.ad, ' mesleğini seçmeden önce yerinde gör.'),
        el('p', null, 'Gerçek bir iş yerinde 2-4 saat: işi yapanlarla tanış, bir iş gününü izle, merak ettiklerini sor.'),
        el('div', { class: 'bir-gun-izgara' },
          el('div', null, el('p', { class: 'kucuk-etiket' }, 'NEREDE?'), el('ul', { class: 'tik-liste' }, dizi(g1.nerede).map((x) => el('li', null, ikon('tik'), el('span', null, metinOf(x))))), g1.gozlem_aciklamasi ? el('p', { class: 'ipucu' }, g1.gozlem_aciklamasi) : null),
          el('div', null, el('p', { class: 'kucuk-etiket' }, 'O GÜN NELER GÖRECEKSİN?'), el('ol', { class: 'zaman-liste' }, dizi(g1.o_gun_neler).map((x) => el('li', null, el('strong', null, x.zaman || ''), el('span', null, x.ne || metinOf(x))))))),
        el('p', { class: 'bilgi-notu' }, 'Bu mesleği yerinde görmek istersen rehber öğretmenine söyle.'))) : null;

    // SSS
    const sss = dizi(ilk(m, 'sss') || (sayfaV && sayfaV.sss));
    const sssBolum = sss.length ? el('section', { class: 'bolum' },
      el('h2', { class: 'bolum-baslik' }, m.ad, ' hakkında sık sorulan sorular'),
      sss.map((s) => el('details', { class: 'acilir' }, el('summary', null, s.soru), el('p', null, s.cevap)))) : null;

    // Çağrı
    const cagri = el('section', { class: 'bolum' }, el('div', { class: 'kart cagri-kart' },
      el('h2', { class: 'profil-baslik' }, m.ad, ' gerçekten ilgi alanlarına uygun mu?'),
      el('p', null, 'Bir mesleği tanımak, sana uygun olup olmadığını söylemez. Meslek testi ilgilerinden yola çıkarak sana yakın meslekleri gösterir.'),
      el('div', { class: 'form-dugmeler' }, MI.pill('12–16 dakikalık meslek testini çöz', '#/basla', 'birincil', { ok: true }),
        kat && m.boyutProfili ? MI.pill('Bu mesleği 4 soruyla keşfet', '#/kesif/' + m.id, 'ikincil') : null)));

    // İlgili meslekler
    const ilgili = (sayfaV && sayfaV.ilgili_meslekler) || null;
    const ilgiliBolumler = [];
    if (ilgili && typeof ilgili === 'object') {
      for (const [bas, idler] of Object.entries(ilgili)) {
        const ml = dizi(idler).map((x) => d().meslekById.get(typeof x === 'string' ? x : x.id)).filter(Boolean);
        if (ml.length) ilgiliBolumler.push(MI.bolum(bas, el('div', { class: 'meslek-izgara sik' }, ml.map((x) => MI.meslekKarti(x)))));
      }
    }
    if (!ilgiliBolumler.length) {
      const ayni = d().meslekler.filter((x) => x.id !== m.id && x.kategori === kart.kategori).slice(0, 8);
      if (ayni.length) ilgiliBolumler.push(MI.bolum(kart.kategori + ' alanındaki diğer meslekler', el('div', { class: 'meslek-izgara sik' }, ayni.map((x) => MI.meslekKarti(x)))));
    }

    MI.temizle(kok).append(el('div', { class: 'meslek-detay' }, hero,
      el('div', { class: 'sayfa' }, tani, piyasa, isGunu, egitim, siralama, birGun, sssBolum, cagri, ilgiliBolumler,
        el('p', { class: 'ipucu' }, 'Genel tanıtım bilgisidir; resmî kaynakla doğrulanmamış olabilir. Eğitim yollarındaki bilgiler ayrı ayrı kaynak durumuyla gösterilir.'),
        kaynaklarKutusu(m),
        !det ? el('p', { class: 'ipucu' }, 'Bu meslek için ayrıntılı veri dosyası (veri/meslek/' + id + '.json) bulunamadı; kart bilgileri gösteriliyor.') : null)));
    if (sorgu && sorgu.get('bolum') === 'egitim') setTimeout(() => { const h = document.getElementById('egitim-yollari'); if (h) h.scrollIntoView(); }, 50);
    MI.Baykus.sayfa(kat ? 'Bu mesleğin 4 soruluk testini çözersen cevaplarına göre keşif puanını da görebilirsin.' : 'Bu meslekte yapılan işleri ve çalışma koşullarını inceleyebilirsin.', 'sunum',
      ['Bu meslekte yapılan işleri ve çalışma koşullarını inceleyebilirsin.', 'Kartlarda lise ve üniversite aşamalarını birlikte görebilirsin.']);
  }

  function kaynaklarKutusu(m) {
    const idler = [...new Set([...(m.kaynakIds || []), ...dizi(m.egitim_rotalari).flatMap((r) => r.kaynakIds || [])])];
    if (!idler.length) return null;
    const kutu = el('details', { class: 'acilir kaynaklar' }, el('summary', null, 'Kaynaklar (', String(idler.length), ')'));
    const ul = el('ul', null, idler.map((x) => el('li', { 'data-kaynak': x }, x)));
    kutu.append(ul);
    MI.Veri.yukle('veri/kaynaklar.json', true).then((v) => {
      const l = dizi(v, 'kaynaklar');
      ul.querySelectorAll('li').forEach((li) => { const k = l.find((y) => y.id === li.dataset.kaynak); if (k) li.textContent = metinOf(k) + (k.yayinci ? ' — ' + k.yayinci : ''); });
    });
    return kutu;
  }

  function liseAdi(id) {
    const l = (I().lise_turleri_kisa || []).find((x) => x.id === id);
    return l ? l.ad : MI.ilkBuyuk(String(id).replace(/-/g, ' '));
  }

  /* ======================= Geleceğin meslekleri ======================= */
  async function gelecekVerisi() {
    const v = await MI.Veri.yukle('veri/gelecegin-meslekleri.json', true);
    const l = dizi(v, 'meslekler', 'gelecegin_meslekleri', 'liste');
    return l.map((x, i) => ({ ...x, id: x.id || x.slug || 'gm-' + i }));
  }
  const gmAd = (x) => ilk(x, 'ad', 'baslik', 'name') || '';
  const gmFoto = (x) => {
    const g = ilk(x, 'gorsel', 'fotograf', 'resim', 'kapak');
    if (g) return MI.gorsel(g);
    const bagli = x.meslekId || x.meslek_id;
    const m = bagli ? d().meslekById.get(bagli) : d().meslekler.find((mm) => mm.gelecegin_meslegi_id === x.id);
    return m ? MI.meslekFoto(m) : 'assets/gelecek/' + x.id + '.jpg';
  };

  async function gelecek(kok, id) {
    MI.temizle(kok).append(el('div', { class: 'yukleniyor', role: 'status' }, el('span', { class: 'donen', 'aria-hidden': 'true' }), 'Yükleniyor…'));
    const l = await gelecekVerisi();
    if (id) return gelecekDetay(kok, l.find((x) => x.id === id));
    MI.sayfaBasligi('Geleceğin meslekleri');
    const etiketler = [...new Set(l.flatMap((x) => dizi(ilk(x, 'etiketler', 'etiket', 'gorunumler')).map(metinOf)))].filter(Boolean).slice(0, 12);
    let secili = null;
    const izgara = el('div', { class: 'gelecek-izgara' });
    const ciz = () => {
      MI.temizle(izgara);
      const s = secili ? l.filter((x) => dizi(ilk(x, 'etiketler', 'etiket', 'gorunumler')).map(metinOf).includes(secili)) : l;
      if (!s.length) izgara.append(el('p', { class: 'ipucu' }, 'Bu filtrede meslek çıkmadı.'));
      s.forEach((x) => izgara.append(el('a', { class: 'gelecek-kart', href: '#/gelecegin-meslekleri/' + encodeURIComponent(x.id) },
        el('div', { class: 'gelecek-foto' }, MI.resim(gmFoto(x), '', 'kapla')),
        el('div', { class: 'gelecek-govde' },
          el('h3', null, gmAd(x)),
          ilk(x, 'slogan', 'alt_baslik') ? el('p', { class: 'slogan' }, ilk(x, 'slogan', 'alt_baslik')) : null,
          el('p', null, metinOf(ilk(x, 'kisa', 'ozet', 'aciklama', 'kisaTanim')) || ''),
          el('div', { class: 'rozetler' }, dizi(ilk(x, 'etiketler', 'etiket', 'gorunumler')).slice(0, 3).map((e) => el('span', { class: 'rozet' }, metinOf(e))))))));
    };
    const cipler = el('div', { class: 'cipler' });
    const cipCiz = () => { MI.temizle(cipler).append(el('button', { class: 'cip' + (!secili ? ' aktif' : ''), type: 'button', onclick: () => { secili = null; cipCiz(); ciz(); } }, 'Hepsi'),
      ...etiketler.map((e) => el('button', { class: 'cip' + (secili === e ? ' aktif' : ''), type: 'button', onclick: () => { secili = secili === e ? null : e; cipCiz(); ciz(); } }, e))); };
    const haberKap = el('div');
    MI.temizle(kok).append(el('div', { class: 'sayfa' },
      el('header', { class: 'liste-ust' }, MI.ustEtiket('YARININ MESLEKLERİ'),
        el('h1', { class: 'sayfa-baslik' }, 'Geleceğin ', el('span', { class: 'vurgu' }, 'Meslekleri')),
        el('p', { class: 'aciklama' }, 'Mesleklerin nasıl değiştiğini, hangi becerilerin öne çıktığını ve güncel gelişmeleri keşfet.')),
      l.length ? [etiketler.length ? cipler : null, el('div', { class: 'ara-satir' }, el('button', { class: 'pill pill-vurgu', type: 'button', onclick: () => { const x = l[Math.floor(Math.random() * l.length)]; location.hash = '#/gelecegin-meslekleri/' + x.id; } }, ikon('zar'), 'Şansıma bir meslek')), izgara]
        : el('div', { class: 'kart' }, el('p', null, 'Geleceğin meslekleri verisi (veri/gelecegin-meslekleri.json) yüklenemedi.')),
      haberKap,
      el('p', { class: 'ipucu' }, 'Bilgiler resmî kurum raporlarından elle derlendi, kendiliğinden güncellenmez.')));
    cipCiz(); ciz();
    const hab = dizi(await MI.Veri.yukle('veri/gelecegin-meslekleri-haberler.json', true), 'haberler');
    if (hab.length) haberKap.append(MI.bolum('Mesleklerden haberler', el('div', { class: 'haber-izgara' }, hab.map((h) => el('article', { class: 'kart haber-kart' },
      el('p', { class: 'kucuk-etiket' }, [metinOf(ilk(h, 'tur', 'kategori')), metinOf(ilk(h, 'tarih'))].filter(Boolean).join(' · ')),
      el('h3', { class: 'kucuk-baslik' }, metinOf(ilk(h, 'baslik', 'ad'))),
      el('p', null, metinOf(ilk(h, 'ozet', 'metin', 'aciklama'))),
      ilk(h, 'kaynak', 'kaynakAdi') ? el('p', { class: 'ipucu' }, 'Kaynak: ', metinOf(ilk(h, 'kaynak', 'kaynakAdi'))) : null)))));
    MI.Baykus.sayfa('Mesleklerin nasıl değiştiğini keşfet. Bir karta dokunarak ayrıntılarına geçebilirsin.', 'sunum');
  }

  function gelecekDetay(kok, x) {
    if (!x) return MI.uygulama.bulunamadi(kok);
    MI.sayfaBasligi(gmAd(x));
    const bagliMeslekler = d().meslekler.filter((m) => m.gelecegin_meslegi_id === x.id || m.id === x.meslekId || m.id === x.meslek_id);
    const bolumler = [
      ['Ne yapar?', ilk(x, 'yapar', 'ne_yapar', 'neYapar')],
      ['Bir günü', ilk(x, 'bir_gun', 'birGun', 'bir_gunu')],
      ['Öne çıkan güçler', ilk(x, 'gucler', 'beceriler', 'guclu_yonler')],
      ['Bu mesleğe giden yol', ilk(x, 'yol', 'egitim_yolu', 'egitimYolu', 'nasil_olunur')],
      ['Neden gündemde?', ilk(x, 'neden_gundemde', 'nedenGundemde', 'talep', 'neden')],
    ];
    const kullanilan = ['id', 'ad', 'baslik', 'name', 'slogan', 'alt_baslik', 'kisa', 'ozet', 'aciklama', 'kisaTanim', 'gorsel', 'fotograf', 'resim', 'kapak', 'yapar', 'ne_yapar', 'neYapar', 'bir_gun', 'birGun', 'bir_gunu', 'gucler', 'beceriler', 'guclu_yonler', 'yol', 'egitim_yolu', 'egitimYolu', 'nasil_olunur', 'neden_gundemde', 'nedenGundemde', 'talep', 'neden', 'etiketler', 'etiket', 'gorunumler', 'haberler', 'kaynaklar'];
    const icerikBlok = (v) => (typeof v === 'string' ? el('p', null, v) : Array.isArray(v) ? el('ul', { class: 'tik-liste' }, v.map((y) => el('li', null, ikon('tik'), el('span', null, metinOf(y), typeof y === 'object' && ilk(y, 'aciklama') && ilk(y, 'aciklama') !== metinOf(y) ? ' — ' + ilk(y, 'aciklama') : '')))) : genelIcerik(v));
    MI.temizle(kok).append(el('div', { class: 'sayfa' },
      el('nav', { class: 'kirinti', 'aria-label': 'Sayfa yolu' }, el('a', { href: '#/gelecegin-meslekleri' }, 'Geleceğin meslekleri'), ' / ', el('span', null, gmAd(x))),
      el('div', { class: 'gelecek-hero' },
        el('div', { class: 'gelecek-foto buyuk' }, MI.resim(gmFoto(x), '', 'kapla')),
        el('div', null, MI.ustEtiket('Geleceğin mesleği'), el('h1', { class: 'sayfa-baslik' }, gmAd(x)),
          ilk(x, 'slogan', 'alt_baslik') ? el('p', { class: 'slogan' }, ilk(x, 'slogan', 'alt_baslik')) : null,
          el('p', { class: 'aciklama' }, metinOf(ilk(x, 'aciklama', 'ozet', 'kisa', 'kisaTanim'))))),
      bolumler.filter(([, v]) => v).map(([b, v]) => MI.bolum(b, el('div', { class: 'kart' }, icerikBlok(v)))),
      (() => { const g = genelIcerik(x, kullanilan); return g.childNodes.length ? MI.bolum('Daha fazlası', el('div', { class: 'kart' }, g)) : null; })(),
      bagliMeslekler.length ? MI.bolum('Bağlantılı meslekler', el('div', { class: 'meslek-izgara sik' }, bagliMeslekler.map((m) => MI.meslekKarti(m)))) : null,
      el('p', { class: 'ipucu' }, 'Bu bir tahmindir; iş garantisi değildir.')));
    MI.Baykus.sayfa('Bu mesleğin nasıl değiştiğini ve hangi becerilerin öne çıktığını inceleyebilirsin.', 'sunum');
  }

  /* ======================= Lise türleri ======================= */
  async function liseVerisi() {
    const v = await MI.Veri.yukle('veri/lise-turleri.json', true);
    const l = dizi(v, 'lise_turleri', 'liseTurleri', 'turler');
    const kisa = I().lise_turleri_kisa || [];
    const birlesik = kisa.map((k) => ({ ...k, ...(l.find((x) => x.id === k.id) || {}) }));
    l.forEach((x) => { if (!birlesik.some((y) => y.id === x.id)) birlesik.push(x); });
    return birlesik;
  }
  // Orijinalde yalnız mtal/mesem için lise türü görseli var; diğerleri için eldeki görsellerden eşleme (404 isteği oluşmasın)
  const LISE_GORSEL = { mtal: 'assets/school-type-images/mtal.jpg', mesem: 'assets/school-type-images/mesem.jpg', 'anadolu-lisesi': 'assets/school-images/anadolu.jpg',
    cpal: 'assets/school-images/cpal.jpg', 'fen-lisesi': 'assets/hero-images/bilim.jpg', 'spor-lisesi': 'assets/hero-images/sporcu.jpg',
    'guzel-sanatlar-lisesi': 'assets/meslek-fotograflari/ressam.jpg', 'sosyal-bilimler-lisesi': 'assets/meslek-fotograflari/tarihci.jpg', 'imam-hatip-lisesi': 'assets/school-images/anadolu.jpg' };
  const liseFoto = (x) => MI.gorsel(ilk(x, 'fotograf', 'gorsel', 'resim')) || LISE_GORSEL[x.id] || null;

  async function liseTurleri(kok, id) {
    MI.temizle(kok).append(el('div', { class: 'yukleniyor', role: 'status' }, el('span', { class: 'donen', 'aria-hidden': 'true' }), 'Yükleniyor…'));
    const l = await liseVerisi();
    if (id) return liseDetay(kok, l.find((x) => x.id === id));
    MI.sayfaBasligi('Lise türleri');
    MI.temizle(kok).append(el('div', { class: 'sayfa' },
      el('header', { class: 'liste-ust' }, MI.ustEtiket('Adım 03 · Eğitim yolları'),
        el('h1', { class: 'sayfa-baslik' }, 'Lise türlerine ', el('span', { class: 'vurgu' }, 'genel bakış.')),
        el('p', { class: 'aciklama' }, 'Dokuz lise türünü burada bulabilirsin. Önce keşfet, sonra karar ver.')),
      el('div', { class: 'lise-izgara' }, l.map((x) => {
        const giris = metinOf(ilk(x, 'nasilGirilir', 'nasil_girilir', 'kabul', 'kabulYontemi', 'girisYolu'));
        const ortam = metinOf(ilk(x, 'egitimOrtami', 'egitim_ortami', 'ortam'));
        const tarih = ilk(x, 'kontrolTarihi', 'son_kontrol', 'sonKontrol', 'dogrulamaTarihi');
        return el('article', { class: 'lise-kart', css: MI.renkCss(MI.LISE_RENK[x.id] || 'teal') },
          el('div', { class: 'lise-foto' }, MI.resim(liseFoto(x), '', 'kapla'), ilk(x, 'rozet', 'etiket') ? el('span', { class: 'rozet' }, metinOf(ilk(x, 'rozet', 'etiket'))) : null),
          el('div', { class: 'lise-govde' },
            el('h2', { class: 'kucuk-baslik' }, x.ad),
            el('p', null, metinOf(ilk(x, 'kisaTanim', 'kisa', 'aciklama'))),
            ortam ? el('div', { class: 'lise-bilgi' }, el('span', { class: 'kucuk-etiket' }, 'Eğitim ortamı'), el('p', null, ortam)) : null,
            giris ? el('div', { class: 'lise-bilgi' }, el('span', { class: 'kucuk-etiket' }, 'Nasıl girilir?'), el('p', null, giris)) : null,
            x.dogrulamaDurumu === 'dogrulandi' || tarih ? el('span', { class: 'rozet rozet-dogru' }, ikon('tik'), 'Resmî kaynakla kontrol edildi', tarih ? ' · ' + metinOf(tarih) : '') : null,
            MI.pill('Bu yolu incele', '#/lise-turleri/' + x.id, 'birincil', { ok: true, class: 'kucuk' })));
      })),
      el('p', { class: 'ipucu' }, 'Bir yolu incelemek seçim yapmak değildir. Diğer seçeneklere de göz atabilirsin.'),
      MI.bolum('Ya da bir alandan başla', el('p', { class: 'bolum-aciklama' }, 'Her alan sayfası, o alanla ilişkili meslekleri ve eğitim yollarını gösterir.'),
        el('div', { class: 'cipler' }, d().alanlar.map((a) => el('a', { class: 'cip', href: '#/alan/' + a.id }, a.ad))))));
    MI.Baykus.sayfa('Burada lise türlerine genel bakış yapabilirsin. Önce keşfet, sonra karar ver.', 'sunum', ['Kartlardaki ‘Nasıl girilir?’ bölümü, o lise türüne hangi yolla girildiğini anlatıyor.', '‘Eğitim ortamı’ bilgisi, o lise türünün nasıl bir ortamda eğitim verdiğini anlatıyor.']);
  }

  async function liseDetay(kok, x) {
    if (!x) return MI.uygulama.bulunamadi(kok);
    MI.sayfaBasligi(x.ad);
    const [kabul, program, rotaVerisi] = await Promise.all([MI.Veri.yukle('veri/lise-turu-kabul-turleri.json', true), MI.Veri.yukle('veri/program-turu-tanimlari.json', true), MI.Veri.yukle('veri/egitim-rotalari-tumu.json', true)]);
    const rotaMeslekIdleri = new Set(dizi(rotaVerisi, 'rotalar', 'egitim_rotalari').filter((r) => dizi(r.asamalar).some((a) => (a.liseTuruIdleri || []).includes(x.id))).map((r) => r.meslekId));
    d().meslekler.forEach((m) => { if (rotaMeslekIdleri.has(m.id)) m._liseTurleri = [...new Set([...(m._liseTurleri || []), x.id])]; });
    const kabulBu = kabul && (Array.isArray(kabul) ? kabul.filter((k) => k.liseTuruId === x.id || k.id === x.id || (k.liseTuruIdleri || []).includes(x.id)) : kabul[x.id]);
    const programBu = program && (Array.isArray(program) ? program.filter((k) => k.liseTuruId === x.id || (k.liseTuruIdleri || []).includes(x.id)) : program[x.id] || program[x.egitimYolu]);
    const ilgili = d().meslekler.filter((m) => (m._liseTurleri || []).includes(x.id));
    MI.temizle(kok).append(el('div', { class: 'sayfa' },
      el('nav', { class: 'kirinti', 'aria-label': 'Sayfa yolu' }, el('a', { href: '#/lise-turleri' }, 'Lise türleri'), ' / ', el('span', null, x.ad)),
      el('div', { class: 'gelecek-hero', css: MI.renkCss(MI.LISE_RENK[x.id] || 'teal') },
        el('div', { class: 'gelecek-foto buyuk' }, MI.resim(liseFoto(x), '', 'kapla')),
        el('div', null, MI.ustEtiket('Lise türü'), el('h1', { class: 'sayfa-baslik' }, x.ad), el('p', { class: 'aciklama' }, metinOf(ilk(x, 'aciklama', 'kisaTanim', 'kisa'))))),
      MI.bolum('Bu yol hakkında', el('div', { class: 'kart' }, genelIcerik(x, ['ad', 'kisaTanim', 'egitimYolu']))),
      kabulBu && (Array.isArray(kabulBu) ? kabulBu.length : true) ? MI.bolum('Kabul yöntemi', el('div', { class: 'kart' }, Array.isArray(kabulBu) ? kabulBu.map((k) => genelIcerik(k)) : typeof kabulBu === 'string' ? el('p', null, kabulBu) : genelIcerik(kabulBu))) : null,
      programBu && (Array.isArray(programBu) ? programBu.length : true) ? MI.bolum('Program türü', el('div', { class: 'kart' }, Array.isArray(programBu) ? programBu.map((k) => genelIcerik(k)) : typeof programBu === 'string' ? el('p', null, programBu) : genelIcerik(programBu))) : null,
      ilgili.length ? MI.bolum('Bu lise türünden geçen meslek yolları', el('div', { class: 'meslek-izgara sik' }, ilgili.slice(0, 24).map((m) => MI.meslekKarti(m)))) : null,
      el('p', { class: 'ipucu' }, 'Okulların tek tek listesi ve taban puanları her yıl MEB tarafından yayımlanır; güncel listeye MEB’in lise yerleştirme duyurularından bak, seçeneklerini rehber öğretmeninle birlikte konuş.')));
    MI.Baykus.sayfa('Bu lise türünün kabul yöntemini ve eğitim ortamını inceleyebilirsin. Karar tamamen sana ait.', 'sunum');
  }

  /* ======================= İlgi alanları ======================= */
  function alanlar(kok) {
    MI.sayfaBasligi('İlgi alanları');
    MI.temizle(kok).append(el('div', { class: 'sayfa' },
      el('header', { class: 'liste-ust' }, MI.ustEtiket('İlgi alanlarına genel bakış'),
        el('h1', { class: 'sayfa-baslik' }, 'Keşfedebileceğin ', el('span', { class: 'vurgu' }, 'alanlar')),
        el('p', { class: 'aciklama' }, 'Alan kartlarına göz at. İlgini çeken bir alanın ‘Alanı incele’ düğmesine basarak ayrıntılarına geçebilirsin.')),
      el('div', { class: 'alan-izgara' }, d().alanlar.map((a) => el('a', { class: 'alan-kart link', href: '#/alan/' + a.id, css: MI.renkCss(a.renk) },
        el('div', { class: 'alan-kart-foto' }, MI.resim(MI.alanFoto(a), '', 'kapla'), el('span', { class: 'alan-eylem' }, a.eylem_etiketi)),
        el('div', { class: 'alan-kart-govde' },
          el('div', { class: 'alan-kart-ust' }, el('span', { class: 'alan-ikon' }, ikon(a.ikon)), el('h2', { class: 'kucuk-baslik' }, a.ad)),
          el('p', null, a.aciklama),
          el('span', { class: 'ipucu' }, String(MI.durum.P.alanMeslekleri(a.id).length), ' meslek'),
          el('span', { class: 'meslek-kart-link' }, 'Alanı incele', ikon('ok-sag'))))))));
    MI.Baykus.sayfa('Alan kartlarına göz at. İlgini çeken bir alanın ‘Alanı incele’ düğmesine basarak ayrıntılarına geçebilirsin.', 'sunum');
  }

  function alanDetay(kok, id) {
    const a = d().alanById.get(id);
    if (!a) return MI.uygulama.bulunamadi(kok);
    MI.sayfaBasligi(a.ad);
    const meslekler = MI.durum.P.alanMeslekleri(id);
    const eb = a.egitim_baglantisi || {};
    const baglantilar = [['Fen ve matematik', eb.fenBaglantisi], ['Sosyal bilimler', eb.sosyalBaglantisi], ['Sanat', eb.sanatBaglantisi]].filter(([, v]) => v);
    const komsu = (a.ikon_komsu_alanlar || []).map((k) => d().alanById.get(k.alan)).filter(Boolean);
    const ornek = (a.ornek_meslek_idleri || []).map((x) => d().meslekById.get(x)).filter(Boolean);
    const o = MI.Oturum.aktif();
    let puan = null;
    try { if (o && o.tamamlandi) { const g = MI.durum.P.genelSonuc(o.id, o.cevaplar, MI.Oturum.havuz(o)); const s = g.scores.find((x) => x.categoryId === id); puan = s ? Math.round(s.normalizedScore * 100) : null; } } catch (_) { puan = null; }
    MI.temizle(kok).append(el('div', { class: 'alan-sayfa', css: MI.renkCss(a.renk) },
      el('section', { class: 'alan-hero' },
        el('div', { class: 'sayfa' },
          el('nav', { class: 'kirinti', 'aria-label': 'Sayfa yolu' }, el('a', { href: '#/alanlar' }, 'İlgi alanları'), ' / ', el('span', null, a.ad)),
          el('div', { class: 'alan-hero-ic' },
            el('div', null, MI.ustEtiket(a.eylem_etiketi), el('h1', { class: 'sayfa-baslik' }, el('span', { class: 'alan-ikon buyuk' }, ikon(a.ikon)), a.ad), el('p', { class: 'aciklama' }, a.aciklama),
              puan != null ? el('p', { class: 'rozet rozet-yuzde' }, 'İlgi puanın: %' + puan) : null),
            el('div', { class: 'kolaj' }, (a.fotograflar || []).slice(0, 4).map((f) => MI.resim(MI.gorsel(f), '', 'kapla')))))),
      el('div', { class: 'sayfa' },
        baglantilar.length ? MI.bolum('Neden bu alan?', el('div', { class: 'baglanti-izgara' }, baglantilar.map(([b, v]) => el('div', { class: 'kart' }, el('h3', { class: 'kucuk-baslik' }, b), el('p', null, v))))) : null,
        ornek.length ? MI.bolum('Bu alanın öne çıkan meslekleri', el('div', { class: 'meslek-izgara sik' }, ornek.map((m) => MI.meslekKarti(m)))) : null,
        MI.bolum('Alandaki tüm meslekler (' + meslekler.length + ')', el('p', { class: 'bolum-aciklama' }, 'Alfabetik sıra. Bir meslek seçmen gerekmiyor; meslek sayfalarında eğitim yollarını görebilirsin.'),
          el('div', { class: 'meslek-izgara sik' }, meslekler.map((m) => MI.meslekKarti(m)))),
        MI.bolum('Eğitim yolları', el('div', { class: 'kart' }, el('p', null, 'Bu alandaki mesleklere giden lise türlerini ve eğitim yollarını inceleyebilirsin.'),
          el('div', { class: 'form-dugmeler' }, MI.pill('Lise türlerine genel bakış', '#/lise-turleri', 'birincil', { ok: true })))),
        komsu.length ? MI.bolum('Diğer alanları keşfet', el('div', { class: 'cipler' }, komsu.map((k) => el('a', { class: 'cip', href: '#/alan/' + k.id }, k.ad)))) : null)));
    MI.Baykus.sayfa('Bu alandaki meslekleri ve eğitim seçeneklerini inceleyebilirsin. Şimdi bir meslek seçmen gerekmiyor.', 'sunum', ['‘Neden bu alan?’ kutusunda bu alanın derslerinle bağlantısını görebilirsin.', 'Bir mesleğe dokunarak o mesleği yakından inceleyebilirsin.']);
  }

  MI.Sayfalar = { meslekler, meslekDetay, gelecek, liseTurleri, alanlar, alanDetay, genelIcerik };
})();
