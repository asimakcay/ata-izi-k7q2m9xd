/* Meslek İzi puanlama — birebir port (deminified).
 * Kaynak: meslekizi.com public JS paketleri (genelKesif, genelSoruHavuzu, yetkinlikProfili, kesif, alanEgitimIcerigi).
 * Kullanım:
 *   const P = require('./puanlama.js').olustur(testIcerik, meslekler);   // Node
 *   const P = window.Puanlama.olustur(testIcerik, meslekler);            // tarayıcı
 * testIcerik = test-icerik.json, meslekler = meslekler-meslekizi.json içindeki meslekler dizisi (boyutProfili, ilgiKategoriIds, katalogDurumu, ad, id).
 * Saf fonksiyonlar: DOM / ağ / depolama yok.
 */
(function (root) {
  'use strict';

  // ---------- Sabitler (orijinal değerler) ----------
  const UNDECIDED = 'undecided';
  const OLCEK_EN_YUKSEK = 8;          // c
  const GOREV_SAYISI = 5;             // E
  const ADAY_SAYISI = 4;              // F  (görevlerde sunulan alan sayısı)
  const GOREV_SECIM_AGIRLIGI = 2;     // I
  const ALAN_ESIGI_PUAN = 5;          // L  (>=5 olan ölçek cevabı alan kanıtı sayılır)
  const MIN_YUZDE_ESIK = 12;          // te (<%12 -> 0)
  const KOMSU_MAKS_PAYI = 0.25;       // ne
  const KOMSU_ORT_PAYI = 0.10;        // re
  const ILK_UC_VARSAYILAN_ILK_BILESEN = 0.65;
  const GOREV_ADAY_KATKI_SINIRI = 3;  // oe
  const GOREV_ONCELIK_ESIK = 2;       // R (en yüksek ölçek puanı <=2 ise görev bazlı sonuç)
  const GENEL_SORU_SAYISI = 20;
  // yetkinlik profili
  const W_ALAN = 0.65, W_BOYUT = 0.35;      // b, x
  const MIN_CEVAP_PROFIL = 8;               // S  (kullanılabilir kanıt sayısı)
  const STIL_YUMUSAK = 0.02;
  const STIL_KAZANC = 1.6;                  // O
  const K_EK_AGIRLIK = 0.5;                 // D
  const K_KARISIM = 0.7;                    // k  (sol yüzde karışımı) — 0.3 stil
  const K_YETKINLIK_PAYI = 0.25;            // A
  const YETKINLIK_TAVAN = [86, 82, 72], Y4 = 58, Y5 = 50, YDIGER = 42, YSON = 30, YETKINLIK_US = 0.75; // B,V,H,U,W,G
  const STIL_ESIK_ORTA = 55, STIL_ESIK_YUKSEK = 60, STIL_TAVAN = 90, STIL_ESIK_KUCUK = 5; // w,T,C,E
  // meslek keşfi
  const KESIF_AG_TEST = 0.4, KESIF_AG_TANIMA = 0.3, KESIF_AG_CUBUK = 0.3; // T,E,D (w=0.4 tanima yoksa)
  const TANIMA_MIN_SORU = 5, TANIMA_MIN_TOPLAM_ETKI = 0.5; // ue(): n<5 || r<ce
  const K_IDLERI = ['k1','k2','k3','k4','k5','k6','k7','k8','k9','k10'];

  const trUpper = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
  const mean = (...a) => a.reduce((x, y) => x + y, 0) / a.length;

  // ---------- Seeded shuffle (FNV-1a + mulberry32) ----------
  function fnv1a(str) { let t = 2166136261; for (let n = 0; n < str.length; n++) { t ^= str.charCodeAt(n); t = Math.imul(t, 16777619); } return t >>> 0; }
  function mulberry32(seed) { let t = seed; return () => { t = (t + 1831565813) | 0; let e = Math.imul(t ^ (t >>> 15), 1 | t); e = (e + Math.imul(e ^ (e >>> 7), 61 | e)) ^ e; return ((e ^ (e >>> 14)) >>> 0) / 4294967296; }; }
  function karistir(arr, tohum) { const n = [...arr], r = mulberry32(fnv1a(tohum)); for (let e = n.length - 1; e > 0; e--) { const t = Math.floor(r() * (e + 1)); [n[e], n[t]] = [n[t], n[e]]; } return n; }
  // meslek keşfi için ayrı, daha güçlü karma (kesif.js C): yarı-rastgele seçenek yönü
  function fnvMix(e) { let t = 2166136261; for (let n = 0; n < e.length; n++) { t ^= e.charCodeAt(n); t = Math.imul(t, 16777619); } t ^= t >>> 16; t = Math.imul(t, 2246822507); t ^= t >>> 13; t = Math.imul(t, 3266489909); t ^= t >>> 16; return t >>> 0; }
  /** Meslek çubuk (slider) uçlarını ters çevirme kararı: {boyutId: true} -> uçlar yer değiştirir. */
  function cubukYonleri(oturumId, boyutlar) {
    const n = {}; for (const r of boyutlar) n[r.id] = (fnvMix(`${oturumId}|${r.id}`) & 1) === 1;
    const r = Object.values(n); if (boyutlar.length > 1 && (r.every(Boolean) || r.every((e) => !e))) n[boyutlar[0].id] = !n[boyutlar[0].id];
    return n;
  }

  function olustur(ICERIK, MESLEKLER) {
    MESLEKLER = MESLEKLER || [];
    const meslekById = new Map(MESLEKLER.map((m) => [m.id, m]));
    const ALAN_IDLERI = ICERIK.alanlar.map((a) => a.id);
    const ALANLAR = ICERIK.alanlar;
    const OLCEK = ICERIK.olcek_cevaplari;                       // [{harf,metin,emoji,puan}]
    const BOYUT_ID = ICERIK.puanlama_verisi.boyut_kodlari;      // Y -> yapmak-uretmek ...
    const KOMSU = ICERIK.puanlama_verisi.komsu_alan_haritasi;
    const V = ICERIK.puanlama_verisi.alan_yetkinlik_agirliklari;
    const Y = ICERIK.puanlama_verisi.boyut_yetkinlik_agirliklari;
    const ILGI_YONLERI = ICERIK.ilgi_yonleri;                   // 6
    const YETKINLIKLER = ICERIK.yetkinlikler;                   // 8
    const K_SORULARI = ICERIK.tanisma_sorulari.sorular;
    const K_EK = ICERIK.tanisma_sorulari.ek_eksen_katkilari;    // k9/k10
    const K_CUBUK = ICERIK.tanisma_sorulari.meslek_cubuk_etkileri;
    const KESIF = ICERIK.meslek_kesfi;
    const CUBUKLAR = KESIF.meslek_boyutlari_cubuklari;

    // ---- havuz yardımcıları ----
    const kopya = (h) => ({ onek: h.onek, olcekSorulari: h.olcek_sorulari, alanGorevleri: h.alan_gorevleri, gorevSorusu: h.gorev_sorusu });
    const HAVUZ = { ortaokul: kopya(ICERIK.ortaokul), lise: kopya(ICERIK.lise) };

    /** Ölçek sorusunu orijinal "soru" nesnesine çevirir (V fonksiyonu). */
    function olcekSorusu(q) {
      const bid = BOYUT_ID[q.boyut];
      const ozet = q.metin.trim().replace(/[.!?]+$/, '').toLocaleLowerCase('tr');
      return {
        id: q.id, order: Number(q.id.slice(1)), prompt: q.metin, gosterim: 'olcek', gorsel: q.gorsel && q.gorsel.url,
        options: OLCEK.map((o) => ({
          id: q.id + o.harf, text: o.metin, emoji: o.emoji, ozet,
          ...(o.harf === 'c' ? { belirsiz: true } : {}),
          kanitCumlesi: `“${trUpper(ozet)}” için “${o.metin}” cevabını verdin.`,
          boyutPuanlari: o.harf === 'a' ? { [bid]: 2 } : o.harf === 'b' ? { [bid]: 1 } : {},
          alanPuanlari: o.puan >= ALAN_ESIGI_PUAN ? { [q.alan]: o.puan } : {},
        })),
      };
    }
    /** Görev sorusu (U fonksiyonu): index t (0..4), aday alanlar n. */
    function gorevSorusu(h, t, adaylar) {
      const a = h.olcekSorulari.length + t + 1;
      return {
        id: `${h.onek}${a}`, order: a, prompt: h.gorevSorusu, karistir: true, gosterim: 'ikon',
        options: adaylar.map((alan) => {
          const o = h.alanGorevleri[alan][t];
          return { id: `${h.onek}${a}-${alan}`, text: o.metin, boyutPuanlari: { [BOYUT_ID[o.boyut]]: 2 }, alanPuanlari: { [alan]: 1 } };
        }),
      };
    }
    const OLCEK_SORU_CACHE = new Map();
    function olcekSorulari(h) { if (!OLCEK_SORU_CACHE.has(h)) OLCEK_SORU_CACHE.set(h, h.olcekSorulari.map(olcekSorusu)); return OLCEK_SORU_CACHE.get(h); }
    // seçenek id -> alan (görev seçenekleri)
    const GOREV_SECENEK_ALAN = (id) => { const i = id.indexOf('-'); return i < 0 ? undefined : id.slice(i + 1); };

    // ---- Genel keşif ----
    /** Ölçek cevaplarından alan -> puan (cevaplanmadıysa null). */
    function alanOlcekPuanlari(h, cevaplar) {
      const n = Object.fromEntries(ALAN_IDLERI.map((e) => [e, null]));
      for (const r of h.olcekSorulari) {
        const e = cevaplar.find((x) => x.questionId === r.id);
        const i = e ? OLCEK.find((o) => `${r.id}${o.harf}` === e.optionId) : undefined;
        n[r.alan] = i ? i.puan : null;
      }
      return n;
    }
    /** İlk 15 cevaptan 4 aday alan: en yüksek puanlılar (eşitlikte `${oturumId}:adaylar` tohumuyla seeded karışık), cevapsızlar sona. */
    function adaylar_(oturumId, alanPuan) { const n = karistir(ALAN_IDLERI, `${oturumId}:adaylar`); const r = n.filter((t) => alanPuan[t] !== null).sort((t, x) => alanPuan[x] - alanPuan[t]); const i = n.filter((t) => alanPuan[t] === null); return [...r, ...i].slice(0, ADAY_SAYISI); }
    function genelCozumDogru(oturumId, cevaplar, h) {
      const m = new Map(cevaplar.map((e) => [e.questionId, e.optionId]));
      const sorular = [], gecerli = [];
      const dene = (q) => { sorular.push(q); const t = m.get(q.id); if (t === undefined || (t !== UNDECIDED && !q.options.some((o) => o.id === t))) return null; gecerli.push({ questionId: q.id, optionId: t }); return t; };
      let tamam = true;
      for (const q of olcekSorulari(h)) if (dene(q) === null) tamam = false;
      if (!tamam) return { sorular, cevaplar: gecerli, adaylar: [], havuz: h };
      const adaylar = adaylar_(oturumId, alanOlcekPuanlari(h, gecerli));
      for (let e = 0; e < GOREV_SAYISI; e++) dene(gorevSorusu(h, e, adaylar));
      return { sorular, cevaplar: gecerli, adaylar, havuz: h };
    }
    /** Her aday alan için kaç görevde sunuldu / kaç kez seçildi. */
    function genelTercihleri(c) {
      const t = new Map(c.cevaplar.map((e) => [e.questionId, e.optionId]));
      return c.adaylar.map((alan) => {
        let sunuldu = 0, secildi = 0;
        for (let a = 0; a < GOREV_SAYISI; a++) {
          const o = t.get(`${c.havuz.onek}${c.havuz.olcekSorulari.length + a + 1}`);
          if (o !== undefined) { sunuldu++; if (o !== UNDECIDED && GOREV_SECENEK_ALAN(o) === alan) secildi++; }
        }
        return { alan, sunuldu, secildi };
      });
    }
    /** Komşu-alan yumuşatması: 0.65*n + 0.25*max(n, en iyi komşu) + 0.10*ağırlıklı komşu ortalaması. */
    function komsuYumusat(alan, oranlar) {
      const n = oranlar.get(alan) ?? 0, r = KOMSU[alan] || [];
      const i = Math.max(0, ...r.map((e) => e.agirlik * (oranlar.get(e.alan) ?? 0)));
      const a = r.reduce((s, t) => s + t.agirlik, 0);
      const o = a > 0 ? r.reduce((s, t) => s + t.agirlik * (oranlar.get(t.alan) ?? 0), 0) / a : 0;
      const s = ILK_UC_VARSAYILAN_ILK_BILESEN * n + KOMSU_MAKS_PAYI * Math.max(n, i) + KOMSU_ORT_PAYI * o;
      return Math.min(1, Math.max(n, s));
    }
    const kucukSifirla = (e) => (Math.round(e * 100) < MIN_YUZDE_ESIK ? 0 : e);
    /** genelPuanlari: her alan için normalizedScore (0..1). */
    function genelPuanlari(c) {
      const t = alanOlcekPuanlari(c.havuz, c.cevaplar);
      const n = new Map(genelTercihleri(c).map((e) => [e.alan, e.secildi]));
      const secilenGorev = Array.from({ length: GOREV_SAYISI }, (_, k) => c.cevaplar.find((x) => x.questionId === `${c.havuz.onek}${c.havuz.olcekSorulari.length + k + 1}`)).filter((e) => e !== undefined && e.optionId !== UNDECIDED).length;
      const kanit = Object.fromEntries(ALAN_IDLERI.map((e) => [e, new Set()]));
      for (const q of c.havuz.olcekSorulari) if ((t[q.alan] ?? 0) >= ALAN_ESIGI_PUAN) kanit[q.alan].add(q.id);
      const a = new Map(c.cevaplar.map((e) => [e.questionId, e.optionId]));
      for (let k = 0; k < GOREV_SAYISI; k++) { const id = `${c.havuz.onek}${c.havuz.olcekSorulari.length + k + 1}`, r = a.get(id), o = r && r !== UNDECIDED ? GOREV_SECENEK_ALAN(r) : undefined; if (o) kanit[o].add(id); }
      const payda = OLCEK_EN_YUKSEK + GOREV_SECIM_AGIRLIGI * secilenGorev;
      const oran = new Map(ALAN_IDLERI.map((e) => [e, Math.min(1, ((t[e] ?? 0) + GOREV_SECIM_AGIRLIGI * (n.get(e) ?? 0)) / payda)]));
      return ALAN_IDLERI.map((e) => { const x = t[e]; return { categoryId: e, rawScore: x ?? 0, maxPossibleScore: x === null ? 0 : OLCEK_EN_YUKSEK, normalizedScore: kucukSifirla(komsuYumusat(e, oran)), contributingQuestionIds: Array.from(kanit[e]) }; });
    }
    /** Sıralama: normalizedScore azalan (eşitlikte seeded karışık), eşit puanlılar arasında görevde daha çok seçilen önde. */
    function siralama(oturumId, skorlar, tercihler) {
      const r = [...karistir(skorlar, `${oturumId}:siralama`)].sort((t, n) => n.normalizedScore - t.normalizedScore);
      const i = new Map(tercihler.map((e) => [e.alan, e.secildi])), a = [...r];
      for (let e = 0; e < a.length;) {
        let t = e; while (t + 1 < a.length && a[t + 1].normalizedScore === a[e].normalizedScore) t++;
        const n = []; for (let k = e; k <= t; k++) if (i.has(a[k].categoryId)) n.push(k);
        const s = n.map((k) => a[k]).sort((x, y) => (i.get(y.categoryId) ?? 0) - (i.get(x.categoryId) ?? 0));
        n.forEach((k, idx) => { a[k] = s[idx]; }); e = t + 1;
      }
      return a;
    }
    /** En yüksek skorlu alanlar (en çok `limit`), yetersiz sinyal ve beraberlik bayrağıyla. */
    function enYuksekAlanlar(skorlar, cevapSayisi, soruSayisi, limit = 3) {
      const i = skorlar.filter((e) => e.normalizedScore > 0);
      if (cevapSayisi < Math.min(6, soruSayisi) || i.length === 0) return { topCategoryIds: [], hasTie: false, hasInsufficientSignal: true };
      const a = [...i].sort((x, y) => y.normalizedScore - x.normalizedScore), o = a[Math.min(limit, a.length) - 1].normalizedScore;
      return { topCategoryIds: a.slice(0, limit).map((e) => e.categoryId), hasTie: a.length > limit && a[limit].normalizedScore === o, hasInsufficientSignal: false };
    }
    /** genelSonuc: tüm akışın ana çıktısı. pool: 'ortaokul' | 'lise' (ya da havuz nesnesi). */
    function genelSonuc(oturumId, cevaplar, pool = 'ortaokul') {
      const h = typeof pool === 'string' ? HAVUZ[pool] : pool;
      const r = genelCozumDogru(oturumId, cevaplar, h), i = genelPuanlari(r);
      const a = r.cevaplar.filter((e) => e.optionId !== UNDECIDED), o = genelTercihleri(r), s = siralama(oturumId, i, o);
      const toplam = h.olcekSorulari.length + GOREV_SAYISI;
      let c = enYuksekAlanlar(s, a.length, toplam, 3);
      const u = Math.max(0, ...Object.values(alanOlcekPuanlari(r.havuz, r.cevaplar)).map((e) => e ?? 0));
      const d = new Set(o.filter((e) => e.secildi > 0).map((e) => e.alan));
      let p;
      if (u > GOREV_ONCELIK_ESIK) p = c;
      else if (d.size > 0) {
        const e = s.filter((x) => d.has(x.categoryId) && x.normalizedScore > 0), t = Math.min(GOREV_ADAY_KATKI_SINIRI, e.length);
        p = { topCategoryIds: e.slice(0, t).map((x) => x.categoryId), hasTie: e.length > t && e[t].normalizedScore === e[t - 1].normalizedScore, hasInsufficientSignal: t === 0 };
      } else p = { topCategoryIds: [], hasTie: false, hasInsufficientSignal: true };
      return { scores: i, topCategoryIds: p.topCategoryIds, hasTie: p.hasTie, hasInsufficientSignal: p.hasInsufficientSignal, isComplete: a.length === toplam, answeredCount: a.length, undecidedCount: r.cevaplar.length - a.length, cozum: r };
    }

    // ---- Tanışma (A/B) yardımcıları ----
    /** kesif.re: tanışma cevaplarını [{soru, secenek, diger, ikisi, agirlik}] listesine çevirir. {k1:'a'|'b'|'ab', ...}
     *  24 Aralık 2026: 'ab' = "Her ikisi de" → iki seçeneğin yetkinlik/ilgi yönleri birleşir, ağırlık 0,75 (kesif.ne, kesif.m). */
    const IKISI_AGIRLIK = 0.75;
    function tanimaListesi(tanima) {
      if (!tanima) return [];
      return K_SORULARI.flatMap((q) => {
        const n = tanima[q.id]; if (!n) return [];
        const A = { eksen: q.a_etki.eksen, yetkinlikler: q.a_etki.yetkinlikler, ilgiYonleri: q.a_etki.ilgi_yonleri };
        const B = { eksen: q.b_etki.eksen, yetkinlikler: q.b_etki.yetkinlikler, ilgiYonleri: q.b_etki.ilgi_yonleri };
        if (n === 'ab') { const E = { yetkinlikler: [...new Set([...A.yetkinlikler, ...B.yetkinlikler])], ilgiYonleri: [...new Set([...A.ilgiYonleri, ...B.ilgiYonleri])] }; return [{ soru: q, secenek: E, diger: E, ikisi: true, agirlik: IKISI_AGIRLIK }]; }
        return [{ soru: q, secenek: n === 'a' ? A : B, diger: n === 'a' ? B : A, ikisi: false, agirlik: 1 }];
      });
    }

    // ---- Yetkinlik + stil profili ----
    function pozitifDuzeyler(e) {
      const t = new Map(e.cevaplar.map((x) => [x.questionId, x.optionId])), n = [];
      for (const q of e.havuz.olcekSorulari) {
        const id = t.get(q.id), a = OLCEK.find((o) => `${q.id}${o.harf}` === id);
        if (a && a.harf !== 'c') n.push({ alan: q.alan, boyut: q.boyut, duzey: a.puan / 8 });
      }
      const L = e.havuz.olcekSorulari.length;
      for (let r = 0; r < GOREV_SAYISI; r++) {
        const a = t.get(`${e.havuz.onek}${L + r + 1}`);
        if (a !== undefined && a !== UNDECIDED) for (const al of e.adaylar) { const i = e.havuz.alanGorevleri[al][r]; n.push({ alan: al, boyut: i.boyut, duzey: +!!a.endsWith(`-${al}`) }); }
      }
      return n;
    }
    function profilKademe(e) { return Math.min(5, Math.max(1, Math.ceil(e / 20))); }
    const stilF = (e, t) => { const n = (e + STIL_YUMUSAK) / (e + t + 0.04); return Math.min(95, Math.max(5, 50 + (n - 0.5) * 100 * STIL_KAZANC)); };
    function stilL(tanima, sol, sag) {
      // 24 Aralık 2026: stil eksenleri doğrudan tanışma sorularından okunur; "Her ikisi de" iki tarafa yarım sayılır.
      let i = 0, a = 0, o = 0, son = null;
      for (const q of K_SORULARI) {
        if (![q.a_etki.eksen, q.b_etki.eksen].some((e) => e === sol || e === sag)) continue;
        const x = tanima && tanima[q.id];
        if (x) {
          o += 1;
          if (x === 'ab') { i += 0.5; a += 0.5; continue; }
          if ((x === 'a' ? q.a_etki : q.b_etki).eksen === sol) { i += 1; son = true; } else { a += 1; son = false; }
        }
      }
      if (o === 0) return null;
      let s = 0, c = 0;
      for (const [e, ek] of Object.entries(K_EK)) { const x = tanima && tanima[e]; if (x && x !== 'ab') { if (ek[x].includes(sol)) s += K_EK_AGIRLIK; if (ek[x].includes(sag)) c += K_EK_AGIRLIK; } }
      i += s; a += c;
      return { sol: (i / (i + a)) * 100, egilimSol: s === c ? (son ?? true) : s > c };
    }
    function stilR(e, t) {
      const n = e - 50, r = Math.abs(n), i = r < 0.5 ? t : n > 0;
      const a = r < STIL_ESIK_KUCUK ? STIL_ESIK_ORTA + (r / STIL_ESIK_KUCUK) * 3 : STIL_ESIK_YUKSEK + ((r - STIL_ESIK_KUCUK) / 45) * 30;
      const o = Math.round(Math.min(STIL_TAVAN, a));
      return { solYuzde: i ? o : 100 - o, baskinYuzde: o };
    }
    function eksenKur(def, solSkor, sagSkor, tanima) {
      const c = stilF(solSkor, sagSkor), l = stilL(tanima, def.sol.harf, def.sag.harf);
      const { solYuzde } = stilR(l ? K_KARISIM * l.sol + 0.30000000000000004 * c : c, l?.egilimSol ?? true);
      return { id: def.id, tema: def.tema, baslik: def.baslik, sol: { ...def.sol, yuzde: solYuzde }, sag: { ...def.sag, yuzde: 100 - solYuzde } };
    }
    function yetkinlikTabani(vals) { // K()
      const t = vals.map((e, i) => ({ d: 100 * (Math.min(100, Math.max(0, e)) / 100) ** YETKINLIK_US, i })).sort((a, b) => b.d - a.d || a.i - b.i);
      const n = Array(vals.length).fill(0);
      t.forEach(({ d, i }, k) => { const a = k < YETKINLIK_TAVAN.length ? YETKINLIK_TAVAN[k] : k === t.length - 1 ? YSON : k === 3 ? Y4 : k === 4 ? Y5 : YDIGER; n[i] = Math.round(Math.min(100, Math.max(d, a))); });
      return n;
    }
    function yetkinlikHam(duzeyler, a, yalnizTanima) {
      const i = {};
      for (const { id } of YETKINLIKLER) {
        let n = 0, r = 0;
        for (const x of duzeyler) { const t = W_ALAN * (V[x.alan][id] ?? 0) + W_BOYUT * (Y[x.boyut][id] ?? 0); n += t * x.duzey; r += t; }
        i[id] = r > 0 ? n / r : 0;
      }
      for (const { id } of YETKINLIKLER) {
        const t = a.filter((e) => e.secenek.yetkinlikler.includes(id) || e.diger.yetkinlikler.includes(id)).length;
        if (t === 0) continue;
        const n = a.filter((e) => e.secenek.yetkinlikler.includes(id)).reduce((s, e) => s + e.agirlik, 0);
        i[id] = yalnizTanima ? n / t : 0.75 * i[id] + (n / t) * K_YETKINLIK_PAYI;
      }
      return i;
    }
    function profilHesapla(duzeyler, tanima, yalnizTanima) {
      const a = tanimaListesi(tanima);
      const i = yetkinlikHam(duzeyler, a, yalnizTanima);
      const o = Math.max(...Object.values(i), 1e-4);
      const s = (id) => a.some((e) => e.secenek.yetkinlikler.includes(id) || e.diger.yetkinlikler.includes(id));
      const c = YETKINLIKLER.filter((e) => !yalnizTanima || s(e.id));
      const l = yetkinlikTabani(c.map((e) => Math.min(100, 100 * (0.55 * i[e.id] + 0.45 * (i[e.id] / o)))));
      const yet = c.map((e, k) => ({ ...e, deger: l[k] }));
      const [Yd, Ad, Td, Dd, Gd, Pd] = ['Y', 'A', 'T', 'D', 'G', 'P'].map((b) => { const n = duzeyler.filter((x) => x.boyut === b); return n.length > 0 ? mean(...n.map((e) => e.duzey)) : 0; });
      // 24 Aralık 2026: stil eksenleri "Her ikisi de" cevapları dışarıda bırakılarak hesaplanan yetkinliklerden kurulur.
      const S = a.some((e) => e.ikisi) ? yetkinlikHam(duzeyler, a.filter((e) => !e.ikisi), yalnizTanima) : i, D = ICERIK.stil_eksenleri;
      const C = [
        eksenKur(D[0], mean(S.analitik, S.teknoloji, S.el), mean(S.insan, S.iletisim), tanima),
        eksenKur(D[1], mean(Yd, S.el, S.fiziksel), mean(Td, Ad, Gd), tanima),
        eksenKur(D[2], mean(S.analitik, Ad), mean(S.insan, Dd), tanima),
        eksenKur(D[3], mean(Pd, S.dikkat), mean(Td, Gd), tanima),
      ];
      return { yetkinlikler: yet, eksenler: C,
        kod: C.map((e) => (e.sol.yuzde === e.sag.yuzde ? `${e.sol.harf}·${e.sag.harf}` : e.sol.yuzde > e.sag.yuzde ? e.sol.harf : e.sag.harf)),
        tipAdi: ICERIK.tip_adlari[C.map((e) => (e.sag.yuzde > e.sol.yuzde ? e.sag.harf : e.sol.harf)).join('')] ?? ICERIK.tip_adi_varsayilan };
    }
    /** Yalnızca 10 tanışma sorusundan (q). En az 6 cevap yoksa null. */
    function tanimaProfili(tanima) { return tanimaListesi(tanima).length < 6 ? null : profilHesapla([], tanima, true); }
    /** Genel keşif + tanışma birlikte (J). e = genelSonuc().cozum  ({cevaplar, havuz, adaylar}). */
    function tamProfil(cozum, tanima) { const n = pozitifDuzeyler(cozum); return n.length < MIN_CEVAP_PROFIL ? null : profilHesapla(n, tanima, false); }

    // ---- Altı ilgi yönü özeti ----
    const secenekBul = (q, cevaplar) => { const t = cevaplar.find((x) => x.questionId === q.id); if (t && t.optionId !== UNDECIDED) return q.options.find((o) => o.id === t.optionId); };
    const listeBirlestir = (e) => (e.length <= 1 ? e[0] ?? '' : `${e.slice(0, -1).join(', ')} ve ${e[e.length - 1]}`);
    const SAYI_YAZI = { 4: 'dört', 5: 'beş', 6: 'altı' };
    const KANIT_KALIPLARI = [(e) => `“${e}” seçeneğini işaretledin.`, (e) => `“${e}” cevabını verdin.`, (e) => `“${e}” seçeneğini seçtin.`];
    function kanitlar(sorular, cevaplar, boyutId) {
      const r = [];
      for (const q of sorular) { const e = secenekBul(q, cevaplar); if (e && (e.boyutPuanlari?.[boyutId] ?? 0)) r.push({ soruId: q.id, secenekId: e.id, metin: e.text.trim().replace(/[.!?]+$/, ''), ozet: e.ozet ?? e.text.trim().replace(/[.!?]+$/, '').toLocaleLowerCase('tr'), boyutId, cumle: e.kanitCumlesi ?? '' }); }
      return r;
    }
    function kanitSec(boyutIdleri, sorular, cevaplar, adet) {
      const i = boyutIdleri.map((e) => kanitlar(sorular, cevaplar, e)), a = [];
      for (let e = 0; a.length < adet; e++) { let t = false; for (const n of i) { if (a.length >= adet) break; const x = n[e]; if (x && !a.some((y) => y.secenekId === x.secenekId)) { a.push(x); t = true; } } if (!t) break; }
      return a.map((e, t) => ({ ...e, cumle: e.cumle || KANIT_KALIPLARI[t % KANIT_KALIPLARI.length](e.metin) }));
    }
    /** g(): sorular = genelSonuc().cozum.sorular, cevaplar = ... .cevaplar, genel = genelSonuc(), tanima = {k1:'a',...} */
    function ilgiYonleriOzeti(sorular, cevaplar, genel, tanima) {
      const p = sorular.flatMap((q) => { const t = secenekBul(q, cevaplar); return t ? [{ soru: q, secenek: t }] : []; });
      const m = p.length, g = m >= Math.min(6, sorular.length) && m > 0;
      const _ = ILGI_YONLERI.map((b) => {
        let n = 0, r = 0;
        for (const { soru: q, secenek: s } of p) if (!s.belirsiz) { r += Math.max(0, ...q.options.map((o) => o.boyutPuanlari?.[b.id] ?? 0)); n += s.boyutPuanlari?.[b.id] ?? 0; }
        for (const { secenek: s, diger: d, agirlik: ag } of tanimaListesi(tanima)) if (s.ilgiYonleri.includes(b.id) || d.ilgiYonleri.includes(b.id)) { r += 1; if (s.ilgiYonleri.includes(b.id)) n += 1 * ag; }
        return { boyut: b, ham: n, ulasilabilir: r, oran: g && r > 0 ? n / r : null, durum: 'veri-yok' };
      });
      const v = _.filter((e) => e.oran !== null), y = v.length > 0 ? Math.max(...v.map((e) => e.oran)) : 0;
      const b = v.filter((e) => e.oran > 0 && e.oran >= y - 0.15).sort((x, z) => z.oran - x.oran);
      const x = g && y >= 0.4 && b.length > 0 && b.length <= 2, S = g ? (x ? 'belirgin' : 'dagilmis') : 'yetersiz';
      for (const e of _) e.durum = e.oran === null ? 'veri-yok' : S === 'belirgin' && b.some((t) => t.boyut.id === e.boyut.id) ? 'one-cikan' : e.oran < 0.2 ? 'daha-az' : 'kesfetmeye-acik';
      const C = sorular.length - m, w = S === 'belirgin' ? b.map((e) => e.boyut) : [];
      const T = S === 'belirgin' ? w.map((e) => e.id) : [...v].sort((a, z) => z.oran - a.oran).filter((e) => e.oran > 0).slice(0, 3).map((e) => e.boyut.id);
      const E = g ? kanitSec(T, sorular, cevaplar, 3) : [];
      const D = genel.hasInsufficientSignal ? [] : genel.scores, O = (e) => D.find((t) => t.categoryId === e)?.normalizedScore ?? 0;
      let k = [], A = false;
      if (S === 'belirgin') {
        const e = new Map();
        for (const { secenek: t } of p) if (w.some((z) => (t.boyutPuanlari?.[z.id] ?? 0) > 0)) for (const [n, r] of Object.entries(t.alanPuanlari ?? {})) e.set(n, (e.get(n) ?? 0) + r);
        const t = [...e.entries()].filter(([id, v2]) => v2 > 0 && ALANLAR.some((a) => a.id === id)).sort((a, z) => z[1] - a[1] || O(z[0]) - O(a[0])), n = t.slice(0, 2);
        A = t.length > n.length && t[n.length][1] === n[n.length - 1][1];
        k = n.flatMap(([id]) => ALANLAR.filter((a) => a.id === id).map((a) => a.ad));
      } else if (!genel.hasInsufficientSignal) {
        k = genel.topCategoryIds.slice(0, 2).flatMap((id) => { const t = ALANLAR.find((a) => a.id === id); return t ? [t.ad] : []; });
        A = genel.hasTie || genel.topCategoryIds.length > 2;
      }
      const j = k.length === 0 ? '' : S === 'belirgin' ? `Bu ilgini ${listeBirlestir(k)} ${A ? 'gibi ' : ''}${k.length > 1 ? 'alanlarında' : 'alanında'} keşfedebilirsin.` : `${listeBirlestir(k)} ${A ? 'gibi ' : ''}${k.length > 1 ? 'alanlarını' : 'alanını'} keşfedebilirsin.`;
      const M = b.length > 1 && b.every((e) => Math.abs(e.oran - b[0].oran) < 1e-9);
      const N = C > 0 ? `${C} soruyu geçtiğin için özet eldeki cevaplarına dayanıyor.` : '';
      let P, F;
      if (S === 'yetersiz') {
        P = 'Özetin için biraz daha yanıta ihtiyacımız var.';
        F = m === 0 ? 'Henüz bir soruda seçim yapmadın. Birkaç soruyu yanıtladığında ilgilerini gösteren bir özet burada oluşacak.' : `Şimdiye kadar ${m} soruda bir seçenek seçtin. Özet çıkarabilmemiz için en az 6 soruda seçim yapman gerekiyor; geçtiğin soruları yanıtlarsan özet oluşur.`;
      } else if (S === 'belirgin') {
        P = w.length === 1 ? w[0].baslik : `${trUpper(w[0].kisa)} ve ${w[1].kisa} ilgini çekiyor.`;
        const e = w.map((z) => `“${z.ad}”`);
        F = [w.length === 1 ? `Cevapların en çok ${e[0]} yönünde toplandı.` : `Cevapların en çok ${e[0]} ve ${e[1]} yönlerinde toplandı; bu iki yön ${M ? 'eşit' : 'birbirine yakın'} puan aldı.`, j, N].filter(Boolean).join(' ');
      } else {
        const e = b.map((z) => `“${z.boyut.ad}”`); let t;
        if (b.length === 3) { P = `${trUpper(b[0].boyut.kisa)}, ${b[1].boyut.kisa} ve ${b[2].boyut.kisa} ilgini çekiyor.`; t = `${listeBirlestir(e)} yönleri ${M ? 'eşit' : 'birbirine yakın'} puan aldı; hiçbiri diğerlerinden öne çıkmadı.`; }
        else if (b.length > 3) { const d = SAYI_YAZI[b.length] ?? String(b.length); P = `${trUpper(d)} farklı yön ilgini çekiyor.`; t = `Cevapların ${d} farklı yönde ${M ? 'eşit' : 'benzer'} ölçüde toplandı; hiçbiri diğerlerinden öne çıkmadı.`; }
        else { P = 'İlgilerin geniş; henüz tek bir yönde belirginleşmedi.'; t = 'Hiçbir yön diğerlerinden belirgin biçimde öne çıkmadı.'; }
        F = [t, 'Bu bir eksiklik değil, bu yaşta yaygın bir durum: farklı etkinlikleri denemek ilgilerini netleştirir.', j, N].filter(Boolean).join(' ');
      }
      return { soruSayisi: sorular.length, yanitSayisi: m, gecilenSayisi: C, tamam: C === 0, boyutlar: _, oneCikanlar: w, baslik: P, aciklama: F, kanitlar: E };
    }

    // ---- Alan -> meslek önerisi ----
    const altaDahil = (m, alanId) => m.ilgiKategoriIds.includes(alanId) && m.katalogDurumu !== 'taslak';
    /** Ücretsiz özet: en yüksek 2 alan + 3 örnek meslek (alan başına sabit örnek listeleri, dönüşümlü). */
    function ucretsizOzet(genel, hedefMeslekler = []) {
      let alanlar = genel && !genel.hasInsufficientSignal ? [...genel.scores].filter((e) => e.normalizedScore > 0).sort((a, b) => b.normalizedScore - a.normalizedScore).flatMap((e) => { const t = ALANLAR.find((a) => a.id === e.categoryId); return t ? [t] : []; }).slice(0, 2) : [];
      const o = [], ekle = (id, ad) => { if (o.length < 3 && !o.some((x) => x.id === id)) o.push({ id, ad }); };
      for (const m of hedefMeslekler) ekle(m.id, m.ad);
      const c = alanlar.map((a) => (ICERIK.alanlar.find((x) => x.id === a.id).ornek_meslek_idleri || []).map((id) => meslekById.get(id)).filter((m) => m && altaDahil(m, a.id)));
      for (let e = 0; o.length < 3 && c.some((t) => e < t.length); e++) for (const t of c) if (t[e]) ekle(t[e].id, t[e].ad);
      return { alanlar: alanlar.map((a) => ({ id: a.id, ad: a.ad, aciklama: a.aciklama })), meslekler: o };
    }
    /** Tam rapor: bir alandaki tüm meslekler (taslaklar hariç), Türkçe alfabetik (puanlanmaz). */
    function alanMeslekleri(alanId) { return MESLEKLER.filter((m) => altaDahil(m, alanId)).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')); }

    // ---- Meslek keşfi (4 soru) ----
    const kategoriById = new Map(KESIF.kategoriler.map((k) => [k.soruKategoriId, k]));
    const secenekSec = (soru, cevaplar) => { const n = cevaplar.find((x) => x.questionId === soru.id); return !n || n.optionId === UNDECIDED ? null : soru.secenekler.some((s) => s.id === n.optionId) ? n.optionId : null; };
    const bar5 = (e) => 1 + (4 * Math.min(100, Math.max(0, e))) / 100;
    const barBenzer = (e, t) => 5 - Math.abs(bar5(e) - bar5(t));
    /** Çubuk (slider) uyumu: kullanıcı değerleri vs meslek boyutProfili (0..100). */
    function cubukUyumu(kullanici, profil) {
      if (!kullanici || !profil) return null; const n = [];
      for (const [r, i] of Object.entries(kullanici)) { const e = profil[r]; if (typeof i === 'number' && typeof e === 'number') n.push(barBenzer(i, e)); }
      return n.length === 0 ? null : Math.round((n.reduce((a, b) => a + b, 0) / n.length / 5) * 100);
    }
    function tanimaMeslekEtkisi(e, t) { let n = 0, r = 0; for (const [i, a] of Object.entries(e)) { const x = t[i]; if (x !== undefined) { n += a * ((x - 50) / 50); r += Math.abs(a); } } return r === 0 ? null : Math.max(-1, Math.min(1, n / r)); }
    /** Tanışma cevapları ile meslek boyut profili uyumu (0..100) ya da null. */
    function tanimaUyumu(tanima, profil) {
      if (!tanima || !profil) return null; let n = 0, r = 0, i = 0;
      for (const a of K_IDLERI) { const o = tanima[a]; if (!o) continue; const s = tanimaMeslekEtkisi(K_CUBUK[a], profil); if (s !== null) { n += 1; r += Math.abs(s); i += o === 'a' ? s : o === 'b' ? -s : 0; } }
      return n < TANIMA_MIN_SORU || r < TANIMA_MIN_TOPLAM_ETKI ? null : Math.round(50 + (50 * i) / r);
    }
    /** Bir mesleğin keşif yüzdesi. kategori: meslek_kesfi.kategoriler[i]; r: kategori.meslekler[j] (puanlar). */
    /** kesif.I: 15 Aralık 2026'dan beri 4 sorunun bir kısmı yanıtlanmadıysa "ön puan" hesaplanır (24 Aralık'ta aynı). */
    function meslekUyumu(kategori, r, cevaplar, tanima, cubuklar) {
      const { enYuksekToplam: s, yuzdeAdimi: c } = KESIF.puanlama;
      const l0 = kategori.sorular.length; let u0 = 0, d = 0;
      for (const q of kategori.sorular) { const e = secenekSec(q, cevaplar), n = e === null ? undefined : r.puanlar[q.id]?.[e]; if (n !== undefined) { u0 += n; d += 1; } }
      const f0 = d === l0;
      const p0 = d === 0 ? undefined : Math.round(((u0 / ((s / l0) * d)) * 100) / c) * c;
      const bp = meslekById.get(r.meslekId)?.boyutProfili;
      const h = tanimaUyumu(tanima, bp), g = cubukUyumu(cubuklar, bp); let m;
      if (f0) {
        if (g !== null) { const e = [{ deger: p0, pay: KESIF_AG_TEST }, ...(h === null ? [] : [{ deger: h, pay: KESIF_AG_TANIMA }]), { deger: g, pay: KESIF_AG_CUBUK }]; const t = e.reduce((a, b) => a + b.pay, 0); m = Math.round(e.reduce((a, b) => a + b.deger * b.pay, 0) / t); }
        else m = h === null ? p0 : Math.round(p0 * 0.6 + h * 0.4);
      } else {
        const e = d / l0;
        const t = [...(p0 === undefined ? [] : [{ deger: p0, pay: (g === null ? 0.6 : KESIF_AG_TEST) * e }]), ...(h === null ? [] : [{ deger: h, pay: g === null ? 0.4 : KESIF_AG_TANIMA }]), ...(g === null ? [] : [{ deger: g, pay: KESIF_AG_CUBUK }])];
        const n = t.reduce((a, b) => a + b.pay, 0);
        m = n > 0 ? Math.round(t.reduce((a, b) => a + b.deger * b.pay, 0) / n) : null;
        if (m === null) return { meslekId: r.meslekId, hamPuan: null, yuzde: null };
      }
      return { meslekId: r.meslekId, hamPuan: f0 ? u0 : null, yuzde: m, testYuzdesi: p0, tanimaUyumu: h, cubukUyumu: g, ...(f0 ? {} : { cevapSayisi: d }) };
    }
    /** 4 soruluk meslek keşfi sonucu: hedef meslek + aynı kategorideki diğer meslekler (yüzdeye göre). */
    function meslekKesfiSonucu(soruKategoriId, hedefMeslekId, cevaplar, tanima, cubuklar) {
      const k = kategoriById.get(soruKategoriId); if (!k) return null;
      const c = k.sorular.map((q) => ({ soru: q, secenekId: secenekSec(q, cevaplar) }));
      const h = k.meslekler.filter((e) => { const t = meslekById.get(e.meslekId); return t !== undefined && t.katalogDurumu !== 'taslak'; }).map((e) => meslekUyumu(k, e, cevaplar, tanima, cubuklar));
      const hedef = h.find((e) => e.meslekId === hedefMeslekId) ?? null;
      const tamam = c.every((e) => e.secenekId !== null);
      const dolayli = c.filter((e) => e.secenekId !== null && e.secenekId === e.soru.dolayliSecenekId).length;
      const kayit = k.meslekler.find((e) => e.meslekId === hedefMeslekId);
      return { hedef, digerleri: h.filter((e) => e.meslekId !== hedefMeslekId).sort((a, b) => (b.yuzde ?? -1) - (a.yuzde ?? -1)), tamam,
        cevaplananSayisi: c.filter((e) => e.secenekId !== null).length, soruSayisi: k.sorular.length,
        secilenCevaplar: c.flatMap(({ secenekId: t, soru: q }) => { const n = q.secenekler.find((x) => x.id === t)?.text; return n ? [n] : []; }),
        cevapPuanlari: c.flatMap(({ soru: q, secenekId: t }) => { const n = q.secenekler.find((x) => x.id === t)?.text; const r = t === null ? undefined : kayit?.puanlar[q.id]?.[t]; const i = q.secenekler.find((x) => x.id === t)?.iliskili ?? false; return n && r !== undefined ? [{ metin: n, puan: r, alanlaIlgili: i }] : []; }),
        kararsizSayisi: k.sorular.filter((q) => cevaplar.some((e) => e.questionId === q.id && e.optionId === UNDECIDED)).length, dolayliSecimSayisi: dolayli, farkliTercihNotu: tamam && dolayli >= 2, uyumluNotu: tamam && hedef?.yuzde != null && hedef.yuzde >= 70 };
    }
    /** Yüzde -> kademe etiketi (k()). 5 üzerinden puan: >=4 uyumlu, 3 orta, aksi uyumsuz. */
    /** kesif.A: 5 üzerinden puan. 15 Aralık 2026'dan beri: >=4 uyumlu; alanla ilgili seçenekte 3 de uyumlu; >=2 orta; aksi 'az'. */
    const puanKademesi = (e, alanlaIlgili) => (e >= 4 ? 'uyumlu' : alanlaIlgili ? (e >= 3 ? 'uyumlu' : 'orta') : e >= 2 ? 'orta' : 'az');

    return { sabitler: { UNDECIDED, OLCEK_EN_YUKSEK, GOREV_SAYISI, ADAY_SAYISI, GOREV_SECIM_AGIRLIGI, ALAN_ESIGI_PUAN, MIN_YUZDE_ESIK, GENEL_SORU_SAYISI },
      karistir, cubukYonleri, olcekSorusu, gorevSorusu, genelCozum: genelCozumDogru, genelPuanlari, genelTercihleri, genelSonuc, adaylariSec: adaylar_,
      tanimaListesi, tanimaProfili, tamProfil, profilKademe, ilgiYonleriOzeti, ucretsizOzet, alanMeslekleri,
      cubukUyumu, tanimaUyumu, meslekUyumu, meslekKesfiSonucu, puanKademesi, HAVUZ };
  }

  const API = { olustur, karistir, cubukYonleri };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Puanlama = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
