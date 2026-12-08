/* Ata İzi · Atayurt — rehber öğretmen paneli ve KVKK yer tutucusu
 * PIN korumalı (varsayılan 0000, ilk açılışta değiştirilmesi zorunlu).
 * Öğrenci listesi: okul/ogrenciler.csv (no;ad;sınıf;şube;pin-hash) + panelden ekleme.
 * Sonuçlar: bu cihazdaki kayıtlar + öğrencilerden alınan .json dosyaları (toplu içe aktarma).
 * Sunucuya hiçbir veri gönderilmez.
 */
(function () {
  'use strict';
  const MI = window.MI;
  const { el, ikon, Depo } = MI;
  const VARSAYILAN_PIN = '0000';
  let acik = false; // bu sekmede kilit açık mı (bellekte; depoya yazılmaz)

  /* ---------------- CSV yardımcıları ---------------- */
  function csvSatirlari(metin) {
    const t = String(metin || '').replace(/^﻿/, '');
    const ayirici = (t.split(/\r?\n/)[0].match(/;/g) || []).length >= (t.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : ',';
    const satirlar = [];
    let alan = '', satir = [], tirnak = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (tirnak) { if (c === '"' && t[i + 1] === '"') { alan += '"'; i++; } else if (c === '"') tirnak = false; else alan += c; }
      else if (c === '"') tirnak = true;
      else if (c === ayirici) { satir.push(alan); alan = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; satir.push(alan); satirlar.push(satir); satir = []; alan = ''; }
      else alan += c;
    }
    if (alan !== '' || satir.length) { satir.push(alan); satirlar.push(satir); }
    return satirlar.filter((s) => s.some((x) => x.trim() !== ''));
  }
  /* CSV hücresi: formül enjeksiyonuna karşı = + - @ ile başlayana ' eklenir */
  function hucre(v) {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[;"\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  const csvYaz = (satirlar) => '﻿' + satirlar.map((r) => r.map(hucre).join(';')).join('\r\n');

  /** okul/ogrenciler.csv ya da yüklenen dosya → öğrenci listesine birleştir.
   *  Sütunlar: no;ad;sınıf;şube;pin-hash  (pin-hash 64 haneli hex ise SHA-256("no:PIN"); 4–6 rakamsa düz PIN kabul edilip hash'lenir) */
  async function ogrenciCsvBirlestir(metin, kaynak = 'csv') {
    const satirlar = csvSatirlari(metin);
    if (!satirlar.length) return { eklenen: 0, guncellenen: 0 };
    let bas = 0;
    const ilk = satirlar[0].map((x) => MI.normal(x));
    if (ilk.some((x) => x === 'no' || x.includes('numara') || x === 'ad' || x.includes('sinif'))) bas = 1;
    const liste = Depo.al('ogrenciler', []);
    let eklenen = 0, guncellenen = 0;
    for (const r of satirlar.slice(bas)) {
      const [no, ad, sinif, sube, pin] = r.map((x) => (x || '').trim().replace(/^'/, ''));
      if (!no) continue;
      let pinHash = null;
      if (/^[0-9a-f]{64}$/i.test(pin || '')) pinHash = pin.toLowerCase();
      else if (/^\d{4,6}$/.test(pin || '')) pinHash = await MI.pinHash(no, pin);
      const var_ = liste.find((x) => String(x.no) === no);
      if (var_) {
        Object.assign(var_, { ad: ad || var_.ad, sinif: sinif || var_.sinif, sube: sube || var_.sube });
        if (pinHash && (kaynak !== 'okul-csv' || !var_.pinHash)) var_.pinHash = pinHash;
        guncellenen++;
      } else { liste.push({ no, ad, sinif, sube, pinHash, eklenme: Date.now() }); eklenen++; }
    }
    Depo.yaz('ogrenciler', liste);
    return { eklenen, guncellenen };
  }
  MI.ogrenciCsvBirlestir = ogrenciCsvBirlestir;

  /** Açılışta okul/ogrenciler.csv varsa sessizce birleştir */
  MI.okulListesiniYukle = async () => {
    const t = await MI.Veri.metin('okul/ogrenciler.csv');
    if (t) { try { await ogrenciCsvBirlestir(t, 'okul-csv'); } catch (e) { console.warn('okul/ogrenciler.csv okunamadı', e); } }
  };

  /* ---------------- PIN kapısı ---------------- */
  async function pinKaydi() {
    let k = Depo.al('rehberPin', null);
    // DEMO kopyası: bilinen panel PIN'i 2468, ilk girişte değiştirme zorunlu değil
    if (!k) { k = { hash: await MI.sha256('rehber:' + '2468'), degistirildi: true }; Depo.yaz('rehberPin', k); }
    return k;
  }

  async function rehber(kok, sekme) {
    MI.sayfaBasligi('Rehber paneli');
    MI.Baykus.gizle(true);
    const k = await pinKaydi();
    if (!acik) return kapi(kok, k, sekme);
    if (!k.degistirildi) return pinDegistir(kok, true, sekme);
    panel(kok, sekme || 'sonuclar');
  }

  function kapi(kok, k, sekme) {
    const hata = el('p', { class: 'form-hata', role: 'alert' });
    const pin = el('input', { class: 'girdi', type: 'password', id: 'rehber-pin', inputmode: 'numeric', autocomplete: 'current-password', maxlength: '8' });
    MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, el('form', { class: 'kart giris-kart', onsubmit: async (e) => {
      e.preventDefault();
      const kilit = Depo.al('rehberKilit', null);
      if (kilit && kilit.bitis > Date.now()) { hata.textContent = 'Çok fazla yanlış deneme. 5 dakika bekleyip tekrar dene.'; return; }
      if ((await MI.sha256('rehber:' + pin.value.trim())) === k.hash) { acik = true; Depo.yaz('rehberDeneme', 0); rehber(kok, sekme); return; }
      const s = (Depo.al('rehberDeneme', 0) || 0) + 1;
      Depo.yaz('rehberDeneme', s);
      if (s >= 5) { Depo.yaz('rehberKilit', { bitis: Date.now() + 5 * 60000 }); Depo.yaz('rehberDeneme', 0); }
      hata.textContent = 'PIN eşleşmedi.'; pin.value = ''; pin.focus();
    } },
      MI.ustEtiket('Rehber öğretmen'),
      el('h1', { class: 'sayfa-baslik' }, ikon('kilit'), ' Rehber paneli'),
      el('p', { class: 'aciklama' }, 'Panel PIN’ini yaz.'),
      el('label', { for: 'rehber-pin' }, 'Panel PIN’i'), pin, hata,
      el('button', { class: 'pill pill-birincil genis', type: 'submit' }, 'Paneli aç', ikon('ok-sag', 'pill-ok')))));
    pin.focus();
  }

  function pinDegistir(kok, zorunlu, sekme) {
    const hata = el('p', { class: 'form-hata', role: 'alert' });
    const p1 = el('input', { class: 'girdi', type: 'password', id: 'yeni-rp', inputmode: 'numeric', autocomplete: 'new-password', maxlength: '8' });
    const p2 = el('input', { class: 'girdi', type: 'password', id: 'yeni-rp2', inputmode: 'numeric', autocomplete: 'new-password', maxlength: '8' });
    const form = el('form', { class: 'kart giris-kart', onsubmit: async (e) => {
      e.preventDefault();
      const a = p1.value.trim(), b = p2.value.trim();
      if (!/^\d{4,8}$/.test(a)) { hata.textContent = 'PIN 4–8 rakam olmalı.'; return; }
      if (a === VARSAYILAN_PIN || /^(\d)\1+$/.test(a) || '0123456789'.includes(a)) { hata.textContent = 'Bu PIN çok kolay tahmin edilir. Başka bir PIN seç.'; return; }
      if (a !== b) { hata.textContent = 'İki PIN aynı değil.'; return; }
      Depo.yaz('rehberPin', { hash: await MI.sha256('rehber:' + a), degistirildi: true, tarih: Date.now() });
      MI.bildirim('Panel PIN’i değiştirildi.');
      panel(kok, sekme || 'sonuclar');
    } },
      MI.ustEtiket('Rehber öğretmen'),
      el('h1', { class: 'sayfa-baslik' }, zorunlu ? 'İlk açılış: panel PIN’ini değiştir' : 'Panel PIN’ini değiştir'),
      el('p', { class: 'aciklama' }, 'Varsayılan PIN (0000) kullanılamaz. Bu PIN yalnızca bu cihazda, SHA-256 özeti olarak saklanır.'),
      el('label', { for: 'yeni-rp' }, 'Yeni PIN (4–8 rakam)'), p1,
      el('label', { for: 'yeni-rp2' }, 'Yeni PIN (tekrar)'), p2, hata,
      el('button', { class: 'pill pill-birincil genis', type: 'submit' }, 'Kaydet'));
    if (kok) MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, form));
    p1.focus();
    return form;
  }

  /* ---------------- Panel ---------------- */
  function sonuclar() { return Depo.al('sonuclar', []); }

  function panel(kok, sekme) {
    const sekmeler = [['sonuclar', 'Sonuçlar', 'grafik'], ['ogrenciler', 'Öğrenciler', 'kullanici'], ['ayarlar', 'Ayarlar', 'cop']];
    const govde = el('div', { class: 'panel-govde' });
    MI.temizle(kok).append(el('div', { class: 'sayfa genis-sayfa rehber-panel' },
      el('header', { class: 'panel-ust' },
        el('div', null, MI.ustEtiket('Eskişehir Özel Atayurt Ortaokulu · Rehberlik Servisi'), el('h1', { class: 'sayfa-baslik' }, 'Rehber paneli')),
        el('button', { class: 'pill pill-ikincil kucuk', type: 'button', onclick: () => { acik = false; MI.Baykus.gizle(false); location.hash = '#/'; } }, ikon('kilit'), 'Paneli kilitle')),
      el('nav', { class: 'sekmeler', role: 'tablist' }, sekmeler.map(([id, ad, ik]) => el('a', { role: 'tab', class: 'sekme' + (sekme === id ? ' aktif' : ''), 'aria-selected': String(sekme === id), href: '#/rehber/' + id }, ikon(ik), ad))),
      govde));
    if (sekme === 'ogrenciler') ogrencilerSekmesi(govde);
    else if (sekme === 'ayarlar') ayarlarSekmesi(govde);
    else sonuclarSekmesi(govde);
  }

  function sonuclarSekmesi(govde) {
    const tum = sonuclar().slice().sort((a, b) => (b.tarih || 0) - (a.tarih || 0));
    const siniflar = [...new Set(tum.map((r) => r.ogrenci && r.ogrenci.sinif).filter(Boolean))].sort((a, b) => Number(a) - Number(b));
    const subeler = [...new Set(tum.map((r) => r.ogrenci && r.ogrenci.sube).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const fSinif = el('select', { class: 'girdi kucuk', id: 'f-sinif' }, el('option', { value: '' }, 'Tüm sınıflar'), siniflar.map((s) => el('option', { value: s }, s + '. sınıf')));
    const fSube = el('select', { class: 'girdi kucuk', id: 'f-sube' }, el('option', { value: '' }, 'Tüm şubeler'), subeler.map((s) => el('option', { value: s }, s)));
    const fAra = el('input', { class: 'girdi kucuk', type: 'search', placeholder: 'Ad ya da numara ara', id: 'f-ara' });
    const fTamam = el('select', { class: 'girdi kucuk', id: 'f-tamam' }, el('option', { value: 'tamam' }, 'Tamamlananlar'), el('option', { value: '' }, 'Hepsi (yarım kalanlar dahil)'));
    const ozetKap = el('div', { class: 'sinif-ozet' });
    const tabloKap = el('div', { class: 'tablo-kap' });
    const dosya = el('input', { type: 'file', accept: '.json,application/json', multiple: true, class: 'gorunmez', id: 'json-yukle' });

    const suz = () => tum.filter((r) => {
      const o = r.ogrenci || {};
      if (fTamam.value === 'tamam' && !r.tamamlandi) return false;
      if (fSinif.value && String(o.sinif) !== fSinif.value) return false;
      if (fSube.value && o.sube !== fSube.value) return false;
      const q = MI.normal(fAra.value);
      if (q && !MI.normal((o.ad || '') + ' ' + (o.no || '')).includes(q)) return false;
      return true;
    });

    function ciz() {
      const l = suz();
      // sınıf özeti
      MI.temizle(ozetKap);
      const sayac = new Map();
      l.forEach((r) => (r.ozet && r.ozet.alanlar || []).forEach((a, i) => { const s = sayac.get(a.id) || { ad: a.ad, ilk: 0, toplam: 0 }; s.toplam++; if (i === 0) s.ilk++; sayac.set(a.id, s); }));
      const sirali = [...sayac.entries()].sort((a, b) => b[1].toplam - a[1].toplam);
      const enCok = sirali.length ? sirali[0][1].toplam : 1;
      const tipler = new Map(); l.forEach((r) => { const t = r.ozet && r.ozet.tipAdi; if (t) tipler.set(t, (tipler.get(t) || 0) + 1); });
      ozetKap.append(
        el('div', { class: 'kart' },
          el('h2', { class: 'kucuk-baslik' }, 'Sınıf özeti'),
          el('ul', { class: 'sayaclar' }, el('li', null, el('strong', null, String(l.length)), ' kayıt'),
            el('li', null, el('strong', null, String(new Set(l.map((r) => r.ogrenci && r.ogrenci.no).filter(Boolean)).size)), ' öğrenci'),
            el('li', null, el('strong', null, String(l.filter((r) => r.hedef && r.hedef.meslekId).length)), ' hedef meslekli')),
          sirali.length ? el('div', { class: 'dagilim' }, el('p', { class: 'kucuk-etiket' }, 'Alan dağılımı (ilk 3 alanda görülme · 1. sırada)'),
            sirali.map(([id, s]) => { const a = MI.durum.alanById.get(id); return el('div', { class: 'dagilim-satir', css: MI.renkCss(a ? a.renk : 'teal') },
              el('span', { class: 'dagilim-ad' }, a ? ikon(a.ikon) : null, s.ad), el('div', { class: 'yon-bar' }, el('span', { style: { width: Math.round((s.toplam / enCok) * 100) + '%' } })),
              el('strong', null, String(s.toplam)), el('span', { class: 'ipucu' }, '· ', String(s.ilk))); })) : el('p', { class: 'ipucu' }, 'Henüz özetlenecek sonuç yok.'),
          tipler.size ? el('div', { class: 'cipler statik' }, [...tipler.entries()].sort((a, b) => b[1] - a[1]).map(([t, n]) => el('span', { class: 'cip' }, t, ' · ', String(n)))) : null));
      // tablo
      MI.temizle(tabloKap);
      if (!l.length) { tabloKap.append(el('p', { class: 'ipucu' }, 'Bu filtrelerle kayıt yok. Öğrencilerin “Sonucumu dosyaya kaydet” ile aldığı .json dosyalarını “Sonuç dosyalarını içe aktar” ile ekleyebilirsin.')); return; }
      tabloKap.append(el('table', { class: 'tablo' },
        el('thead', null, el('tr', null, ['Tarih', 'Ad', 'Sınıf', 'Şube', 'İlk 3 alan', 'İlgi yönleri', 'Tip adı', 'Hedef meslek', ''].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', null, l.map((r) => {
          const o = r.ogrenci || {};
          return el('tr', null,
            el('td', null, MI.tarihTr(r.tarih)),
            el('td', null, o.ad || '—', o.no ? el('span', { class: 'ipucu' }, ' #', o.no) : el('span', { class: 'ipucu' }, ' (misafir)'), !r.tamamlandi ? el('span', { class: 'rozet' }, 'yarım') : null),
            el('td', null, o.sinif || ''), el('td', null, o.sube || ''),
            el('td', null, (r.ozet && r.ozet.alanlar || []).map((a) => a.ad + ' %' + a.puan).join(', ') || (r.ozet && r.ozet.yetersiz ? 'Yetersiz yanıt' : '—')),
            el('td', null, (r.ozet && r.ozet.ilgiYonleri || []).join(', ')),
            el('td', null, (r.ozet && r.ozet.tipAdi) || ''),
            el('td', null, r.hedef ? (r.hedef.ad || r.hedef.metin || '') + (r.hedef.yuzde != null ? ' · %' + r.hedef.yuzde : '') : ''),
            el('td', null, el('button', { class: 'ikon-dugme', type: 'button', 'aria-label': 'Kaydı sil', title: 'Kaydı sil', onclick: () => {
              if (!confirm((o.ad || 'Bu') + ' kaydı silinsin mi?')) return;
              Depo.yaz('sonuclar', sonuclar().filter((x) => x.oturumId !== r.oturumId));
              sonuclarSekmesi(MI.temizle(govde));
            } }, ikon('cop'))));
        }))));
    }
    [fSinif, fSube, fTamam].forEach((x) => x.addEventListener('change', ciz));
    fAra.addEventListener('input', ciz);

    dosya.addEventListener('change', async () => {
      let eklenen = 0, hatali = 0;
      const liste = sonuclar();
      for (const f of dosya.files) {
        try {
          const v = JSON.parse(await MI.dosyaOku(f));
          const kayitlar = Array.isArray(v) ? v : [v];
          for (const r of kayitlar) {
            if (!r || r.tur !== 'atayurt-meslekizi-sonuc' || !r.oturumId) { hatali++; continue; }
            const temiz = { tur: r.tur, surum: r.surum, oturumId: String(r.oturumId), tarih: Number(r.tarih) || Date.now(), ogrenci: r.ogrenci || {}, tamamlandi: !!r.tamamlandi, hedef: r.hedef || null, ozet: r.ozet || null, tanima: r.tanima || {}, cevaplar: Array.isArray(r.cevaplar) ? r.cevaplar : [], kesifler: r.kesifler || {}, iceAktarildi: Date.now() };
            const i = liste.findIndex((x) => x.oturumId === temiz.oturumId);
            if (i >= 0) liste[i] = temiz; else liste.push(temiz);
            eklenen++;
          }
        } catch (_) { hatali++; }
      }
      Depo.yaz('sonuclar', liste);
      MI.bildirim(eklenen + ' sonuç içe aktarıldı' + (hatali ? ', ' + hatali + ' dosya okunamadı' : '') + '.');
      sonuclarSekmesi(MI.temizle(govde));
    });

    const csvAl = () => {
      const basliklar = ['Tarih', 'Ad', 'Sinif', 'Sube', 'Kademe', 'Alan1', 'Alan1_Puan', 'Alan2', 'Alan2_Puan', 'Alan3', 'Alan3_Puan', 'IlgiYonu1', 'IlgiYonu2', 'TipAdi', 'HedefMeslek', 'HedefMeslek_Yuzde'];
      const satirlar = suz().map((r) => {
        const o = r.ogrenci || {}, a = (r.ozet && r.ozet.alanlar) || [], y = (r.ozet && r.ozet.ilgiYonleri) || [];
        const t = new Date(r.tarih), iki = (x) => String(x).padStart(2, '0');
        return [t.getFullYear() + '-' + iki(t.getMonth() + 1) + '-' + iki(t.getDate()) + ' ' + iki(t.getHours()) + ':' + iki(t.getMinutes()), o.ad || '', o.sinif || '', o.sube || '', o.kademe || '',
          a[0] ? a[0].ad : '', a[0] ? a[0].puan : '', a[1] ? a[1].ad : '', a[1] ? a[1].puan : '', a[2] ? a[2].ad : '', a[2] ? a[2].puan : '',
          y[0] || '', y[1] || '', (r.ozet && r.ozet.tipAdi) || '', r.hedef ? r.hedef.ad || r.hedef.metin || '' : '', r.hedef && r.hedef.yuzde != null ? r.hedef.yuzde : ''];
      });
      MI.indir('ata-izi-sonuclar-' + new Date().toISOString().slice(0, 10) + '.csv', csvYaz([basliklar, ...satirlar]), 'text/csv');
    };

    govde.append(
      el('div', { class: 'panel-arac' },
        el('div', { class: 'suzgec-satir' }, el('label', { class: 'gorunmez', for: 'f-sinif' }, 'Sınıf'), fSinif, el('label', { class: 'gorunmez', for: 'f-sube' }, 'Şube'), fSube,
          el('label', { class: 'gorunmez', for: 'f-tamam' }, 'Durum'), fTamam, el('label', { class: 'gorunmez', for: 'f-ara' }, 'Ara'), fAra),
        el('div', { class: 'form-dugmeler' },
          el('label', { class: 'pill pill-ikincil kucuk', for: 'json-yukle', tabindex: '0', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dosya.click(); } } }, ikon('yukle'), 'Sonuç dosyalarını içe aktar (.json)'), dosya,
          MI.pill('CSV dışa aktar', null, 'birincil', { class: 'kucuk', onclick: csvAl }),
          MI.pill('Tümünü .json olarak indir', null, 'ikincil', { class: 'kucuk', onclick: () => MI.indir('ata-izi-tum-sonuclar-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(suz(), null, 2)) }))),
      ozetKap, tabloKap);
    ciz();
  }

  function ogrencilerSekmesi(govde) {
    const liste = Depo.al('ogrenciler', []).slice().sort((a, b) => String(a.sinif).localeCompare(String(b.sinif), 'tr', { numeric: true }) || String(a.sube).localeCompare(String(b.sube), 'tr') || String(a.ad).localeCompare(String(b.ad), 'tr'));
    const hata = el('p', { class: 'form-hata', role: 'alert' });
    const no = el('input', { class: 'girdi kucuk', id: 'yo-no', placeholder: 'Numara', required: true });
    const ad = el('input', { class: 'girdi kucuk', id: 'yo-ad', placeholder: 'Ad Soyad', required: true });
    const sinif = el('select', { class: 'girdi kucuk', id: 'yo-sinif' }, ['5', '6', '7', '8'].map((s) => el('option', { value: s }, s + '. sınıf')));
    const sube = el('input', { class: 'girdi kucuk', id: 'yo-sube', placeholder: 'Şube (ör. A)', maxlength: '4' });
    const pin = el('input', { class: 'girdi kucuk', id: 'yo-pin', placeholder: 'PIN (boş = öğrenci ilk girişte belirler)', inputmode: 'numeric', maxlength: '6' });
    const csvDosya = el('input', { type: 'file', accept: '.csv,text/csv', class: 'gorunmez', id: 'csv-yukle' });
    csvDosya.addEventListener('change', async () => {
      const f = csvDosya.files[0]; if (!f) return;
      const r = await ogrenciCsvBirlestir(await MI.dosyaOku(f), 'panel');
      MI.bildirim(r.eklenen + ' öğrenci eklendi, ' + r.guncellenen + ' öğrenci güncellendi.');
      ogrencilerSekmesi(MI.temizle(govde));
    });

    const ekleForm = el('form', { class: 'kart ogrenci-ekle', onsubmit: async (e) => {
      e.preventDefault(); hata.textContent = '';
      const n = no.value.trim();
      if (!/^[0-9A-Za-z-]{1,12}$/.test(n)) { hata.textContent = 'Numara yalnızca harf ve rakam olmalı.'; return; }
      if (!ad.value.trim()) { hata.textContent = 'Ad yaz.'; return; }
      if (pin.value && !/^\d{4,6}$/.test(pin.value.trim())) { hata.textContent = 'PIN 4–6 rakam olmalı.'; return; }
      const l = Depo.al('ogrenciler', []);
      if (l.some((x) => String(x.no) === n)) { hata.textContent = 'Bu numarayla bir öğrenci zaten var.'; return; }
      l.push({ no: n, ad: ad.value.trim(), sinif: sinif.value, sube: sube.value.trim().toLocaleUpperCase('tr'), pinHash: pin.value ? await MI.pinHash(n, pin.value.trim()) : null, eklenme: Date.now() });
      Depo.yaz('ogrenciler', l);
      MI.bildirim('Öğrenci eklendi.');
      ogrencilerSekmesi(MI.temizle(govde));
    } },
      el('h2', { class: 'kucuk-baslik' }, 'Öğrenci ekle'),
      el('div', { class: 'suzgec-satir' }, no, ad, sinif, sube, pin, el('button', { class: 'pill pill-birincil kucuk', type: 'submit' }, 'Ekle')), hata,
      el('p', { class: 'ipucu' }, 'Toplu ekleme için CSV: ', el('code', null, 'no;ad;sınıf;şube;pin-hash'), '. Son sütun SHA-256("no:PIN") ya da düz 4–6 haneli PIN olabilir (düz PIN içe aktarırken özetlenir). Boş bırakılırsa öğrenci ilk girişte kendi PIN’ini belirler.'),
      el('div', { class: 'form-dugmeler' },
        el('label', { class: 'pill pill-ikincil kucuk', for: 'csv-yukle', tabindex: '0', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); csvDosya.click(); } } }, ikon('yukle'), 'CSV ile öğrenci içe aktar'), csvDosya,
        MI.pill('Öğrenci listesini CSV indir', null, 'ikincil', { class: 'kucuk', onclick: () => MI.indir('ogrenciler.csv', csvYaz([['no', 'ad', 'sınıf', 'şube', 'pin-hash'], ...Depo.al('ogrenciler', []).map((x) => [x.no, x.ad, x.sinif, x.sube, x.pinHash || ''])]), 'text/csv') })));

    govde.append(ekleForm,
      el('div', { class: 'tablo-kap' }, liste.length ? el('table', { class: 'tablo' },
        el('thead', null, el('tr', null, ['No', 'Ad', 'Sınıf', 'Şube', 'PIN', ''].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', null, liste.map((x) => el('tr', null,
          el('td', null, String(x.no)), el('td', null, x.ad || ''), el('td', null, x.sinif || ''), el('td', null, x.sube || ''),
          el('td', null, x.pinHash ? el('span', { class: 'rozet rozet-dogru' }, 'Belirlendi') : el('span', { class: 'rozet' }, 'İlk girişte')),
          el('td', { class: 'satir-dugmeler' },
            el('button', { class: 'ikon-dugme', type: 'button', title: 'PIN’i sıfırla', 'aria-label': (x.ad || x.no) + ' PIN’ini sıfırla', onclick: () => {
              if (!confirm((x.ad || x.no) + ' için PIN sıfırlansın mı? Öğrenci bir sonraki girişte yeni PIN belirler.')) return;
              const l = Depo.al('ogrenciler', []); const o = l.find((y) => String(y.no) === String(x.no)); if (o) { o.pinHash = null; Depo.yaz('ogrenciler', l); Depo.sil('kilit:' + x.no); Depo.yaz('deneme:' + x.no, 0); }
              ogrencilerSekmesi(MI.temizle(govde));
            } }, ikon('yenile')),
            el('button', { class: 'ikon-dugme', type: 'button', title: 'Öğrenciyi sil', 'aria-label': (x.ad || x.no) + ' öğrencisini sil', onclick: () => {
              if (!confirm((x.ad || x.no) + ' listeden silinsin mi? (Sonuç kayıtları silinmez.)')) return;
              Depo.yaz('ogrenciler', Depo.al('ogrenciler', []).filter((y) => String(y.no) !== String(x.no)));
              ogrencilerSekmesi(MI.temizle(govde));
            } }, ikon('cop'))))))) : el('p', { class: 'ipucu' }, 'Henüz öğrenci yok. Yukarıdan ekleyebilir ya da CSV içe aktarabilirsin. Sunucuda okul/ogrenciler.csv dosyası varsa açılışta otomatik okunur.')));
  }

  function ayarlarSekmesi(govde) {
    govde.append(
      el('div', { class: 'kart' }, el('h2', { class: 'kucuk-baslik' }, 'Panel PIN’i'), el('p', null, 'Panel PIN’ini değiştirmek için:'),
        MI.pill('PIN’i değiştir', null, 'ikincil', { class: 'kucuk', onclick: () => { MI.temizle(govde).append(pinDegistir(null, false, 'ayarlar')); } })),
      el('div', { class: 'kart' }, el('h2', { class: 'kucuk-baslik' }, 'Depolama'),
        el('p', null, 'Kullanılan depolama: ', el('strong', null, Depo.tur()), Depo.kalici() ? ' (kalıcı)' : ' (kalıcı değil — sayfa kapanınca silinir)'),
        el('p', { class: 'ipucu' }, 'Tüm veriler yalnızca bu tarayıcıda, “atayurt-mi:” önekli anahtarlarla tutulur. Başka cihazlardaki sonuçları .json dosyası olarak içe aktarabilirsin.')),
      el('div', { class: 'kart tehlike' }, el('h2', { class: 'kucuk-baslik' }, 'Verileri temizle'),
        el('p', null, 'Bu cihazdaki sonuçları ya da tüm uygulama verilerini silebilirsin. Önce CSV/JSON yedeği al.'),
        el('div', { class: 'form-dugmeler' },
          MI.pill('Tüm sonuç kayıtlarını sil', null, 'ikincil', { class: 'kucuk', onclick: () => { if (confirm('Bu cihazdaki TÜM sonuç kayıtları silinsin mi?')) { Depo.yaz('sonuclar', []); MI.bildirim('Sonuçlar silindi.'); } } }),
          MI.pill('Öğrenci oturumlarını temizle', null, 'ikincil', { class: 'kucuk', onclick: () => { if (confirm('Bu cihazdaki yarım kalan/tamamlanan öğrenci oturumları silinsin mi? (Sonuç kayıtları kalır.)')) { Depo.anahtarlar().filter((k) => k.startsWith('oturum:')).forEach((k) => Depo.sil(k)); Depo.sil('aktif'); Depo.sil('kullanici'); MI.uygulama.menuGuncelle(); MI.bildirim('Oturumlar temizlendi.'); } } }))));
  }

  /* ---------------- KVKK yer tutucu ---------------- */
  function kvkk(kok) {
    MI.sayfaBasligi('Kişisel verilerin korunması');
    MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, el('article', { class: 'kart metin-sayfa' },
      MI.ustEtiket('Aydınlatma metni'),
      el('h1', { class: 'sayfa-baslik' }, 'Kişisel verilerin korunması'),
      el('p', { class: 'bilgi-notu' }, 'Bu sayfa, Eskişehir Özel Atayurt Ortaokulu’nun KVKK aydınlatma metni için yer tutucudur. Okulun resmî metni buraya eklenecektir.'),
      el('h2', { class: 'kucuk-baslik' }, 'Bu uygulama verileri nasıl işler?'),
      el('ul', { class: 'tik-liste' },
        ['Öğrencinin adı, numarası, sınıfı, şubesi, test cevapları ve sonuç özeti yalnızca kullanılan cihazın tarayıcısında saklanır.',
          'Hiçbir veri internete ya da bir sunucuya gönderilmez; analitik ya da çerez kullanılmaz.',
          'PIN’ler açık metin olarak değil, SHA-256 özeti olarak saklanır.',
          'Sonuçlar yalnızca öğrencinin kendi kaydettiği dosya ya da rehber öğretmenin cihazındaki panel üzerinden görülebilir.',
          'Sonuçlar bir yetenek ya da başarı ölçümü değildir; keşif amaçlıdır.'].map((t) => el('li', null, ikon('tik'), el('span', null, t)))))));
    MI.Baykus.sayfa(null);
  }

  MI.Rehber = { rehber: (kok, sekme) => { rehber(kok, sekme); }, kvkk, csvYaz };
})();
