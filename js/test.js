/* Ata İzi · Atayurt — öğrenci akışı
 * Öğrenci girişi, "Seni tanıyalım" formu, 10 tanışma sorusu, 20 soruluk genel keşif,
 * sonuç ekranı, 4 soruluk meslek keşfi. Tüm hesaplar puanlama.js (değiştirilmeden) üzerinden.
 */
(function () {
  'use strict';
  const MI = window.MI;
  const { el, ikon, Depo, Oturum } = MI;
  const UNDECIDED = 'undecided';
  const d = () => MI.durum;
  const P = () => MI.durum.P;
  const I = () => MI.durum.icerik;

  const ILLER = ['Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya', 'Ardahan', 'Artvin', 'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkâri', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul', 'İzmir', 'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kilis', 'Kırıkkale', 'Kırklareli', 'Kırşehir', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş', 'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Şanlıurfa', 'Siirt', 'Sinop', 'Sivas', 'Şırnak', 'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak'];
  const PUAN_TURLERI = [{ id: 'SAY', ad: 'Sayısal (SAY)' }, { id: 'EA', ad: 'Eşit ağırlık (EA)' }, { id: 'SOZ', ad: 'Sözel (SÖZ)' }, { id: 'DIL', ad: 'Yabancı dil (DİL)' }, { id: 'TYT', ad: 'TYT (önlisans)' }];
  const SIRALAMA = ['İlk 10 bin', '10 bin – 50 bin', '50 bin – 150 bin', '150 bin – 300 bin', '300 bin – 600 bin', '600 bin ve sonrası'];

  /* ---------------- yardımcılar ---------------- */
  const havuzAdi = (o) => Oturum.havuz(o);
  const ad1 = (o) => (o && o.ogrenci && o.ogrenci.ad ? o.ogrenci.ad.trim().split(/\s+/)[0] : '');
  const kesifKategori = (m) => (m ? d().kesifKategoriById.get(m.soruKategoriId) || null : null);
  const yonlendir = (h) => { if (location.hash === h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };
  MI.yonlendir = yonlendir;
  // location.replace('#...') bazı mobil tarayıcılarda (ör. iOS Safari) hashchange olayı üretmeyebiliyor;
  // bu yüzden adresi değiştirip yönlendirmeyi kendimiz tetikliyoruz (geri tuşu geçmişine kayıt eklemez).
  const hashDegistir = (h) => {
    try { history.replaceState(history.state, '', location.pathname + location.search + h); } catch (_) { location.hash = h; }
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };

  function cevapYaz(liste, qid, oid) {
    const i = liste.findIndex((c) => c.questionId === qid);
    if (i >= 0) liste[i] = { questionId: qid, optionId: oid };
    else liste.push({ questionId: qid, optionId: oid });
  }
  const cevapAl = (liste, qid) => { const c = liste.find((x) => x.questionId === qid); return c ? c.optionId : undefined; };

  function kufurlu(ad) {
    const sm = (I().ekran_metinleri && I().ekran_metinleri.StudentFormPage) || [];
    const liste = (sm.find((s) => s.startsWith('orospu.')) || '').split('.').map(MI.normal).filter(Boolean);
    const beyaz = new Set((sm.find((s) => s.startsWith('ışık.')) || '').split('.').map(MI.normal).filter(Boolean));
    const ifadeler = ['geri zekalı', 'göt veren', 'orospu çocuğu', 'amına koyayım', 'ananı sikeyim', 'piç kurusu', 'eşek oğlu', 'malsın'].filter((f) => sm.includes(f)).map(MI.normal);
    const n = MI.normal(ad);
    if (!n) return false;
    if (ifadeler.some((f) => (' ' + n + ' ').includes(' ' + f + ' ') || n.replace(/ /g, '').includes(f.replace(/ /g, '')))) return true;
    return n.split(' ').some((k) => !beyaz.has(k) && liste.some((b) => k === b || (b.length >= 4 && k.startsWith(b))));
  }

  /* ---------------- meslek arama (hedef meslek) ---------------- */
  function meslekAra(sorgu, limit = 6) {
    const q = MI.normal(sorgu);
    if (q.length < 2) return [];
    const qt = q.split(' ');
    const sonuc = [];
    for (const m of d().meslekler) {
      if (!m._n) { m._n = MI.normal(m.ad); m._r = MI.normal(m.resmiAd || ''); m._e = (m.esAnlamlilar || []).map(MI.normal); m._u = (m.uzmanliklar || []).map((u) => MI.normal(typeof u === 'string' ? u : u.ad || '')); }
      const hepsi = [m._n, m._r, ...m._e, ...m._u].join(' ');
      let p = 0;
      if (m._n === q || m._r === q || m._e.includes(q)) p = 100;
      else if (m._n.startsWith(q)) p = 85;
      else if (m._r.startsWith(q) || m._e.some((x) => x.startsWith(q))) p = 75;
      else if (m._n.includes(q)) p = 65;
      else if (m._r.includes(q) || m._e.some((x) => x.includes(q))) p = 55;
      else if (m._u.some((x) => x.includes(q))) p = 50;
      else if (qt.every((t) => hepsi.includes(t))) p = 45;
      else if (qt.every((t) => t.length >= 5 && hepsi.split(' ').some((w) => w.length >= 4 && (w.startsWith(t.slice(0, t.length - 2)) || t.startsWith(w))))) p = 35;
      if (p) sonuc.push({ m, p });
    }
    return sonuc.sort((a, b) => b.p - a.p || a.m.ad.localeCompare(b.m.ad, 'tr')).slice(0, limit);
  }
  MI.meslekAra = meslekAra;

  function netlestirmeGrubu(q) {
    const n = MI.normal(q);
    for (const g of (I().hedef_netlestirme && I().hedef_netlestirme.gruplar) || []) {
      for (const t of g.tetikleyiciler || []) {
        const tn = MI.normal(t);
        if (n === tn || (' ' + n + ' ').includes(' ' + tn + ' ')) return g;
      }
    }
    return null;
  }

  /* ======================= Öğrenci girişi ======================= */
  async function ogrenciListesi() { return Depo.al('ogrenciler', []); }

  function giris(kok) {
    MI.sayfaBasligi('Öğrenci girişi');
    const k = Oturum.kullanici();
    if (k && !k.misafir) return girisYapildi(kok, k);
    const hata = el('p', { class: 'form-hata', role: 'alert', id: 'giris-hata' });
    const no = el('input', { class: 'girdi', id: 'giris-no', name: 'no', autocomplete: 'username', inputmode: 'numeric', placeholder: 'Örn. 1024', required: true, 'aria-describedby': 'giris-hata' });
    const pin = el('input', { class: 'girdi', id: 'giris-pin', name: 'pin', type: 'password', autocomplete: 'current-password', inputmode: 'numeric', maxlength: '6', placeholder: '••••', 'aria-describedby': 'giris-hata' });
    const goster = el('input', { type: 'checkbox', id: 'pin-goster', onchange: (e) => { pin.type = e.target.checked ? 'text' : 'password'; } });
    const pinKutu = el('div', { class: 'alan-grup' }, el('label', { for: 'giris-pin' }, "PIN'in"), pin,
      el('label', { class: 'kucuk-onay', for: 'pin-goster' }, goster, "PIN'i göster"));
    const yeniKutu = el('div', { class: 'yeni-pin', hidden: true });
    const dugme = el('button', { class: 'pill pill-birincil genis', type: 'submit' }, 'Giriş yap', ikon('ok-sag', 'pill-ok'));
    let yeniPinModu = null;

    const form = el('form', { class: 'kart giris-kart', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      hata.textContent = '';
      const n = no.value.trim();
      if (!/^[0-9A-Za-zÇĞİÖŞÜçğıöşü-]{1,12}$/.test(n)) { hata.textContent = 'Öğrenci numaranı yaz (yalnızca harf ve rakam).'; no.focus(); return; }
      const liste = await ogrenciListesi();
      const ogr = liste.find((x) => String(x.no) === n);
      if (!ogr) { hata.textContent = "Bu numarayla bir kayıt bulunamadı. Numaranı rehber öğretmeninin listesindeki gibi yaz; olmuyorsa rehber öğretmenine sor."; return; }
      const kilit = Depo.al('kilit:' + n, null);
      if (kilit && kilit.bitis > Date.now()) { hata.textContent = 'Çok fazla yanlış PIN denendiği için hesabın 15 dakika kapalı. Biraz bekleyip tekrar dene.'; return; }

      if (!ogr.pinHash) {
        if (yeniPinModu !== n) {
          yeniPinModu = n;
          pinKutu.hidden = true;
          MI.temizle(yeniKutu);
          yeniKutu.append(
            el('p', { class: 'bilgi-notu' }, 'İlk girişin. Kendine 4 haneli bir PIN belirle; bundan sonra numaran ve bu PIN’le gireceksin.'),
            el('label', { for: 'yeni-pin' }, "Yeni PIN'in"), el('input', { class: 'girdi', id: 'yeni-pin', type: 'password', inputmode: 'numeric', maxlength: '6', autocomplete: 'new-password' }),
            el('p', { class: 'ipucu' }, '4–6 rakam. 1234, 1111 gibi PIN’ler kabul edilmez.'),
            el('label', { for: 'yeni-pin-2' }, "PIN'in (tekrar)"), el('input', { class: 'girdi', id: 'yeni-pin-2', type: 'password', inputmode: 'numeric', maxlength: '6', autocomplete: 'new-password' }));
          yeniKutu.hidden = false;
          dugme.firstChild.textContent = "PIN'imi belirle ve gir";
          yeniKutu.querySelector('#yeni-pin').focus();
          return;
        }
        const p1 = yeniKutu.querySelector('#yeni-pin').value.trim(), p2 = yeniKutu.querySelector('#yeni-pin-2').value.trim();
        if (!/^\d{4,6}$/.test(p1)) { hata.textContent = 'PIN 4–6 rakamdan oluşur.'; return; }
        if (/^(\d)\1+$/.test(p1) || '0123456789'.includes(p1) || '9876543210'.includes(p1)) { hata.textContent = 'Bu PIN çok kolay tahmin edilir. Başka bir PIN seç.'; return; }
        if (p1 !== p2) { hata.textContent = 'İki PIN aynı değil. Yeniden yaz.'; return; }
        ogr.pinHash = await MI.pinHash(n, p1);
        ogr.pinBelirlendi = Date.now();
        Depo.yaz('ogrenciler', liste);
        return oturumAc(ogr);
      }
      if (!/^\d{4,6}$/.test(pin.value.trim())) { hata.textContent = 'PIN 4–6 rakamdan oluşur.'; pin.focus(); return; }
      const h = await MI.pinHash(n, pin.value);
      if (h !== ogr.pinHash) {
        const sayac = (Depo.al('deneme:' + n, 0) || 0) + 1;
        Depo.yaz('deneme:' + n, sayac);
        if (sayac >= 5) { Depo.yaz('kilit:' + n, { bitis: Date.now() + 15 * 60 * 1000 }); Depo.yaz('deneme:' + n, 0); hata.textContent = 'Çok fazla yanlış PIN denendiği için hesabın 15 dakika kapalı. Biraz bekleyip tekrar dene.'; }
        else hata.textContent = "PIN eşleşmedi. Tekrar dene; unuttuysan rehber öğretmenine söyle.";
        pin.value = ''; pin.focus();
        return;
      }
      Depo.yaz('deneme:' + n, 0);
      oturumAc(ogr);
    } },
      MI.ustEtiket('Öğrenci girişi'),
      el('h1', { class: 'sayfa-baslik' }, 'Öğrenci numaranı ve PIN’ini yaz'),
      el('p', { class: 'demo-notu' }, el('strong', null, 'Demo: '), 'öğrenci no ', el('strong', null, '1001'), ', PIN ', el('strong', null, '1234'), '. Diğer deneme numaraları: 1002 ve 1003 (PIN 1234).'),
      el('div', { class: 'alan-grup' }, el('label', { for: 'giris-no' }, 'Öğrenci numaran'), no),
      pinKutu, yeniKutu, hata, dugme,
      el('p', { class: 'ipucu orta' }, "PIN'ini unuttuysan rehber öğretmenine söyle."),
      el('div', { class: 'ayrac' }, el('span', null, 'ya da')),
      el('button', { class: 'pill pill-ikincil genis', type: 'button', onclick: () => {
        Oturum.kullaniciYaz({ misafir: true });
        MI.uygulama && MI.uygulama.menuGuncelle();
        Oturum.yeni();
        yonlendir('#/basla');
      } }, 'Misafir olarak dene'),
      el('p', { class: 'ipucu orta' }, 'Misafir kaydı yalnızca bu cihazda tutulur. Bilgilerinin nasıl kullanıldığını ', el('a', { href: '#/kvkk' }, 'aydınlatma metninde'), ' okuyabilirsin.'));

    function oturumAc(ogr) {
      const sinifSayi = parseInt(String(ogr.sinif || '').replace(/\D/g, ''), 10);
      Oturum.kullaniciYaz({ no: String(ogr.no), ad: ogr.ad || '', sinif: isNaN(sinifSayi) ? '' : String(sinifSayi), sube: ogr.sube || '', kademe: sinifSayi >= 9 ? 'lise' : sinifSayi >= 5 ? 'ortaokul' : '' });
      MI.uygulama && MI.uygulama.menuGuncelle();
      girisYapildi(kok, Oturum.kullanici());
    }

    MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, form));
    MI.Baykus.sayfa('Öğrenci numaranı ve PIN’ini yaz. PIN’ini unuttuysan rehber öğretmenine söyle.', 'selam');
    no.focus();
  }

  function girisYapildi(kok, k) {
    const o = Oturum.aktif();
    const ayni = o && o.ogrenci && String(o.ogrenci.no) === String(k.no);
    const devam = ayni && !o.tamamlandi;
    const tamam = ayni && o.tamamlandi;
    MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, el('div', { class: 'kart giris-kart' },
      MI.ustEtiket('Öğrenci girişi'),
      el('h1', { class: 'sayfa-baslik' }, 'Merhaba, ', (k.ad || '').split(/\s+/)[0] || 'öğrenci', '!'),
      el('p', { class: 'aciklama' }, [k.sinif ? k.sinif + '. sınıf' : '', k.sube ? k.sube + ' şubesi' : ''].filter(Boolean).join(' · ')),
      devam ? MI.pill('DEVAM ET', null, 'birincil', { class: 'genis', ok: true, onclick: () => yonlendir(devamYolu(o)) }) : null,
      tamam ? MI.pill('Sonucumu gör', '#/sonuc', 'birincil', { class: 'genis', ok: true }) : null,
      MI.pill(devam || tamam ? 'Yeni bir keşfe başla' : 'Keşfe başla', null, devam || tamam ? 'ikincil' : 'birincil', { class: 'genis', ok: !(devam || tamam), onclick: () => { Oturum.yeni(); yonlendir('#/basla'); } }),
      el('button', { class: 'metin-dugme', type: 'button', onclick: () => { Oturum.kullaniciYaz(null); Depo.sil('aktif'); MI.uygulama && MI.uygulama.menuGuncelle(); yonlendir('#/ogrenci/giris'); } }, 'Sen değil misin? Çıkış yap'))));
    MI.Baykus.sayfa(devam ? 'Tekrar hoş geldin! ‘DEVAM ET’ düğmesiyle keşfine kaldığın yerden devam edebilirsin.' : 'Merhaba! Hazır olduğunda ‘Keşfe başla’ düğmesine basabilirsin.', 'selam');
  }

  /* Devam edilecek yer */
  function devamYolu(o) {
    if (!o) return '#/basla';
    if (o.tamamlandi) return '#/sonuc';
    if (o.asama === 'form') return '#/basla';
    if (o.asama === 'kesif' && o.akisKesif) return '#/kesif/' + o.akisKesif + '/1';
    const n = ilkCevapsiz(o);
    return '#/test/' + n;
  }
  MI.devamYolu = devamYolu;

  /* ======================= Seni tanıyalım ======================= */
  function formAdimlari(o) {
    const s = [];
    const og = o.ogrenci;
    // girişten gelen bilgiler oturum başında sabitlenir; yalnız eksikler sorulur
    if (!o.girisBilgisi) { const k = Oturum.kullanici() || {}; o.girisBilgisi = { ad: !!k.ad, sinif: !!k.sinif, no: !!k.no }; }
    const gb = o.girisBilgisi;
    if (!gb.ad) s.push('ad');
    if (!gb.sinif) { s.push('kademe'); if (og.kademe !== 'mezun') s.push('sinif'); }
    if (!gb.no) s.push('sehir');
    if (og.kademe === 'lise' || og.kademe === 'mezun') {
      s.push('liseTuru', 'puanTuru');
      if (['mtal', 'cpal', 'mesem'].includes(og.liseTuru)) s.push('mtalAlani');
      s.push('siralama');
    }
    s.push('hedef');
    for (const q of I().tanisma_sorulari.sorular) s.push(q.id);
    return s;
  }

  function basla(kok, adimAdi) {
    MI.sayfaBasligi('Seni tanıyalım');
    if (!Oturum.kullanici()) return yonlendir('#/ogrenci/giris');
    let o = Oturum.aktif();
    if (!o || o.tamamlandi) o = Oturum.yeni();
    if (o.asama !== 'form' && !adimAdi) return yonlendir(devamYolu(o));
    const adimlar = formAdimlari(o);
    if (!adimAdi) {
      // ilk eksik adıma git
      const ilk = adimlar.find((a) => !adimDolu(o, a)) || adimlar[adimlar.length - 1];
      return hashDegistir('#/basla/' + ilk);
    }
    const i = adimlar.indexOf(adimAdi);
    if (i < 0) return hashDegistir('#/basla');
    if (!o.formAcildi) {
      o.formAcildi = true; Oturum.kaydet(o);
      return MI.gecisSahnesi('Önce tanışalım', 'Hop! 10 soru hazır.', { sure: 1300 }).then(() => formAdimiCiz(kok, o, adimlar, i));
    }
    formAdimiCiz(kok, o, adimlar, i);
  }

  function adimDolu(o, a) {
    const og = o.ogrenci;
    switch (a) {
      case 'ad': return !!og.ad;
      case 'kademe': return !!og.kademe;
      case 'sinif': return !!og.sinif;
      case 'sehir': return !!og.sehirOnay;
      case 'liseTuru': return og.liseTuru !== undefined;
      case 'puanTuru': return og.puanTuru !== undefined;
      case 'mtalAlani': return og.mtalAlani !== undefined;
      case 'siralama': return og.siralama !== undefined;
      case 'hedef': return o.hedef !== null && o.hedef !== undefined;
      default: return o.tanima[a] !== undefined || (o.tanimaGecilen || []).includes(a);
    }
  }

  function formAdimiCiz(kok, o, adimlar, i) {
    const a = adimlar[i];
    const og = o.ogrenci;
    const sonraki = () => {
      Oturum.kaydet(o);
      const yeni = formAdimlari(o);
      const j = yeni.indexOf(a);
      if (j >= 0 && j < yeni.length - 1) yonlendir('#/basla/' + yeni[j + 1]);
      else formBitti(o);
    };
    const tanismaMi = /^k\d+$/.test(a);
    const toplam = adimlar.length;
    const ilerleme = el('div', { class: 'ilerleme', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(toplam), 'aria-valuenow': String(i + 1), 'aria-label': 'Test ilerlemesi' },
      el('span', { style: { width: Math.round(((i + 1) / toplam) * 100) + '%' } }));
    const ust = el('div', { class: 'form-ust' },
      el('p', { class: 'ust-etiket' }, 'Seni tanıyalım · ', String(i + 1), ' / ', String(toplam)), ilerleme);
    const govde = el('div', { class: 'form-govde' });
    const alt = el('div', { class: 'form-alt' },
      i > 0 ? el('button', { class: 'metin-dugme', type: 'button', onclick: () => history.back() }, ikon('ok-sol'), 'Önceki soru') : el('a', { class: 'metin-dugme', href: '#/' }, ikon('ok-sol'), 'Ana sayfaya dön'));
    const kap = el('div', { class: 'sayfa dar form-sayfa' + (tanismaMi ? ' tanisma' : '') }, ust, govde, alt);
    MI.temizle(kok).append(kap);

    const devamDugme = (fn, metin = 'Devam et') => el('button', { class: 'pill pill-birincil', type: 'submit', onclick: fn }, metin, ikon('ok-sag', 'pill-ok'));
    const gecDugme = (alanAdi, metin = 'Şimdilik geç') => el('button', { class: 'metin-dugme', type: 'button', onclick: () => { og[alanAdi] = null; MI.Baykus.atlamaOnayi(); sonraki(); } }, metin);
    const enterIpucu = el('p', { class: 'enter-ipucu', 'aria-hidden': 'true' }, 'Devam etmek için ', el('kbd', null, 'Enter'), ' tuşuna bas');
    const soru = (t) => el('h1', { class: 'form-soru' }, t);
    const secenekKartlari = (secenekler, secili, sec, sinif = '') => el('div', { class: 'secenek-izgara ' + sinif, role: 'group' },
      secenekler.map((s) => el('button', { type: 'button', class: 'secenek-kart' + (secili === s.id ? ' secili' : ''), 'aria-pressed': String(secili === s.id), onclick: () => sec(s.id) },
        s.ikon ? ikon(s.ikon, 'secenek-ikon') : null, el('span', { class: 'secenek-metin' }, s.ad), s.alt ? el('span', { class: 'secenek-alt' }, s.alt) : null)));

    switch (a) {
      case 'ad': {
        const hata = el('p', { class: 'form-hata', role: 'alert' });
        const inp = el('input', { class: 'girdi buyuk', id: 'f-ad', autocomplete: 'given-name', maxlength: '30', value: og.ad || '', placeholder: 'Adın' });
        govde.append(el('form', { onsubmit: (e) => {
          e.preventDefault();
          const v = inp.value.trim().replace(/\s+/g, ' ');
          if (!/^[A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû' -]{2,30}$/.test(v)) { hata.textContent = 'Adını harflerle yaz (soyadına gerek yok).'; return; }
          if (kufurlu(v)) { hata.textContent = 'Bu isim uygun değil. Lütfen kendi adını yaz.'; return; }
          og.ad = v.split(' ')[0];
          sonraki();
        } }, soru('Sana nasıl hitap edelim?'), el('label', { class: 'gorunmez', for: 'f-ad' }, 'Adın'), inp, hata, el('div', { class: 'form-dugmeler' }, devamDugme()), enterIpucu));
        inp.focus();
        MI.Baykus.sayfa('Sadece adını yazman yeterli; soyadına gerek yok.', 'selam', ['Adını yazdıktan sonra devam okuna dokunabilir ya da klavyeden Enter’a basabilirsin.']);
        break;
      }
      case 'kademe': {
        if (!og.kademe) og.kademe = 'ortaokul';
        govde.append(og.ad ? el('p', { class: 'form-selam' }, 'Memnun oldum, ', og.ad, '!') : null,
          soru('Ortaokulda mısın, lisede mi, mezun musun?'),
          secenekKartlari([{ id: 'ortaokul', ad: 'Ortaokul', ikon: 'okul' }, { id: 'lise', ad: 'Lise', ikon: 'graduation-cap' }, { id: 'mezun', ad: 'Liseyi bitirdim', alt: 'Mezun', ikon: 'trophy' }], og.kademe,
            (id) => { if (og.kademe !== id) { og.kademe = id; og.sinif = ''; } sonraki(); }, 'uclu'));
        MI.Baykus.sayfa('Ortaokulda mısın, lisede mi, yoksa mezun musun? Birini seç.', 'merak');
        break;
      }
      case 'sinif': {
        const siniflar = og.kademe === 'lise' ? [9, 10, 11, 12] : [5, 6, 7, 8];
        govde.append(soru('Kaçıncı sınıftasın?'),
          secenekKartlari(siniflar.map((s) => ({ id: String(s), ad: s + '. sınıf' })), String(og.sinif || ''), (id) => { og.sinif = id; sonraki(); }, 'dortlu'));
        MI.Baykus.sayfa('Sınıfını seç.', 'merak', ['Sınıfını seçince sonraki soruya geçeriz.']);
        break;
      }
      case 'sehir': {
        const dl = el('datalist', { id: 'il-listesi' }, ILLER.map((x) => el('option', { value: x })));
        const inp = el('input', { class: 'girdi buyuk', id: 'f-sehir', list: 'il-listesi', value: og.sehir || 'Eskişehir', autocomplete: 'address-level1' });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.form && inp.form.requestSubmit(); } });
        govde.append(el('form', { onsubmit: (e) => { e.preventDefault(); og.sehir = inp.value.trim() || 'Eskişehir'; og.sehirOnay = true; sonraki(); } },
          soru('Hangi şehirde yaşıyorsun?'), el('label', { class: 'gorunmez', for: 'f-sehir' }, 'Yaşadığın şehir'), inp, dl,
          el('div', { class: 'form-dugmeler' }, devamDugme(), el('button', { class: 'metin-dugme', type: 'button', onclick: () => { og.sehirOnay = true; sonraki(); } }, 'Şimdilik geç')), enterIpucu));
        inp.focus();
        MI.Baykus.sayfa('Şehrin adını yazınca liste daralır. Bu soru isteğe bağlı; istersen geçebilirsin.', 'merak');
        break;
      }
      case 'liseTuru': {
        govde.append(soru(og.kademe === 'mezun' ? 'Hangi lise türünden mezun oldun?' : 'Hangi lise türünde okuyorsun?'),
          secenekKartlari(I().lise_turleri_kisa.map((l) => ({ id: l.id, ad: l.ad })), og.liseTuru, (id) => { og.liseTuru = id; sonraki(); }, 'liste'),
          el('div', { class: 'form-dugmeler' }, gecDugme('liseTuru')));
        MI.Baykus.sayfa('Okuduğun ya da bitirdiğin lise türünü seç. İstersen bu soruyu geçebilirsin.', 'merak');
        break;
      }
      case 'puanTuru': {
        govde.append(soru("YKS'de hangi puan türüyle ilerlemeyi düşünüyorsun?"),
          secenekKartlari(PUAN_TURLERI, og.puanTuru, (id) => { og.puanTuru = id; sonraki(); }, 'liste'),
          el('div', { class: 'form-dugmeler' }, gecDugme('puanTuru')));
        MI.Baykus.sayfa('Önlisansa TYT puanıyla gireceksen TYT’yi seç; kararsızsan geçebilirsin.', 'dusunuyor');
        break;
      }
      case 'mtalAlani': {
        const dl = el('datalist', { id: 'mtal-listesi' });
        MI.Veri.yukle('veri/mtal-ve-diger-alanlar.json', true).then((v) => {
          const liste = Array.isArray(v) ? v : (v && (v.alanlar || v.mtal || v.liste)) || [];
          liste.forEach((x) => dl.appendChild(el('option', { value: typeof x === 'string' ? x : x.ad || x.name || '' })));
        });
        const inp = el('input', { class: 'girdi buyuk', id: 'f-mtal', list: 'mtal-listesi', value: og.mtalAlani || '' });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.form && inp.form.requestSubmit(); } });
        govde.append(el('form', { onsubmit: (e) => { e.preventDefault(); og.mtalAlani = inp.value.trim() || null; sonraki(); } },
          soru('Meslek lisesindeki alanın hangisi?'), el('label', { class: 'gorunmez', for: 'f-mtal' }, 'Alanın'), inp, dl,
          el('div', { class: 'form-dugmeler' }, devamDugme(), gecDugme('mtalAlani'))));
        inp.focus();
        MI.Baykus.sayfa('Meslek lisesindeki alanını ara ya da listeden seç.', 'merak');
        break;
      }
      case 'siralama': {
        govde.append(soru('Hangi sıralama aralığını hedefliyorsun?'),
          secenekKartlari(SIRALAMA.map((s) => ({ id: s, ad: s })), og.siralama, (id) => { og.siralama = id; sonraki(); }, 'liste'),
          el('div', { class: 'form-dugmeler' }, gecDugme('siralama')));
        MI.Baykus.sayfa('Alanların mesleklerini bu aralığa göre gösteririz; bir kabul tahmini değildir. Emin değilsen geçebilirsin.', 'dusunuyor');
        break;
      }
      case 'hedef': hedefAdimi(govde, o, sonraki); break;
      default: tanismaAdimi(govde, o, a, sonraki);
    }
  }

  function hedefAdimi(govde, o, sonraki) {
    const ornek = 'yazılım mühendisi';
    const inp = el('input', { class: 'girdi buyuk', id: 'f-hedef', placeholder: 'Örn. ' + ornek, autocomplete: 'off', value: (o.hedef && o.hedef.metin) || '', 'aria-describedby': 'hedef-oneri' });
    const oneriler = el('div', { class: 'hedef-oneriler', id: 'hedef-oneri', 'aria-live': 'polite' });
    const sonucKutu = el('div', { class: 'hedef-sonuc' });

    const hedefSec = (m, metin) => {
      o.hedef = { metin: metin || m.ad, meslekId: m.id, ad: m.ad };
      const kat = kesifKategori(m);
      MI.temizle(sonucKutu).append(el('div', { class: 'kart bilgi-kart' },
        el('p', null, '“', metin || m.ad, '” derken ', el('strong', null, m.ad), ' mesleğini kastettiğini anladım.'),
        kat ? el('p', { class: 'ipucu' }, 'Sana bu alandaki mesleklerin günlük işlerine, öğrenme yoluna ve çalışma koşullarına dair 4 kısa senaryo soracağız.')
          : el('p', { class: 'ipucu' }, 'Bu meslek için henüz özel soru setimiz yok. 20 soruluk genel keşifle ilerleyeceksin; bu, bu mesleğe özel bir değerlendirme değildir.'),
        el('div', { class: 'form-dugmeler' },
          MI.pill('Evet, devam et', null, 'birincil', { ok: true, onclick: () => sonraki() }),
          el('button', { class: 'metin-dugme', type: 'button', onclick: () => { o.hedef = null; MI.temizle(sonucKutu); inp.focus(); } }, 'Hayır, düzenle'))));
      MI.Baykus.soyle('‘' + m.ad + '’ olarak anladım. Doğruysa ‘Evet, devam et’ düğmesine basabilirsin.', 'merak');
    };
    const genel = () => { o.hedef = { metin: inp.value.trim(), meslekId: null, ad: null, kararsiz: !inp.value.trim() }; sonraki(); };
    const liste = (baslik, elemanlar) => el('div', { class: 'kart bilgi-kart' }, el('h2', { class: 'kucuk-baslik' }, baslik),
      el('ul', { class: 'oneri-liste' }, elemanlar));
    const meslekSatiri = (m, metin, alt) => el('li', null, el('button', { type: 'button', class: 'oneri-dugme', onclick: () => hedefSec(m, metin) },
      el('strong', null, m.ad), alt ? el('span', null, alt) : m.kategori ? el('span', null, m.kategori) : null));

    function canliOneri() {
      const s = meslekAra(inp.value, 6);
      MI.temizle(oneriler);
      if (!s.length) return;
      oneriler.append(el('p', { class: 'kucuk-etiket' }, 'Aramana uyan meslekler'),
        el('ul', { class: 'oneri-liste' }, s.map(({ m }) => meslekSatiri(m, inp.value.trim()))));
    }
    inp.addEventListener('input', () => { MI.temizle(sonucKutu); canliOneri(); });

    function cozumle() {
      const metin = inp.value.trim();
      if (!metin) return genel();
      MI.temizle(oneriler);
      const parcalar = MI.normal(metin).split(/\s*(?:\bve\b|\bveya\b|\bya da\b|\bile\b)\s*/).concat(metin.split(/[,;/]+/).map(MI.normal)).filter((x) => x.length >= 3);
      const bulunan = new Map();
      const tek = meslekAra(metin, 8);
      if (tek.length && tek[0].p === 100) return hedefSec(tek[0].m, metin);
      const grup = netlestirmeGrubu(metin);
      if (grup) {
        MI.temizle(sonucKutu).append(el('div', { class: 'kart bilgi-kart' },
          el('p', { class: 'kucuk-etiket' }, 'Biraz netleştirelim'),
          el('h2', { class: 'kucuk-baslik' }, grup.soru),
          el('ul', { class: 'oneri-liste' }, grup.secenekler.map((s) => {
            const m = d().meslekById.get(s.meslekId);
            return m ? el('li', null, el('button', { type: 'button', class: 'oneri-dugme', onclick: () => hedefSec(m, metin) }, el('strong', null, s.etiket), el('span', null, s.fark))) : null;
          })),
          el('div', { class: 'form-dugmeler' },
            el('button', { class: 'metin-dugme', type: 'button', onclick: () => { MI.temizle(sonucKutu); inp.select(); } }, 'Başka bir şey düşünüyorum'),
            el('button', { class: 'metin-dugme', type: 'button', onclick: () => { o.hedef = { metin, meslekId: null, ad: null }; sonraki(); } }, 'Henüz emin değilim, genel keşfe geç'))));
        MI.Baykus.soyle('Yazdığın ifadeyi birlikte netleştirebiliriz; mesleğin adını tam bilmesen de deneyebilirsin.', 'dusunuyor');
        return;
      }
      if (parcalar.length >= 2) {
        for (const p of parcalar) { const r = meslekAra(p, 1)[0]; if (r && r.p >= 65) bulunan.set(r.m.id, r.m); }
        if (bulunan.size >= 2) {
          MI.temizle(sonucKutu).append(liste('Birden fazla hedef yazdın. Hangisiyle başlamak istersin?', [...bulunan.values()].map((m) => meslekSatiri(m, metin))),
            el('p', { class: 'ipucu' }, 'Bunlar birbirinden farklı meslekler ve farklı eğitim yollarına sahip. Birini seçip başlayabilirsin; diğerini daha sonra da keşfedebilirsin.'));
          return;
        }
      }
      if (tek.length === 1 && tek[0].p >= 65) return hedefSec(tek[0].m, metin);
      if (tek.length) {
        MI.temizle(sonucKutu).append(liste('Bunlardan birini mi kastettin?', tek.map(({ m }) => meslekSatiri(m, metin))),
          el('div', { class: 'form-dugmeler' }, el('button', { class: 'metin-dugme', type: 'button', onclick: () => { o.hedef = { metin, meslekId: null, ad: null }; sonraki(); } }, 'Henüz emin değilim, genel keşfe geç')));
        MI.Baykus.soyle('Yazdığın ifade birkaç mesleğe uyuyor. Kastettiğin mesleği seçebilirsin.', 'dusunuyor');
        return;
      }
      MI.temizle(sonucKutu).append(el('div', { class: 'kart bilgi-kart' },
        el('h2', { class: 'kucuk-baslik' }, 'Bunu bir meslek olarak anlayamadık'),
        el('p', null, '“', metin, '” yazdın. Farklı bir şekilde yazmayı deneyebilir ya da genel keşifle başlayabilirsin.'),
        el('p', { class: 'ipucu' }, 'Bu sürümde yazdığını rehber öğretmeninle de konuşabilirsin.'),
        el('div', { class: 'form-dugmeler' },
          MI.pill('Farklı yazayım', null, 'ikincil', { onclick: () => { MI.temizle(sonucKutu); inp.select(); } }),
          MI.pill('Genel keşifle devam et', null, 'birincil', { ok: true, onclick: () => { o.hedef = { metin, meslekId: null, ad: null }; sonraki(); } }))));
      MI.Baykus.soyle('Bunu bir meslek olarak tanıyamadım. ‘Farklı yazayım’ diyerek yeniden deneyebilirsin.', 'destek');
    }

    govde.append(el('form', { onsubmit: (e) => { e.preventDefault(); cozumle(); } },
      soruBaslik('Olmak istediğin bir meslek var mı?'),
      el('p', { class: 'form-aciklama' }, 'Aklında bir meslek varsa bizimle paylaş, yoksa birlikte keşfedelim!'),
      el('label', { class: 'gorunmez', for: 'f-hedef' }, 'Olmak istediğin meslek'), inp, oneriler,
      el('div', { class: 'form-dugmeler' },
        el('button', { class: 'pill pill-birincil', type: 'submit' }, 'Devam et', ikon('ok-sag', 'pill-ok')),
        el('button', { class: 'pill pill-ikincil', type: 'button', onclick: () => { inp.value = ''; genel(); } }, 'Aklımda bir meslek yok'))),
      sonucKutu);
    inp.focus();
    if (inp.value) canliOneri();
    MI.Baykus.sayfa('Aklında bir meslek varsa yaz; onunla ilgili kısa sorularla başlayalım. Karar vermediysen ilgi alanlarını birlikte keşfedebiliriz.', 'merak',
      ['Karar vermediysen ‘Aklımda bir meslek yok’ düğmesiyle ilgi keşfine geçebilirsin. Sorun değil; seni tanıyıp sana yakın meslekleri birlikte keşfedelim.']);
  }
  const soruBaslik = (t) => el('h1', { class: 'form-soru' }, t);

  function tanismaAdimi(govde, o, kid, sonraki) {
    const q = I().tanisma_sorulari.sorular.find((x) => x.id === kid);
    const metin = havuzAdi(o) === 'lise' ? q.lise : q.ortaokul;
    const sira = I().tanisma_sorulari.sorular.indexOf(q) + 1;
    const sec = (h) => { o.tanima[kid] = h; o.tanimaGecilen = (o.tanimaGecilen || []).filter((x) => x !== kid); MI.Baykus.atlamaOnayi(); setTimeout(sonraki, MI.azHareket() ? 0 : 220); };
    const secili = o.tanima[kid];
    govde.append(
      el('p', { class: 'kucuk-etiket' }, q.tema || 'Seni tanıyalım', ' · ', String(sira), ' / 10'),
      soruBaslik(metin.soru),
      el('div', { class: 'ab-izgara', role: 'group', 'aria-label': metin.soru },
        ['a', 'b'].map((h) => el('button', { type: 'button', class: 'ab-kart' + (secili === h ? ' secili' : ''), 'aria-pressed': String(secili === h), onclick: () => sec(h) },
          el('span', { class: 'ab-harf', 'aria-hidden': 'true' }, h.toLocaleUpperCase('tr')), el('span', null, metin[h])))),
      el('button', { type: 'button', class: 'ab-ikisi' + (secili === 'ab' ? ' secili' : ''), 'aria-pressed': String(secili === 'ab'), onclick: () => sec('ab') },
        el('span', { class: 'ab-ikisi-im', 'aria-hidden': 'true' }, secili === 'ab' ? '✓' : '+'), el('span', null, 'Her ikisi de')),
      el('div', { class: 'form-dugmeler' }, el('button', { class: 'metin-dugme', type: 'button', onclick: () => {
        delete o.tanima[kid];
        o.tanimaGecilen = [...new Set([...(o.tanimaGecilen || []), kid])];
        MI.Baykus.atlamaOnayi();
        sonraki();
      } }, 'Soruyu geç')));
    MI.Baykus.sayfa(sira === 1 ? 'İki seçenekten sana yakın olanı seç; ikisi de uyuyorsa “Her ikisi de”yi seç. Doğru ya da yanlış cevap yok.' : sira === 10 ? 'Son soru! Kısa sorular: içinden ilk geleni seçmen yeterli.' : null, 'merak',
      ['Kısa sorular: içinden ilk geleni seçmen yeterli.', 'Bu cevaplar sana uygun alanı değil, seni daha iyi tanımamızı sağlar.']);
    const tus = (e) => { if (!document.body.contains(govde)) return document.removeEventListener('keydown', tus); if (e.key === 'a' || e.key === 'A') sec('a'); if (e.key === 'b' || e.key === 'B') sec('b'); };
    document.addEventListener('keydown', tus);
  }

  async function formBitti(o) {
    const m = o.hedef && o.hedef.meslekId ? d().meslekById.get(o.hedef.meslekId) : null;
    const kat = kesifKategori(m);
    if (m && kat) {
      o.asama = 'kesif'; o.akisKesif = m.id; Oturum.kaydet(o);
      await MI.gecisSahnesi('Sana özel 4 soru hazırlanıyor', 'Hop! 4 soru hazır.');
      return yonlendir('#/kesif/' + encodeURIComponent(m.id) + '/1');
    }
    o.asama = 'test'; Oturum.kaydet(o);
    await MI.gecisSahnesi('Sana özel 20 soru hazırlanıyor', 'Hop! 20 soru hazır.');
    yonlendir('#/test/1');
  }

  /* ======================= Genel keşif (20 soru) ======================= */
  function toplamSoru(o) { const h = I()[havuzAdi(o)]; return h.olcek_sorulari.length + 5; }
  function ilkCevapsiz(o) {
    const h = I()[havuzAdi(o)];
    for (let i = 0; i < h.olcek_sorulari.length; i++) if (cevapAl(o.cevaplar, h.olcek_sorulari[i].id) === undefined) return i + 1;
    const coz = P().genelCozum(o.id, o.cevaplar, P().HAVUZ[havuzAdi(o)]);
    const L = h.olcek_sorulari.length;
    for (let k = 0; k < 5; k++) { const q = coz.sorular[L + k]; const c = q && cevapAl(o.cevaplar, q.id); if (!q || c === undefined || (c !== UNDECIDED && !q.options.some((x) => x.id === c))) return L + k + 1; }
    return toplamSoru(o);
  }

  function test(kok, nStr) {
    MI.sayfaBasligi('Genel keşif');
    const o = Oturum.aktif();
    if (!o || !Oturum.kullanici()) return yonlendir('#/ogrenci/giris');
    if (o.asama === 'form') return yonlendir('#/basla');
    const toplam = toplamSoru(o);
    let n = parseInt(nStr, 10) || 1;
    const sinir = o.tamamlandi ? toplam : ilkCevapsiz(o);
    if (n > sinir) return hashDegistir('#/test/' + sinir);
    if (n < 1) n = 1;
    if (o.asama !== 'test') { o.asama = 'test'; Oturum.kaydet(o); }
    const hAdi = havuzAdi(o);
    const h = I()[hAdi];
    const L = h.olcek_sorulari.length;
    const kalan = toplam - n + 1;
    const ilerlemeMetni = n === toplam ? 'Soru ' + n + ' / ' + toplam + ' · son soru' : 'Soru ' + n + ' / ' + toplam;   // 15 Aralık 2026: süre tahmini kaldırıldı
    const bar = el('div', { class: 'ilerleme', role: 'progressbar', 'aria-label': 'Test ilerlemesi', 'aria-valuemin': '0', 'aria-valuemax': String(toplam), 'aria-valuenow': String(n - 1) },
      el('span', { style: { width: Math.round(((n - 1) / toplam) * 100) + '%' } }));
    const ust = el('div', { class: 'test-ust' }, el('p', { class: 'test-sayac' }, ilerlemeMetni), bar);
    const kart = el('div', { class: 'soru-kart' });
    const alt = el('div', { class: 'test-alt' },
      n > 1 ? el('button', { class: 'metin-dugme', type: 'button', onclick: () => history.back() }, ikon('ok-sol'), 'Önceki soru') : el('a', { class: 'metin-dugme', href: '#/basla/' + formAdimlari(o).slice(-1)[0] }, ikon('ok-sol'), 'Önceki soru'));
    MI.temizle(kok).append(el('div', { class: 'sayfa test-sayfa' }, ust, kart, alt));

    const cevapla = (qid, oid) => {
      cevapYaz(o.cevaplar, qid, oid);
      Oturum.kaydet(o);
      if (oid === UNDECIDED) MI.Baykus.atlamaOnayi();
      setTimeout(() => {
        if (n < toplam) yonlendir('#/test/' + (n + 1));
        else testBitti(o);
      }, MI.azHareket() ? 60 : 320);
    };

    if (n === Math.floor(toplam / 2) + 1 && !o.yariBildirildi) {
      o.yariBildirildi = true; Oturum.kaydet(o);
      MI.bildirim('Yarıladın, devam et🎉');
    }

    if (n <= L) {
      const raw = h.olcek_sorulari[n - 1];
      const alan = d().alanById.get(raw.alan);
      const secili = cevapAl(o.cevaplar, raw.id);
      kart.setAttribute('style', '');
      for (const [k, v] of Object.entries(MI.renkCss(alan ? alan.renk : 'teal'))) kart.style.setProperty(k, v);
      kart.append(
        el('div', { class: 'soru-foto' }, MI.resim(MI.gorsel(raw.gorsel), '', 'kapla', MI.alanFoto(alan)), el('span', { class: 'soru-foto-ikon' }, ikon(alan ? alan.ikon : 'sparkles'))),
        el('h1', { class: 'soru-metin' }, raw.metin),
        el('div', { class: 'olcek', role: 'group', 'aria-label': raw.metin },
          I().olcek_cevaplari.map((c) => {
            const id = raw.id + c.harf;
            return el('button', { type: 'button', class: 'olcek-dugme' + (secili === id ? ' secili' : ''), 'aria-pressed': String(secili === id), onclick: () => cevapla(raw.id, id) },
              el('span', { class: 'olcek-emoji', 'aria-hidden': 'true' }, c.emoji), el('span', { class: 'olcek-metin' }, c.metin));
          })),
        el('button', { class: 'metin-dugme gec' + (secili === UNDECIDED ? ' secili' : ''), type: 'button', onclick: () => cevapla(raw.id, UNDECIDED) }, 'Bu soruda seçim yapamıyorum'));
    } else {
      const coz = P().genelCozum(o.id, o.cevaplar, P().HAVUZ[hAdi]);
      const q = coz.sorular[n - 1];
      if (!q) return hashDegistir('#/test/' + ilkCevapsiz(o));
      const k = n - L - 1;
      const secili = cevapAl(o.cevaplar, q.id);
      const secenekler = P().karistir(q.options, o.id + ':' + q.id);
      kart.classList.add('gorev-kart');
      kart.append(
        el('p', { class: 'kucuk-etiket' }, 'Görev ', String(k + 1), ' / 5'),
        el('h1', { class: 'soru-metin' }, q.prompt),
        el('div', { class: 'gorev-izgara', role: 'group', 'aria-label': q.prompt },
          secenekler.map((s) => {
            const alanId = s.id.slice(s.id.indexOf('-') + 1);
            const alan = d().alanById.get(alanId);
            const g = h.alan_gorevleri[alanId] && h.alan_gorevleri[alanId][k];
            return el('button', { type: 'button', class: 'gorev-secenek' + (secili === s.id ? ' secili' : ''), 'aria-pressed': String(secili === s.id), css: MI.renkCss(alan ? alan.renk : 'teal'), onclick: () => cevapla(q.id, s.id) },
              el('span', { class: 'gorev-foto' }, MI.resim(g ? MI.gorsel(g.gorsel) : null, '', 'kapla', MI.alanFoto(alan, k))),
              el('span', { class: 'gorev-ikon' }, ikon(alan ? alan.ikon : 'sparkles')),
              el('span', { class: 'gorev-metin' }, s.text));
          })),
        el('button', { class: 'metin-dugme gec' + (secili === UNDECIDED ? ' secili' : ''), type: 'button', onclick: () => cevapla(q.id, UNDECIDED) }, 'Henüz karar veremedim'));
    }
    const mesaj = n === 1 ? 'Doğru ya da yanlış cevap yok. Seçenekleri okuyup sana en yakın olanı seçebilirsin.'
      : n === toplam ? 'Son soru! Ardından ilgi alanlarının özetini görebilirsin.'
        : n === Math.floor(toplam / 2) + 1 ? 'Yolun yarısına geldin. Böyle devam edebilirsin.'
          : n === L + 1 ? 'Sana en yakın seçeneği seçebilirsin. Hiçbir seçenek uymuyorsa ‘Henüz karar veremedim’ diyerek soruyu geçebilirsin.' : null;
    MI.Baykus.sayfa(mesaj, n === toplam ? 'kutlama' : 'merak', [
      'Bir işi tanımıyorsan ya da kararsızsan ‘Emin değilim’ seçeneğini işaretleyebilirsin.',
      'Takıldıysan ‘Bu soruda seçim yapamıyorum’ diyerek soruyu geçebilirsin.',
      'Önceki soruya dönmek istersen tarayıcının geri tuşunu kullanabilirsin.']);
  }

  async function testBitti(o) {
    o.tamamlandi = true; o.asama = 'sonuc'; o.bitis = Date.now();
    Oturum.kaydet(o);
    sonucKaydet(o);
    await MI.gecisSahnesi('Cevaplarından neler keşfettik?', 'Keşfinin özeti burada!');
    yonlendir('#/sonuc');
  }

  /* ======================= Sonuç kaydı (rehber paneli ve dosya) ======================= */
  function hesapla(o) {
    const hAdi = havuzAdi(o);
    const g = P().genelSonuc(o.id, o.cevaplar, hAdi);
    const ilgi = P().ilgiYonleriOzeti(g.cozum.sorular, g.cozum.cevaplar, g, o.tanima);
    const profil = P().tamProfil(g.cozum, o.tanima) || P().tanimaProfili(o.tanima);
    return { g, ilgi, profil };
  }
  MI.sonucHesapla = hesapla;

  function hedefKesfi(o, meslekId) {
    const m = d().meslekById.get(meslekId);
    const kat = kesifKategori(m);
    const ks = o.kesifler && o.kesifler[meslekId];
    if (!m || !kat || !ks) return null;
    return P().meslekKesfiSonucu(kat.soruKategoriId, meslekId, ks.cevaplar, o.tanima, ks.cubuklar && Object.keys(ks.cubuklar).length ? ks.cubuklar : null);
  }

  function sonucKaydet(o) {
    let ozet = null;
    try {
      if (o.cevaplar.length) {
        const { g, ilgi, profil } = hesapla(o);
        const alanlar = g.hasInsufficientSignal ? [] : g.topCategoryIds.map((id) => {
          const s = g.scores.find((x) => x.categoryId === id);
          const a = d().alanById.get(id);
          return { id, ad: a ? a.ad : id, puan: Math.round((s ? s.normalizedScore : 0) * 100) };
        });
        const yonler = ilgi.boyutlar.filter((b) => b.oran > 0).sort((a, b) => b.oran - a.oran).slice(0, 2).map((b) => b.boyut.ad);
        ozet = { alanlar, ilgiYonleri: yonler, ilgiBaslik: ilgi.baslik, tipAdi: profil ? profil.tipAdi : '', kod: profil ? profil.kod.join('') : '', yetersiz: g.hasInsufficientSignal, yanit: g.answeredCount };
      }
    } catch (e) { console.warn('Özet hesaplanamadı', e); }
    let hedefYuzde = null;
    if (o.hedef && o.hedef.meslekId) { const s = hedefKesfi(o, o.hedef.meslekId); hedefYuzde = s && s.hedef ? s.hedef.yuzde : null; }
    const kayit = {
      tur: 'atayurt-meslekizi-sonuc', surum: 1, oturumId: o.id,
      tarih: o.bitis || o.guncelleme || Date.now(),
      ogrenci: { no: o.ogrenci.no, ad: o.ogrenci.ad, sinif: o.ogrenci.sinif, sube: o.ogrenci.sube, kademe: o.ogrenci.kademe || 'ortaokul', sehir: o.ogrenci.sehir, misafir: !!o.ogrenci.misafir },
      tamamlandi: !!o.tamamlandi,
      hedef: o.hedef && o.hedef.meslekId ? { meslekId: o.hedef.meslekId, ad: o.hedef.ad, yuzde: hedefYuzde } : o.hedef && o.hedef.metin ? { metin: o.hedef.metin } : null,
      ozet, tanima: o.tanima, cevaplar: o.cevaplar, kesifler: o.kesifler,
    };
    const liste = Depo.al('sonuclar', []);
    const i = liste.findIndex((x) => x.oturumId === o.id);
    if (i >= 0) liste[i] = kayit; else liste.push(kayit);
    Depo.yaz('sonuclar', liste);
    return kayit;
  }
  MI.sonucKaydet = sonucKaydet;

  /* ======================= Sonuç ekranı ======================= */
  const svgNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, ...c) { const n = document.createElementNS(svgNS, tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v); c.forEach((x) => x != null && n.appendChild(typeof x === 'string' ? document.createTextNode(x) : x)); return n; }

  function radar(yetkinlikler) {
    const N = yetkinlikler.length, cx = 200, cy = 165, R = 108;
    const nokta = (i, r) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / N; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const s = svg('svg', { viewBox: '0 0 400 330', class: 'radar', role: 'img', 'aria-label': 'Yetkinlik grafiği: ' + yetkinlikler.map((y) => y.kisa + ' ' + y.deger).join(', ') },
      svg('defs', null,
        svg('radialGradient', { id: 'yk-zemin', cx: '50%', cy: '50%', r: '60%' }, svg('stop', { offset: '0', 'stop-color': '#0f5f60' }), svg('stop', { offset: '1', 'stop-color': '#062a2c' })),
        svg('filter', { id: 'yk-isima' }, svg('feGaussianBlur', { stdDeviation: '4' }))),
      svg('rect', { x: 0, y: 0, width: 400, height: 330, rx: 24, fill: 'url(#yk-zemin)' }));
    for (const k of [0.25, 0.5, 0.75, 1]) {
      s.appendChild(svg('polygon', { points: yetkinlikler.map((_, i) => nokta(i, R * k).join(',')).join(' '), fill: 'none', stroke: 'rgb(204 251 241 / 0.16)' }));
    }
    yetkinlikler.forEach((_, i) => { const [x, y] = nokta(i, R); s.appendChild(svg('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: 'rgb(204 251 241 / 0.12)' })); });
    const pts = yetkinlikler.map((y, i) => nokta(i, (R * y.deger) / 100).join(',')).join(' ');
    s.appendChild(svg('polygon', { points: pts, fill: 'rgb(245 184 46 / 0.45)', stroke: 'rgb(94 234 212 / 0.6)', filter: 'url(#yk-isima)', opacity: '0.6' }));
    s.appendChild(svg('polygon', { points: pts, fill: 'rgb(245 184 46 / 0.45)', stroke: '#5eead4', 'stroke-width': '2' }));
    yetkinlikler.forEach((y, i) => {
      const [x, yy] = nokta(i, (R * y.deger) / 100);
      s.appendChild(svg('circle', { cx: x, cy: yy, r: 3.5, fill: '#f5b82e' }));
      const [lx, ly] = nokta(i, R + 26);
      s.appendChild(svg('text', { x: lx, y: ly, 'text-anchor': Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end', 'dominant-baseline': 'middle', fill: 'rgb(204 251 241 / 0.9)', 'font-size': '11', 'font-weight': '600' }, y.kisa));
    });
    return s;
  }

  function yetkinlikDuzey(v) { return v >= 70 ? 'Güçlü' : v >= 50 ? 'Orta' : 'Gelişime açık'; }

  function profilBolumu(ilgi, profil) {
    const et = I().ilgi_yonu_durum_etiketleri;
    const yonler = el('div', { class: 'ilgi-yonleri' }, ilgi.boyutlar.map((b) => el('div', { class: 'yon-satir durum-' + b.durum },
      el('div', { class: 'yon-ust' }, el('span', { class: 'yon-ad' }, ikon(b.boyut.ikon), b.boyut.ad), el('span', { class: 'yon-durum' }, et[b.durum] || '')),
      el('div', { class: 'yon-bar' }, el('span', { style: { width: (b.oran == null ? 0 : Math.round(b.oran * 100)) + '%' } })),
      el('p', { class: 'yon-aciklama' }, b.boyut.aciklama))));
    const kanit = ilgi.kanitlar.length ? el('ul', { class: 'kanitlar' }, ilgi.kanitlar.map((k) => el('li', null, k.cumle))) : null;
    const ilgiKart = el('div', { class: 'kart profil-kart' },
      MI.ustEtiket('İlgi yönlerin'),
      el('h3', { class: 'profil-baslik' }, ilgi.baslik),
      el('p', { class: 'profil-aciklama' }, ilgi.aciklama), yonler, kanit);
    let yetKart = null, eksenKart = null;
    if (profil) {
      const one = [...profil.yetkinlikler].sort((a, b) => b.deger - a.deger).slice(0, 3);
      yetKart = el('div', { class: 'kart profil-kart koyu' },
        MI.ustEtiket('Yetkinlik öz-değerlendirmesi'),
        el('h3', { class: 'profil-baslik' }, 'Öne çıkan becerilerin'),
        el('div', { class: 'radar-kap' }, radar(profil.yetkinlikler)),
        el('ul', { class: 'yetkinlik-liste' }, profil.yetkinlikler.map((y) => el('li', { class: one.includes(y) ? 'one' : '' },
          el('span', { class: 'yk-ad' }, y.ad), el('span', { class: 'yk-durum' }, yetkinlikDuzey(y.deger)), el('span', { class: 'yk-deger' }, String(y.deger))))),
        one.length ? el('p', { class: 'profil-aciklama' }, one[0].detay) : null);
      eksenKart = el('div', { class: 'kart profil-kart' },
        MI.ustEtiket('Karakter eksenleri'),
        el('h3', { class: 'profil-baslik' }, profil.tipAdi),
        el('p', { class: 'ipucu' }, 'Keşif kodun: ', profil.kod.join(', ')),
        profil.eksenler.map((e) => {
          const solBaskin = e.sol.yuzde >= e.sag.yuzde;
          const dengeli = Math.abs(e.sol.yuzde - e.sag.yuzde) <= 16;
          return el('div', { class: 'eksen' },
            el('p', { class: 'eksen-tema' }, e.tema),
            el('div', { class: 'eksen-ust' }, el('span', { class: solBaskin ? 'baskin' : '' }, e.sol.ad, ' %', String(e.sol.yuzde)), el('span', { class: !solBaskin ? 'baskin' : '' }, '%', String(e.sag.yuzde), ' ', e.sag.ad)),
            el('div', { class: 'eksen-bar' }, el('span', { class: 'sol', style: { width: e.sol.yuzde + '%' } }), el('span', { class: 'sag', style: { width: e.sag.yuzde + '%' } })),
            el('p', { class: 'eksen-aciklama' }, dengeli ? 'İki yöne de benzer ölçüde yakınsın.' : (solBaskin ? e.sol.aciklama : e.sag.aciklama)));
        }));
    }
    return el('section', { class: 'bolum', id: 'profil-ayrinti' },
      el('h2', { class: 'bolum-baslik' }, 'İlgi profilimin ayrıntıları'),
      el('p', { class: 'bolum-aciklama' }, 'Cevaplarından çıkan ilgi yönlerin, becerilerin ve karakter eksenlerin'),
      el('div', { class: 'profil-izgara' }, ilgiKart, yetKart, eksenKart));
  }

  function alanKarti(a, puan, sec, secili) {
    return el('article', { class: 'alan-kart' + (secili ? ' secili' : ''), css: MI.renkCss(a.renk) },
      el('div', { class: 'alan-kart-foto' }, MI.resim(MI.alanFoto(a), '', 'kapla'), el('span', { class: 'alan-eylem' }, a.eylem_etiketi)),
      el('div', { class: 'alan-kart-govde' },
        el('div', { class: 'alan-kart-ust' }, el('span', { class: 'alan-ikon' }, ikon(a.ikon)), el('h3', null, a.ad)),
        el('p', null, a.aciklama),
        puan != null ? el('div', { class: 'ilgi-puan' }, el('span', { class: 'kucuk-etiket' }, 'İlgi puanı'), el('div', { class: 'yon-bar' }, el('span', { style: { width: puan + '%' } })), el('strong', null, '%' + puan)) : null,
        el('button', { type: 'button', class: 'pill pill-ikincil kucuk', 'aria-expanded': String(!!secili), onclick: () => sec(a.id) }, secili ? 'Alanı kapat' : 'Alanı incele')));
  }

  function sonuc(kok) {
    MI.sayfaBasligi('Sonucum');
    const o = Oturum.aktif();
    if (!o || !o.cevaplar.length) {
      MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, el('div', { class: 'kart orta' },
        el('h1', { class: 'sayfa-baslik' }, 'İlgi Keşfini henüz tamamlamadın'),
        el('p', null, '20 soruluk kısa testi tamamlayınca sonuçların burada görünecek.'),
        MI.pill('İlgi Keşfini yap →', o ? devamYolu(o) : '#/basla', 'birincil'))));
      MI.Baykus.sayfa('İlgi Keşfini henüz tamamlamadın. Hazır olduğunda ‘Keşfe başla’ düğmesine basabilirsin.', 'destek');
      return;
    }
    const { g, ilgi, profil } = hesapla(o);
    const ad = ad1(o);
    const sayfa = el('div', { class: 'sayfa sonuc-sayfa' });
    MI.temizle(kok).append(sayfa);

    // yazdırma başlığı
    sayfa.append(el('div', { class: 'yazdir-ust' },
      el('img', { class: 'yazdir-logo', src: 'assets/okul-logo.png', alt: '' }),
      el('strong', null, MI.AD + ' · ' + MI.OKUL + ' — Keşif özeti'),
      el('span', null, [o.ogrenci.ad, o.ogrenci.sinif ? o.ogrenci.sinif + '. sınıf' : '', o.ogrenci.sube, MI.tarihTr(o.bitis || Date.now())].filter(Boolean).join(' · '))));

    if (g.hasInsufficientSignal) {
      sayfa.append(el('div', { class: 'kart orta' },
        el('h1', { class: 'sayfa-baslik' }, 'Özetini çıkarmak için birkaç cevap daha gerekiyor'),
        el('p', null, 'Bazı soruları geçtin. Birkaçını cevaplarsan ilgi alanlarını gösterebiliriz.'),
        el('p', { class: 'ipucu' }, ilgi.aciklama),
        el('div', { class: 'form-dugmeler orta' }, MI.pill('Sorulara dön', '#/test/1', 'birincil', { ok: true }), MI.pill('Tüm alanları incele', '#/alanlar', 'ikincil'))));
      MI.Baykus.sayfa('İlgilerini gösteren bir özet oluşturmak için birkaç soruyu yanıtlaman gerekiyor. İstersen alanları doğrudan da inceleyebilirsin.', 'destek');
      return;
    }

    const skor = new Map(g.scores.map((s) => [s.categoryId, Math.round(s.normalizedScore * 100)]));
    const ust3 = g.topCategoryIds.map((id) => d().alanById.get(id)).filter(Boolean);
    const digerleri = [...g.scores].filter((s) => !g.topCategoryIds.includes(s.categoryId)).sort((a, b) => b.normalizedScore - a.normalizedScore).map((s) => d().alanById.get(s.categoryId)).filter(Boolean);
    let seciliAlan = null;
    const alanAyrinti = el('div', { class: 'alan-ayrinti', id: 'alan-ayrinti' });
    const ustIzgara = el('div', { class: 'alan-izgara' });
    const digerListe = el('div', { class: 'alan-izgara kucuk' });

    const ciz = () => {
      MI.temizle(ustIzgara).append(...ust3.map((a) => alanKarti(a, skor.get(a.id), sec, seciliAlan === a.id)));
      MI.temizle(digerListe).append(...digerleri.map((a) => alanKarti(a, skor.get(a.id), sec, seciliAlan === a.id)));
      MI.temizle(alanAyrinti);
      if (seciliAlan) {
        const a = d().alanById.get(seciliAlan);
        const meslekler = P().alanMeslekleri(seciliAlan);
        alanAyrinti.append(el('div', { class: 'kart alan-meslekleri', css: MI.renkCss(a.renk) },
          el('div', { class: 'alan-meslekleri-ust' }, el('span', { class: 'alan-ikon' }, ikon(a.ikon)),
            el('div', null, MI.ustEtiket(a.eylem_etiketi), el('h3', { class: 'profil-baslik' }, a.ad, ' alanındaki meslekler'), el('p', { class: 'ipucu' }, String(meslekler.length), ' meslek · alfabetik sıra · Bir meslek seçmen gerekmiyor.'))),
          el('div', { class: 'meslek-izgara sik' }, meslekler.map((m) => MI.meslekKarti(m))),
          el('div', { class: 'form-dugmeler' }, MI.pill('Eğitim yollarını gör', '#/alan/' + a.id, 'birincil', { ok: true }))));
        MI.Baykus.soyle('Bu alandaki meslekleri ve eğitim seçeneklerini inceleyebilirsin. Şimdi bir meslek seçmen gerekmiyor.', 'sunum');
      }
    };
    const sec = (id) => { seciliAlan = seciliAlan === id ? null : id; ciz(); if (seciliAlan) setTimeout(() => alanAyrinti.scrollIntoView({ behavior: MI.azHareket() ? 'auto' : 'smooth', block: 'start' }), 30); };

    const ozet = P().ucretsizOzet(g, o.hedef && o.hedef.meslekId ? [{ id: o.hedef.meslekId, ad: o.hedef.ad }] : []);
    const ornekler = ozet.meslekler.map((x) => d().meslekById.get(x.id)).filter(Boolean);

    let hedefKart = null;
    if (o.hedef && o.hedef.meslekId) {
      const s = hedefKesfi(o, o.hedef.meslekId);
      const m = d().meslekById.get(o.hedef.meslekId);
      hedefKart = el('div', { class: 'kart hedef-kart' },
        MI.ustEtiket('Hayalindeki meslek'),
        el('h3', { class: 'profil-baslik' }, o.hedef.ad),
        s && s.hedef && s.hedef.yuzde != null ? el('p', null, o.hedef.ad, ': yüzde ', String(s.hedef.yuzde), ' keşif puanı') : kesifKategori(m) ? el('p', { class: 'ipucu' }, o.hedef.ad, ' için 4 soruluk testi çözmedin. Çöz, cevaplarına göre bu mesleğin keşif puanını gör.') : el('p', { class: 'ipucu' }, 'Bu meslek için henüz özel soru setimiz yok.'),
        el('div', { class: 'form-dugmeler' },
          s && s.hedef && s.hedef.yuzde != null ? MI.pill('Meslek sonucuma dön', '#/kesif/' + o.hedef.meslekId + '/sonuc', 'ikincil') : kesifKategori(m) ? MI.pill('4 soruluk testi çöz', '#/kesif/' + o.hedef.meslekId, 'ikincil') : null,
          MI.pill('Mesleği incele', '#/meslekler/' + o.hedef.meslekId, 'ikincil')));
    }

    // Neden bu alanlar? — yalnız öğrencinin kendi cevaplarından derlenir (puanlama değişmez)
    const nedenBolumu = (() => {
      const hv = I()[havuzAdi(o)];
      const L = hv.olcek_sorulari.length;
      const olcekId = new Set(hv.olcek_sorulari.map((q) => q.id));
      const satirlar = ust3.map((a) => {
        const q = hv.olcek_sorulari.find((x) => x.alan === a.id);
        const c = q ? cevapAl(o.cevaplar, q.id) : undefined;
        const harf = c && c !== UNDECIDED ? c.slice(q.id.length) : null;
        const olcekC = harf ? I().olcek_cevaplari.find((x) => x.harf === harf) : null;
        const gorevler = o.cevaplar.filter((x) => !olcekId.has(x.questionId) && x.optionId !== UNDECIDED && x.optionId.slice(x.optionId.indexOf('-') + 1) === a.id)
          .map((x) => { const k = parseInt(String(x.questionId).replace(/\D/g, ''), 10) - L - 1; const g = hv.alan_gorevleri[a.id] && hv.alan_gorevleri[a.id][k]; return g ? g.metin : null; }).filter(Boolean);
        const maddeler = [];
        if (q && olcekC) maddeler.push(el('li', null, '“', q.metin.replace(/[.!?]+$/, ''), '” için “', olcekC.metin, '” dedin.'));
        else if (q) maddeler.push(el('li', null, '“', q.metin.replace(/[.!?]+$/, ''), '” sorusunda seçim yapmadın.'));
        if (gorevler.length) maddeler.push(el('li', null, '“Birini seç” görevlerinde bu alandan ', String(gorevler.length), ' etkinlik seçtin: ', gorevler.map((g) => '“' + g.replace(/[.!?]+$/, '') + '”').join(', '), '.'));
        if (!gorevler.length && (!olcekC || olcekC.puan < 5)) maddeler.push(el('li', null, 'Bu alana yakın alanlara verdiğin cevaplar da puanı destekledi.'));
        return el('div', { class: 'neden-satir', css: MI.renkCss(a.renk) }, el('h3', { class: 'kucuk-baslik' }, ikon(a.ikon), ' ', a.ad), el('ul', { class: 'neden-liste' }, maddeler));
      });
      return MI.bolum('Bu alanlar neden öne çıktı?', el('div', { class: 'kart neden-kart' },
        el('p', { class: 'ipucu' }, 'Aşağıdakiler senin cevaplarından. İlgi puanı; fotoğraflı sorulara verdiğin cevaplardan, “Birini seç” görevlerindeki seçimlerinden ve birbirine yakın alanlara verdiğin cevaplardan hesaplanır.'),
        satirlar));
    })();

    // Ailenle ve rehber öğretmeninle konuşma soruları
    const konusmaBolumu = (() => {
      const a1 = ust3[0] ? ust3[0].ad : 'öne çıkan alanın', a2 = ust3[1] ? ust3[1].ad : null;
      const m1 = ornekler[0] ? ornekler[0].ad : null;
      const sorular = [
        a1 + ' alanında beni en çok ne meraklandırıyor? Okulda ya da okul dışında bunu nerede deneyebilirim?',
        m1 ? 'Tanıdıklarımız arasında ' + m1.toLocaleLowerCase('tr') + ' ya da bu alanda çalışan biri var mı? Onunla kısa bir sohbet yapabilir miyiz?' : 'Tanıdıklarımız arasında bu alanlarda çalışan biri var mı? Onunla kısa bir sohbet yapabilir miyiz?',
        a2 ? a2 + ' ile ilgili hangi kulüp, kurs, kitap ya da etkinlik bana iyi gelebilir?' : 'Hangi kulüp, kurs, kitap ya da etkinlik ilgilerimi denememe yardım eder?',
        'Hangi derslerde ya da etkinliklerde zamanın nasıl geçtiğini anlamıyorum? Bu, ilgilerim hakkında ne söylüyor?',
        'Bu alanlara giden lise türlerinden hangilerini birlikte inceleyelim?',
        'Sonucumda beni şaşırtan ya da hiç beklemediğim bir şey var mı? Neden?'];
      return MI.bolum('Ailenle ve rehber öğretmeninle konuşabileceğin sorular', el('div', { class: 'kart konusma-kart' },
        el('ol', { class: 'konusma-liste' }, sorular.map((x) => el('li', null, x))),
        el('p', null, 'Sonucun seni şaşırttıysa ya da hoşuna gitmediyse bu çok normal: bu özet senin hepsini anlatmaz. İstersen ailene ya da rehber öğretmenine danış.'),
        el('p', null, 'İlgiler zamanla değişir. 6–12 ay sonra testi yeniden çözüp iki sonucu karşılaştırabilirsin; farklı çıkması da normaldir.'),
        el('p', { class: 'ipucu' }, 'Veliler için not: Bu özet bir yetenek ya da başarı ölçümü değildir; çocuğunuzun şu anki ilgilerini gösterir. Sonuçları yargılamadan, merakla konuşmanız en faydalısıdır. Lise türlerini ', el('a', { href: '#/lise-turleri' }, 'Lise türleri'), ' sayfasında birlikte inceleyebilirsiniz.')));
    })();

    const kaydetJson = () => {
      const k = sonucKaydet(o);
      const adi = 'ata-izi-sonuc-' + MI.normal(o.ogrenci.ad || 'ogrenci').replace(/ /g, '-') + '-' + (o.ogrenci.no || 'misafir') + '-' + new Date().toISOString().slice(0, 10) + '.json';
      MI.indir(adi, JSON.stringify(k, null, 2));
      MI.bildirim('Sonucun dosyaya kaydedildi.');
    };

    sayfa.append(
      el('header', { class: 'sonuc-ust' },
        MI.ustEtiket('Adım 04 · Sonuç'),
        el('h1', { class: 'sayfa-baslik' }, ad ? ad + ', ilgi profilin hazır!' : 'İlgi profilin hazır!'),
        el('p', { class: 'aciklama' }, 'Cevaplarına göre en çok öne çıkan ilgi alanların:')),
      MI.bolum('İlgi alanların', ustIzgara, alanAyrinti,
        el('details', { class: 'acilir' }, el('summary', null, 'Diğer alanları incele'),
          el('p', { class: 'ipucu' }, String(digerleri.length), ' alan daha: hepsi aynı şekilde incelenebilir. Bir alanın burada olması ona uzak olduğun anlamına gelmez.'), digerListe),
        el('p', { class: 'ipucu' }, 'Bir meslek seçmen gerekmiyor. İlgilerin zamanla değişebilir; keşfetmeye devam et.'),
        el('div', { class: 'form-dugmeler' }, MI.pill('Tüm alanları incele', '#/alanlar', 'ikincil'))),
      nedenBolumu,
      hedefKart,
      ornekler.length ? MI.bolum('İlgi alanlarına uygun örnek meslekler', el('div', { class: 'meslek-izgara' }, ornekler.map((m) => MI.meslekKarti(m)))) : null,
      profilBolumu(ilgi, profil),
      konusmaBolumu,
      el('section', { class: 'bolum sonuc-aksiyon' },
        el('div', { class: 'kart' },
          el('h2', { class: 'bolum-baslik' }, 'Sonuçlarını paylaş'),
          el('p', null, 'Özetini görüntüle, rehber öğretmeninle birlikte değerlendir.'),
          el('div', { class: 'form-dugmeler' },
            MI.pill('Yazdır / PDF', null, 'birincil', { onclick: () => window.print() }),
            MI.pill('Sonucumu dosyaya kaydet', null, 'ikincil', { onclick: kaydetJson }),
            MI.pill('Cevaplarımı gözden geçir', '#/test/1', 'ikincil')),
          el('p', { class: 'ipucu' }, Depo.kalici() ? '💾 Sonucun bu cihazda kaydedildi; rehber öğretmenin bu cihazdaki rehber panelinden görebilir.' : '⚠️ Bu tarayıcıda kalıcı kayıt yok. Sonucunu kaybetmemek için “Sonucumu dosyaya kaydet” düğmesini kullan.'))),
      MI.uyariNotu('Burası bir keşif yolculuğu; kesin bir meslek kararı vermen gerekmiyor. İlgi keşfi bir yetenek ölçümü değil; nelerden hoşlandığını görmene yardımcı olur.'),
      el('div', { class: 'yazdir-alt' }, 'Keşif başlangıcıdır, kesin karar değildir.'));
    ciz();
    MI.Baykus.sayfa('Cevaplarında öne çıkan ilgi alanlarını burada görebilirsin. Merak ettiğin bir alanı açıp inceleyebilirsin.', 'kutlama', [
      '‘İlgi profilimin ayrıntıları’ bölümünde cevaplarında öne çıkan yönleri, becerilerini ve karakter eksenlerini görebilirsin.',
      'Merak ettiğin alan öndekilerde yoksa ‘Diğer alanları incele’ bölümüne bakabilirsin.',
      'İstersen özetini PDF olarak kaydedip rehber öğretmeninle birlikte değerlendirebilirsin.']);
  }

  /* ======================= Meslek keşfi (4 soru) ======================= */
  function kesif(kok, meslekId, adim) {
    const m = d().meslekById.get(meslekId);
    if (!m) return MI.uygulama.bulunamadi(kok);
    MI.sayfaBasligi(m.ad + ' · 4 soruyla keşfet');
    const kat = kesifKategori(m);
    const metin = I().meslek_kesfi.metinler;
    if (!kat || !m.boyutProfili) {
      MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, el('div', { class: 'kart orta' },
        el('h1', { class: 'sayfa-baslik' }, m.ad),
        el('p', null, 'Bu meslek için henüz özel soru setimiz yok. 20 soruluk genel keşifle ilgi alanlarını keşfedebilirsin.'),
        el('div', { class: 'form-dugmeler orta' }, MI.pill('Mesleğe dön', '#/meslekler/' + m.id, 'ikincil'), MI.pill('Teste başla', '#/basla', 'birincil', { ok: true })))));
      return;
    }
    const o = Oturum.aktifVeyaYeni();
    o.kesifler = o.kesifler || {};
    const ks = (o.kesifler[meslekId] = o.kesifler[meslekId] || { cevaplar: [], cubuklar: {}, baslangic: Date.now() });

    if (!adim) {
      MI.temizle(kok).append(el('div', { class: 'sayfa dar' }, el('div', { class: 'kart kesif-giris' },
        el('div', { class: 'kesif-giris-foto' }, MI.resim(MI.meslekFoto(m), '', 'kapla')),
        MI.ustEtiket('Meslek keşfi · 4 soru'),
        el('h1', { class: 'sayfa-baslik' }, m.ad, ': bu mesleği 4 soruyla keşfet'),
        el('p', null, 'Günlük görevleriyle ilgili tercihlerini fark et, eğitim seçeneklerini incele.'),
        el('p', { class: 'bilgi-notu' }, metin.yonerge),
        el('div', { class: 'form-dugmeler' },
          MI.pill('Bu mesleği 4 soruyla keşfet', null, 'birincil', { ok: true, onclick: async () => { Oturum.kaydet(o); await MI.gecisSahnesi('Sana özel 4 soru hazırlanıyor', 'Hop! 4 soru hazır.', { sure: 1200 }); yonlendir('#/kesif/' + m.id + '/1'); } }),
          MI.pill('Mesleğe dön', '#/meslekler/' + m.id, 'ikincil')))));
      MI.Baykus.sayfa('Bu meslekle ilgili kısa sorular geliyor. Doğru ya da yanlış cevap yok; sana en yakın seçeneği seçebilirsin.', 'sunum');
      return;
    }
    if (adim === 'sonuc') return kesifSonuc(kok, o, m, kat, ks);
    const n = Math.min(4, Math.max(1, parseInt(adim, 10) || 1));
    const q = kat.sorular[n - 1];
    const secili = cevapAl(ks.cevaplar, q.id);
    const secenekler = I().meslek_kesfi.secenekleri_karistir ? P().karistir(q.secenekler, o.id + ':' + q.id) : q.secenekler;
    const cevapla = (oid) => {
      cevapYaz(ks.cevaplar, q.id, oid);
      Oturum.kaydet(o);
      if (oid === UNDECIDED) MI.Baykus.atlamaOnayi();
      setTimeout(async () => {
        if (n < 4) yonlendir('#/kesif/' + m.id + '/' + (n + 1));
        else {
          ks.bitis = Date.now(); Oturum.kaydet(o); sonucKaydet(o);
          await MI.gecisSahnesi('Bu meslek sana ne kadar yakın?', 'Profilin açılıyor', { sure: 1400 });
          yonlendir('#/kesif/' + m.id + '/sonuc');
        }
      }, MI.azHareket() ? 60 : 300);
    };
    const kart = el('div', { class: 'soru-kart kesif-kart' },
      el('p', { class: 'kucuk-etiket' }, m.ad, ' · 4 kısa soru'),
      n === 1 ? el('p', { class: 'bilgi-notu' }, metin.yonerge) : null,
      el('h1', { class: 'soru-metin' }, q.prompt),
      el('div', { class: 'kesif-secenekler', role: 'group', 'aria-label': q.prompt },
        secenekler.map((s) => el('button', { type: 'button', class: 'kesif-secenek' + (secili === s.id ? ' secili' : ''), 'aria-pressed': String(secili === s.id), onclick: () => cevapla(s.id) }, s.text))),
      el('button', { class: 'metin-dugme gec' + (secili === UNDECIDED ? ' secili' : ''), type: 'button', onclick: () => cevapla(UNDECIDED) }, 'Henüz karar veremedim'));
    MI.temizle(kok).append(el('div', { class: 'sayfa test-sayfa' },
      el('div', { class: 'test-ust' }, el('p', { class: 'test-sayac' }, 'Soru ' + n + ' / 4' + (n === 4 ? ' · son soru' : '')),
        el('div', { class: 'ilerleme', role: 'progressbar', 'aria-label': 'Test ilerlemesi', 'aria-valuemin': '0', 'aria-valuemax': '4', 'aria-valuenow': String(n - 1) }, el('span', { style: { width: ((n - 1) / 4) * 100 + '%' } }))),
      kart,
      el('div', { class: 'test-alt' }, el('button', { class: 'metin-dugme', type: 'button', onclick: () => history.back() }, ikon('ok-sol'), 'Önceki soru'))));
    MI.Baykus.sayfa(n === 4 ? 'Son soru! Ardından bu meslekle ilgili cevaplarının özetini görebilirsin.' : n === 1 ? 'Sana en yakın seçeneği seçebilirsin. Kararsız kaldığın bir soruda ‘Henüz karar veremedim’ seçeneğini kullanabilirsin.' : null, 'merak');
  }

  function kesifSonuc(kok, o, m, kat, ks) {
    const metin = I().meslek_kesfi.metinler;
    const CUBUK = I().meslek_kesfi.meslek_boyutlari_cubuklari;
    const profilCubuklari = CUBUK.filter((c) => typeof m.boyutProfili[c.id] === 'number');
    const yonler = P().cubukYonleri(o.id, profilCubuklari);
    const satir = kat.meslekler.find((x) => x.meslekId === m.id);
    const sayfa = el('div', { class: 'sayfa kesif-sonuc' });
    MI.temizle(kok).append(sayfa);

    const yuzdeKutu = el('div', { class: 'yuzde-kutu', 'aria-live': 'polite' });
    const notlar = el('div', { class: 'kesif-notlar' });
    const digerKap = el('div', { class: 'meslek-izgara cevirmeli' });
    let digerHepsi = false;

    const hesap = () => P().meslekKesfiSonucu(kat.soruKategoriId, m.id, ks.cevaplar, o.tanima, Object.keys(ks.cubuklar || {}).length ? ks.cubuklar : null);
    function boya() {
      const s = hesap();
      const h = s.hedef;
      MI.temizle(yuzdeKutu);
      MI.temizle(notlar);
      if (h && h.yuzde != null) {
        const onPuan = h.cevapSayisi !== undefined;   // 15 Aralık 2026: dört sorunun bir kısmı yanıtlandıysa "ön puan"
        yuzdeKutu.append(el('div', { class: 'yuzde-halka', css: { '--y': String(h.yuzde) } }, el('strong', null, '%' + h.yuzde), el('span', null, onPuan ? 'ön puan' : 'keşif puanı')),
          el('div', { class: 'yuzde-detay' },
            el('p', null, onPuan ? 'Yanıtladığın ' + h.cevapSayisi + ' sorudaki tercihlerine göre hazırlanan ön puan.' : metin.sonucAciklamasi),
            onPuan ? MI.pill('Soruları tamamla', '#/kesif/' + m.id + '/' + (kat.sorular.findIndex((q) => { const c = cevapAl(ks.cevaplar, q.id); return c === undefined || c === UNDECIDED; }) + 1), 'ikincil') : null,
            el('ul', { class: 'yuzde-kirilim' },
              el('li', null, 'Görev tercihlerin: %', String(h.testYuzdesi)),
              h.tanimaUyumu != null ? el('li', null, 'Seni tanıyalım cevapların: %', String(h.tanimaUyumu)) : null,
              h.cubukUyumu != null ? el('li', null, 'İşaretlediğin çubuklar: %', String(h.cubukUyumu)) : null)));
        if (s.uyumluNotu) notlar.append(el('p', { class: 'not olumlu' }, I().meslek_kesfi.uyum_metni_yuksek));
        if (s.farkliTercihNotu) notlar.append(el('p', { class: 'not' }, metin.alternatifTercih));
        if (h.yuzde < 40) notlar.append(el('div', { class: 'not' },
          el('strong', null, 'Bu meslek sana uygun olmayabilir'),
          el('p', null, 'Verdiğin cevaplara göre bu meslek veya bu alan sana uygun olmayabilir. Diğer alanları keşfetmek istersen 20 soruluk alan keşif testini çözebilirsin.'),
          el('p', { class: 'ipucu' }, 'Düşük bir puan hedefinden vazgeçmen gerektiği anlamına gelmez; yalnızca cevaplarındaki tercihleri gösterir.')));
      } else {
        const ilkKararsiz = kat.sorular.findIndex((q) => { const c = cevapAl(ks.cevaplar, q.id); return c === undefined || c === UNDECIDED; });
        yuzdeKutu.append(el('div', { class: 'not' }, el('p', null, I().oneri_metinleri.t),
          MI.pill('Soruları tamamla', '#/kesif/' + m.id + '/' + (ilkKararsiz + 1), 'birincil', { ok: true })));
      }
      notlar.append(MI.uyariNotu(metin.uyari));
      // diğer meslekler
      MI.temizle(digerKap);
      const dig = s.digerleri.filter((x) => x.yuzde != null);
      if (!s.tamam) digerKap.append(el('p', { class: 'ipucu' }, 'Karşılaştırma için dört soruyu da bir seçenekle yanıtlaman gerekiyor.'));
      else if (!dig.length) digerKap.append(el('p', { class: 'ipucu' }, 'Bu kategoride şimdilik karşılaştırabileceğin başka bir meslek kaydımız yok.'));
      else {
        (digerHepsi ? dig : dig.slice(0, 6)).forEach((x) => { const mm = d().meslekById.get(x.meslekId); if (mm) digerKap.append(cevirmeliKart(mm, x.yuzde)); });
        if (dig.length > 6) digerKap.append(el('button', { class: 'pill pill-ikincil', type: 'button', onclick: () => { digerHepsi = !digerHepsi; boya(); } }, digerHepsi ? 'Daha az göster' : 'Bu alandaki ' + (dig.length - 6) + ' mesleği daha göster'));
      }
      return s;
    }

    const s0 = hesap();
    const dayanak = el('ul', { class: 'dayanak' }, kat.sorular.map((q) => {
      const c = cevapAl(ks.cevaplar, q.id);
      const sec = q.secenekler.find((x) => x.id === c);
      const p = sec && satir ? satir.puanlar[q.id] && satir.puanlar[q.id][sec.id] : null;
      const kad = p != null ? P().puanKademesi(p, !!sec.iliskili) : null;   // 15 Aralık 2026: alanla ilgili seçenekte 3 puan da "uyumlu"
      const etiket = kad === 'uyumlu' ? 'Uyumlu' : kad === 'orta' ? 'Kısmen uyumlu' : kad ? 'Az uyumlu' : null;
      return el('li', null, el('span', { class: 'dayanak-soru' }, q.prompt),
        sec ? el('span', { class: 'dayanak-cevap' }, '“', sec.text, '”') : el('span', { class: 'dayanak-cevap bos' }, c === UNDECIDED ? 'Henüz karar veremedim' : 'Yanıtlanmadı'),
        etiket ? el('span', { class: 'rozet rozet-' + kad }, etiket) : null);
    }));

    const cubuklar = el('div', { class: 'cubuklar' }, profilCubuklari.map((c) => {
      const ters = !!yonler[c.id];
      const kullanici = ks.cubuklar ? ks.cubuklar[c.id] : undefined;
      const pozisyon = (v) => (ters ? 100 - v : v);
      const inp = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(kullanici != null ? pozisyon(kullanici) : 50), 'aria-label': c.ad + ' — kendi tercihin',
        class: kullanici == null ? 'ayarlanmadi' : '' });
      const durum = el('span', { class: 'cubuk-durum' }, kullanici == null ? 'Henüz işaretlemedin' : 'Senin seçimin');
      inp.addEventListener('input', () => {
        ks.cubuklar = ks.cubuklar || {};
        ks.cubuklar[c.id] = pozisyon(Number(inp.value));
        inp.classList.remove('ayarlanmadi');
        durum.textContent = 'Senin seçimin';
        boya();
      });
      inp.addEventListener('change', () => { Oturum.kaydet(o); sonucKaydet(o); });
      const mv = m.boyutProfili[c.id];
      return el('div', { class: 'cubuk' },
        el('div', { class: 'cubuk-ust' }, el('strong', null, c.ad), durum),
        el('div', { class: 'cubuk-ray' }, el('span', { class: 'meslek-isaret', style: { left: pozisyon(mv) + '%' }, title: 'Meslek' }, el('span', null, 'Meslek')), inp),
        el('div', { class: 'cubuk-uclar' }, el('span', null, ters ? c.yuksekUc : c.dusukUc), el('span', null, ters ? c.dusukUc : c.yuksekUc)));
    }));

    const akis = o.akisKesif === m.id && !o.tamamlandi;
    sayfa.append(
      el('header', { class: 'sonuc-ust' },
        MI.ustEtiket('Meslek keşfi'),
        el('h1', { class: 'sayfa-baslik' }, metin.sonucBasligi.replace('{profession_name}', m.ad))),
      el('div', { class: 'kart kesif-ozet' }, yuzdeKutu, notlar,
        s0.kararsizSayisi ? el('p', { class: 'ipucu' }, String(s0.kararsizSayisi), ' soruda “Henüz karar veremedim” dedin; bu sorular puan üretmez, ilgisizlik de sayılmaz.') : null),
      akis ? el('div', { class: 'kart sirada' },
        el('p', { class: 'kucuk-etiket' }, 'Sıradaki adım:'),
        el('h2', { class: 'profil-baslik' }, 'İlgi alanlarını keşfet'),
        el('p', null, '20 soruluk alan keşif testiyle sana yakın ilgi alanlarını ve meslekleri gör.'),
        MI.pill('20 soruluk alan keşif testini çöz', null, 'birincil', { ok: true, onclick: async () => { o.asama = 'test'; Oturum.kaydet(o); await MI.gecisSahnesi('Sana özel 20 soru hazırlanıyor', 'Hop! 20 soru hazır.'); yonlendir('#/test/1'); } })) : null,
      MI.bolum('Bu puana dayanan cevapların', dayanak),
      MI.bolum('Bu meslek nasıl bir meslek?',
        el('p', { class: 'bolum-aciklama' }, 'Çubukları kendine göre işaretle; keşif puanın buna göre güncellenir. “Meslek” işareti mesleğin genel tanıtım değerlendirmesidir.'),
        cubuklar,
        el('p', { class: 'ipucu' }, MI.AD + '’nin genel tanıtım değerlendirmesidir; resmî bir veri ya da senin yeteneğin hakkında bir ölçü değildir.')),
      MI.bolum('Cevaplarına göre diğer meslekler', el('p', { class: 'bolum-aciklama' }, 'Bir kartı çevirerek mesleğin kısa tanıtımını görebilirsin.'), digerKap),
      el('div', { class: 'form-dugmeler' },
        MI.pill('Eğitim yollarını gör', '#/meslekler/' + m.id + '?bolum=egitim', 'birincil', { ok: true }),
        MI.pill('Mesleğe dön', '#/meslekler/' + m.id, 'ikincil'),
        o.tamamlandi ? MI.pill('Sonucuma dön', '#/sonuc', 'ikincil') : null));
    boya();
    MI.Baykus.sayfa('Seçtiğin mesleğe ait sonucunu burada görebilirsin. Hazır olduğunda ‘Eğitim yollarını gör’ düğmesiyle sıradaki adıma geçebilirsin.', 'sunum', [
      'Cevaplarına göre diğer meslekleri de inceleyebilirsin. Bir kartı çevirerek mesleğin kısa tanıtımını görebilirsin.',
      'Puanınla ilişkili yanıtlarını ‘Bu puana dayanan cevapların’ bölümünde inceleyebilirsin.']);
  }

  function cevirmeliKart(m, yuzde) {
    const alan = d().alanById.get(m.alanlar && m.alanlar[0]);
    const kart = el('div', { class: 'cevir-kart', css: MI.renkCss(alan ? alan.renk : 'teal') });
    const ic = el('div', { class: 'cevir-ic' },
      el('div', { class: 'cevir-on' },
        el('div', { class: 'meslek-kart-gorsel' }, MI.resim(MI.meslekFoto(m), '', 'kapla'), el('span', { class: 'meslek-kart-ikon' }, ikon(alan ? alan.ikon : 'sparkles'))),
        el('div', { class: 'meslek-kart-govde' }, el('h3', { class: 'meslek-kart-ad' }, m.ad), el('span', { class: 'rozet rozet-yuzde' }, '%' + yuzde + ' keşif puanı'),
          el('button', { class: 'metin-dugme', type: 'button', 'aria-label': m.ad + ', ayrıntıları görmek için kartı çevir', onclick: () => kart.classList.add('cevrildi') }, ikon('yenile'), 'Çevir'))),
      el('div', { class: 'cevir-arka' },
        el('h3', { class: 'meslek-kart-ad' }, m.ad), el('p', null, m.kisa),
        el('a', { class: 'pill pill-birincil kucuk', href: '#/meslekler/' + m.id }, 'Bu mesleği incele'),
        el('button', { class: 'metin-dugme', type: 'button', onclick: () => kart.classList.remove('cevrildi') }, 'Fotoğrafa dön')));
    kart.append(ic);
    return kart;
  }

  MI.Test = { giris, basla, test, sonuc, kesif, devamYolu, kesifKategori };
})();
