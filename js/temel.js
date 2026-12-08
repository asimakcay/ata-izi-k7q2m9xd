/* Ata İzi · Atayurt — temel katman
 * Depolama adaptörü, veri yükleyici, DOM yardımcıları, ikonlar, oturum, Atabot asistanı, geçiş sahnesi.
 * Kullanıcı girdisi her zaman textContent ile basılır (innerHTML yalnızca sabit SVG ikonlarında kullanılır).
 */
(function () {
  'use strict';
  const MI = (window.MI = window.MI || {});
  const ONEK = 'atayurt-mi:';
  /* Uygulama adı: js/ayar.js (window.ATA_AYAR) — tek kaynak */
  const AYAR = window.ATA_AYAR || { adBas: 'Ata', adVurgu: 'İzi', ad: 'Ata İzi', okul: 'Eskişehir Özel Atayurt Ortaokulu', maskot: 'Atabot' };
  MI.AD = AYAR.ad; MI.AD_BAS = AYAR.adBas; MI.AD_VURGU = AYAR.adVurgu; MI.OKUL = AYAR.okul; MI.MASKOT = AYAR.maskot;
  const TOKEN = '{{AD}}';
  const islenmis = new WeakSet();
  /* Veri dosyalarındaki {{AD}} yer tutucusunu uygulama adıyla doldurur (yerinde) */
  function tokenCoz(v) {
    if (typeof v === 'string') return v.includes(TOKEN) ? v.split(TOKEN).join(MI.AD) : v;
    if (!v || typeof v !== 'object' || islenmis.has(v)) return v;
    islenmis.add(v);
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = tokenCoz(v[i]); }
    else for (const k of Object.keys(v)) v[k] = tokenCoz(v[k]);
    return v;
  }
  MI.tokenCoz = tokenCoz;

  /* ======================= Depolama adaptörü ======================= */
  const Depo = (() => {
    let tur = 'bellek';
    const onbellek = new Map();
    let ws = null;

    const degerCoz = (r) => (r && typeof r === 'object' && 'value' in r ? r.value : r);

    async function baslat() {
      // 1) window.storage (varsa; çoğunlukla async API)
      try {
        if (window.storage && typeof window.storage.get === 'function' && typeof window.storage.set === 'function') {
          ws = window.storage;
          let anahtarlar = [];
          if (typeof ws.list === 'function') {
            const l = await ws.list(ONEK);
            const dizi = Array.isArray(l) ? l : (l && (l.keys || l.items)) || [];
            anahtarlar = dizi.map((x) => (typeof x === 'string' ? x : x && (x.key || x.name))).filter(Boolean);
          }
          for (const k of anahtarlar) {
            try { const v = degerCoz(await ws.get(k)); if (v != null) onbellek.set(k, String(v)); } catch (_) { /* sessiz */ }
          }
          tur = 'window.storage';
          return tur;
        }
      } catch (_) { ws = null; }
      // 2) localStorage
      try {
        const t = ONEK + '__deneme';
        window.localStorage.setItem(t, '1');
        window.localStorage.removeItem(t);
        tur = 'localStorage';
        return tur;
      } catch (_) { /* sessiz */ }
      // 3) bellek
      tur = 'bellek';
      return tur;
    }

    function hamAl(k) {
      if (tur === 'localStorage') { try { return window.localStorage.getItem(k); } catch (_) { return onbellek.get(k) ?? null; } }
      return onbellek.has(k) ? onbellek.get(k) : null;
    }
    function hamYaz(k, v) {
      onbellek.set(k, v);
      if (tur === 'localStorage') { try { window.localStorage.setItem(k, v); } catch (_) { tur = 'bellek'; rozetGuncelle(); } }
      else if (tur === 'window.storage' && ws) { try { const p = ws.set(k, v); if (p && p.catch) p.catch(() => {}); } catch (_) { /* sessiz */ } }
    }
    function hamSil(k) {
      onbellek.delete(k);
      if (tur === 'localStorage') { try { window.localStorage.removeItem(k); } catch (_) { /* sessiz */ } }
      else if (tur === 'window.storage' && ws) { try { const f = ws.delete || ws.remove; if (f) { const p = f.call(ws, k); if (p && p.catch) p.catch(() => {}); } } catch (_) { /* sessiz */ } }
    }
    function anahtarlar() {
      const s = new Set(onbellek.keys());
      if (tur === 'localStorage') { try { for (let i = 0; i < window.localStorage.length; i++) s.add(window.localStorage.key(i)); } catch (_) { /* sessiz */ } }
      return [...s].filter((k) => k && k.startsWith(ONEK)).map((k) => k.slice(ONEK.length));
    }

    return {
      baslat,
      tur: () => tur,
      kalici: () => tur !== 'bellek',
      al(k, varsayilan = null) { const v = hamAl(ONEK + k); if (v == null) return varsayilan; try { return JSON.parse(v); } catch (_) { return varsayilan; } },
      yaz(k, v) { try { hamYaz(ONEK + k, JSON.stringify(v)); } catch (_) { /* sessiz */ } },
      sil(k) { hamSil(ONEK + k); },
      anahtarlar,
      metinAl(k) { return hamAl(ONEK + k); },
      metinYaz(k, v) { hamYaz(ONEK + k, String(v)); },
    };
  })();
  MI.Depo = Depo;

  function rozetGuncelle() {
    const r = document.getElementById('depo-rozet');
    if (!r) return;
    r.textContent = Depo.kalici() ? '💾 Bu cihazda kaydediliyor' : '⚠️ Kalıcı kayıt yok — sonucu dosyaya kaydet';
    r.classList.toggle('uyari', !Depo.kalici());
  }
  MI.rozetGuncelle = rozetGuncelle;

  /* ======================= Veri yükleyici ======================= */
  const Veri = (() => {
    const bekleyen = new Map();
    const scriptYukle = (src) => new Promise((coz) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => coz(true);
      s.onerror = () => { s.remove(); coz(false); };
      document.head.appendChild(s);
    });
    async function yukle(yol, istegeBagli = false) { return tokenCoz(await yukleHam(yol, istegeBagli)); }
    async function yukleHam(yol, istegeBagli = false) {
      if (location.protocol === 'file:' && window.VERI && window.VERI[yol] !== undefined) return window.VERI[yol];
      if (bekleyen.has(yol)) return bekleyen.get(yol);
      const is = (async () => {
        if (location.protocol === 'file:') {
          // build.py: veri/x.json -> veri/js/x.js  (window.VERI["veri/x.json"] = …)
          const js = yol.replace(/^veri\//, 'veri/js/').replace(/\.json$/, '.js');
          await scriptYukle(js);
          if (window.VERI && window.VERI[yol] !== undefined) return window.VERI[yol];
          if (istegeBagli) return null;
          throw new Error('Veri yüklenemedi: ' + yol + ' (file:// ile açtıysan önce build.py çalıştır ya da yerel sunucu kullan)');
        }
        try {
          const r = await fetch(yol, { cache: 'no-cache', credentials: 'same-origin' });
          if (!r.ok) { if (istegeBagli) return null; throw new Error('Veri yüklenemedi: ' + yol + ' (' + r.status + ')'); }
          return await r.json();
        } catch (e) {
          if (istegeBagli) return null;
          throw e;
        }
      })();
      bekleyen.set(yol, is);
      try { return await is; } catch (e) { bekleyen.delete(yol); throw e; }
    }
    async function metin(yol) {
      if (location.protocol === 'file:') {
        // build.py: okul/ogrenciler.csv -> veri/js/okul/ogrenciler.csv.js  (window.VERI_METIN["okul/ogrenciler.csv"] = "…")
        if (!(window.VERI_METIN && window.VERI_METIN[yol] !== undefined)) await scriptYukle('veri/js/' + yol + '.js');
        return (window.VERI_METIN && window.VERI_METIN[yol]) || null;
      }
      try { const r = await fetch(yol, { cache: 'no-cache' }); return r.ok ? await r.text() : null; } catch (_) { return null; }
    }
    return { yukle, metin };
  })();
  MI.Veri = Veri;

  /* ======================= DOM yardımcıları ======================= */
  function el(etiket, ozellik, ...cocuklar) {
    const d = document.createElement(etiket);
    if (ozellik) {
      for (const [k, v] of Object.entries(ozellik)) {
        if (v == null || v === false) continue;
        if (k === 'class') d.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(d.style, v);
        else if (k === 'css') for (const [ck, cv] of Object.entries(v)) d.style.setProperty(ck, cv);
        else if (k === 'dataset') Object.assign(d.dataset, v);
        else if (k.startsWith('on') && typeof v === 'function') d.addEventListener(k.slice(2), v);
        else if (k === 'text') d.textContent = v;
        else if (v === true) d.setAttribute(k, '');
        else d.setAttribute(k, String(v));
      }
    }
    ekle(d, cocuklar);
    return d;
  }
  function ekle(d, cocuklar) {
    for (const c of cocuklar) {
      if (c == null || c === false) continue;
      if (Array.isArray(c)) ekle(d, c);
      else if (c instanceof Node) d.appendChild(c);
      else d.appendChild(document.createTextNode(String(c)));
    }
    return d;
  }
  MI.el = el;
  /* append/prepend: null/false öğeleri atla, dizileri düzleştir ("null" yazısı basılmasın) */
  for (const ad of ['append', 'prepend']) {
    const asil = Element.prototype[ad];
    Element.prototype[ad] = function (...ogeler) { return asil.apply(this, ogeler.flat(Infinity).filter((x) => x != null && x !== false)); };
  }
  MI.temizle = (d) => { while (d.firstChild) d.removeChild(d.firstChild); return d; };

  /* Türkçe normalizasyon (arama için) */
  const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', é: 'e' };
  MI.normal = (s) => String(s || '')
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîûé]/g, (h) => HARF[h])
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  MI.ilkBuyuk = (s) => (s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : '');
  MI.sayiTr = (n, basamak = 1) => (n == null || isNaN(n) ? '' : Number(n).toLocaleString('tr-TR', { maximumFractionDigits: basamak }));
  MI.tarihTr = (t) => { try { return new Date(t).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }); } catch (_) { return String(t); } };
  MI.ozet = (h) => { let x = 2166136261; const s = String(h); for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };

  /* Görsel yolu: JSON'daki "/meslek-fotograflari/x.jpg" ya da tam URL -> "assets/…" */
  MI.gorsel = (yol) => {
    if (!yol) return null;
    if (typeof yol === 'object') return MI.gorsel(yol.yerel || yol.url || yol.src);
    let y = String(yol);
    if (y.startsWith('assets/')) return y;
    y = y.replace(/^https?:\/\/[^/]+/, '');
    if (y.startsWith('/assets/')) return y.slice(1);
    return 'assets' + (y.startsWith('/') ? '' : '/') + y;
  };
  /* Kırık görselde yedek göster */
  MI.resim = (src, alt, sinif, yedek) => {
    const i = el('img', { src: src || '', alt: alt || '', loading: 'lazy', decoding: 'async', class: sinif || '' });
    let denendi = false;
    i.addEventListener('error', () => {
      if (!denendi && yedek) { denendi = true; i.src = yedek; return; }
      i.classList.add('kirik');
      i.removeAttribute('src');
    });
    if (!src) { if (yedek) i.src = yedek; else i.classList.add('kirik'); }
    return i;
  };

  /* SHA-256 (crypto.subtle yoksa JS yedeği) */
  function sha256Yedek(ascii) {
    const r = (v, a) => (v >>> a) | (v << (32 - a));
    const K = [], H = [];
    let p = 2, n = 0;
    const asal = (x) => { for (let i = 2; i * i <= x; i++) if (x % i === 0) return false; return true; };
    while (n < 64) { if (asal(p)) { if (n < 8) H[n] = (Math.pow(p, 1 / 2) * 4294967296) | 0; K[n++] = (Math.pow(p, 1 / 3) * 4294967296) | 0; } p++; }
    const bayt = Array.from(new TextEncoder().encode(ascii));
    const bitUz = bayt.length * 8;
    bayt.push(0x80);
    while ((bayt.length % 64) !== 56) bayt.push(0);
    for (let i = 7; i >= 0; i--) bayt.push(i > 3 ? 0 : (bitUz >>> (i * 8)) & 255);
    const h = H.slice(0, 8);
    for (let j = 0; j < bayt.length; j += 64) {
      const w = [];
      for (let i = 0; i < 16; i++) w[i] = (bayt[j + i * 4] << 24) | (bayt[j + i * 4 + 1] << 16) | (bayt[j + i * 4 + 2] << 8) | bayt[j + i * 4 + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  MI.sha256 = async (metin) => {
    try {
      if (window.crypto && crypto.subtle) {
        const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(metin));
        return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) { /* yedeğe geç */ }
    return sha256Yedek(metin);
  };
  /* PIN hash kuralı: SHA-256("<ogrenciNo>:<PIN>") (rehber için "rehber:<PIN>") */
  MI.pinHash = (no, pin) => MI.sha256(String(no).trim() + ':' + String(pin).trim());

  /* Dosya indirme */
  MI.indir = (adi, icerik, tur = 'application/json') => {
    const b = new Blob([icerik], { type: tur + ';charset=utf-8' });
    const u = URL.createObjectURL(b);
    const a = el('a', { href: u, download: adi });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  };
  MI.dosyaOku = (dosya) => new Promise((coz, red) => { const r = new FileReader(); r.onload = () => coz(String(r.result)); r.onerror = red; r.readAsText(dosya, 'utf-8'); });

  /* ======================= Alan renkleri (Tailwind paleti) ======================= */
  const PALET = {
    sky: ['#f0f9ff', '#e0f2fe', '#bae6fd', '#0ea5e9', '#0284c7', '#075985'],
    amber: ['#fffbeb', '#fef3c7', '#fde68a', '#f59e0b', '#d97706', '#92400e'],
    orange: ['#fff7ed', '#ffedd5', '#fed7aa', '#f97316', '#ea580c', '#9a3412'],
    rose: ['#fff1f2', '#ffe4e6', '#fecdd3', '#f43f5e', '#e11d48', '#9f1239'],
    indigo: ['#eef2ff', '#e0e7ff', '#c7d2fe', '#6366f1', '#4f46e5', '#3730a3'],
    fuchsia: ['#fdf4ff', '#fae8ff', '#f5d0fe', '#d946ef', '#c026d3', '#86198f'],
    pink: ['#fdf2f8', '#fce7f3', '#fbcfe8', '#ec4899', '#db2777', '#9d174d'],
    cyan: ['#ecfeff', '#cffafe', '#a5f3fc', '#06b6d4', '#0891b2', '#155e75'],
    blue: ['#eff6ff', '#dbeafe', '#bfdbfe', '#3b82f6', '#2563eb', '#1e40af'],
    teal: ['#f0fdfa', '#ccfbf1', '#99f6e4', '#14b8a6', '#0d9488', '#115e59'],
    emerald: ['#ecfdf5', '#d1fae5', '#a7f3d0', '#10b981', '#059669', '#065f46'],
    lime: ['#f7fee7', '#ecfccb', '#d9f99d', '#84cc16', '#65a30d', '#3f6212'],
    yellow: ['#fefce8', '#fef9c3', '#fef08a', '#eab308', '#ca8a04', '#854d0e'],
    violet: ['#f5f3ff', '#ede9fe', '#ddd6fe', '#8b5cf6', '#7c3aed', '#5b21b6'],
    red: ['#fef2f2', '#fee2e2', '#fecaca', '#ef4444', '#dc2626', '#991b1b'],
    slate: ['#f8fafc', '#f1f5f9', '#e2e8f0', '#64748b', '#475569', '#1e293b'],
  };
  MI.renkCss = (renk) => {
    const p = PALET[renk] || PALET.slate;
    return { '--r50': p[0], '--r100': p[1], '--r200': p[2], '--r500': p[3], '--r600': p[4], '--r800': p[5] };
  };
  MI.LISE_RENK = { 'anadolu-lisesi': 'orange', 'fen-lisesi': 'sky', 'sosyal-bilimler-lisesi': 'cyan', mtal: 'violet', cpal: 'indigo', mesem: 'amber', 'spor-lisesi': 'red', 'guzel-sanatlar-lisesi': 'fuchsia', 'imam-hatip-lisesi': 'emerald' };

  /* ======================= İkonlar (sabit SVG; 24'lük viewBox, çizgi) ======================= */
  const IK = {
    laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    building: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3"/>',
    'heart-pulse': '<path d="M19.5 12.6 12 20l-7.5-7.4A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 7.5 6Z"/><path d="M3.5 12h4l1.5-3 3 6 1.5-3h3"/>',
    'graduation-cap': '<path d="m2 9 10-5 10 5-10 5Z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.7-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/>',
    newspaper: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2Z"/><path d="M17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>',
    scale: '<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0ZM19 7l-3 7a3 3 0 0 0 6 0Z"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15Z"/><path d="M5 19 13 11"/>',
    utensils: '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 4-3 7h3v11"/>',
    suitcase: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M9 11v5M15 11v5"/>',
    plane: '<path d="M10.5 3.5c.8-.8 2.2-.8 3 0s.8 2.2 0 3L11 9l2 9-2 2-3.5-7L4 16.5V19l-1.5 1.5L1 17l-3.5-1.5" transform="translate(4 0)"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/>',
    sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5 13.8 11.3 12 16l-1.8-4.7L5.5 9.5l4.7-1.8Z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8Z"/>',
    'ok-sag': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'ok-sol': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    zar: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>',
    tik: '<path d="m5 12 5 5 9-10"/>',
    carpi: '<path d="M6 6l12 12M18 6 6 18"/>',
    yazici: '<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7"/>',
    indir: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    yukle: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
    kullanici: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    kilit: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    ev: '<path d="M3 11 12 4l9 7M5 10v10h14V10"/>',
    okul: '<path d="M3 10 12 5l9 5-9 5Z"/><path d="M7 12v5h10v-5"/>',
    takvim: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    para: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    robot: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6"/>',
    hedef: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    yol: '<path d="M6 21c0-6 12-6 12-12M6 3v4M18 17v4"/><circle cx="6" cy="9" r="2"/><circle cx="18" cy="15" r="2"/>',
    soru: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
    fotograf: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>',
    yenile: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v3.5h3.5M4 13a8 8 0 0 0 14.6 4.5M20 20v-3.5h-3.5"/>',
    cop: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
    kalem: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
    goz: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    grafik: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  };
  MI.ikon = (ad, sinif) => {
    const s = el('span', { class: 'ikon ' + (sinif || ''), 'aria-hidden': 'true' });
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + (IK[ad] || IK.sparkles) + '</svg>';
    return s;
  };

  /* ======================= Durum ve oturum ======================= */
  MI.durum = { icerik: null, meslekler: [], meslekById: new Map(), alanlar: [], alanById: new Map(), P: null, kesifKategoriById: new Map() };

  const Oturum = {
    kullanici() { return Depo.al('kullanici', null); },
    kullaniciYaz(k) { if (k) Depo.yaz('kullanici', k); else Depo.sil('kullanici'); },
    aktifId() { return Depo.al('aktif', null); },
    al(id) { return id ? Depo.al('oturum:' + id, null) : null; },
    aktif() { return this.al(this.aktifId()); },
    kaydet(o) { o.guncelleme = Date.now(); Depo.yaz('oturum:' + o.id, o); Depo.yaz('aktif', o.id); return o; },
    yeni() {
      const k = this.kullanici() || { misafir: true };
      const no = k.no ? String(k.no).replace(/[^\w-]/g, '') : 'misafir';
      const o = {
        id: no + '-' + Date.now(),
        surum: 1,
        baslangic: Date.now(),
        ogrenci: { no: k.no || null, ad: k.ad || '', sinif: k.sinif || '', sube: k.sube || '', kademe: k.kademe || (k.sinif && Number(k.sinif) >= 5 && Number(k.sinif) <= 8 ? 'ortaokul' : ''), sehir: 'Eskişehir', misafir: !!k.misafir },
        form: { adim: 0 },
        hedef: null,
        tanima: {},
        tanimaAdim: 0,
        cevaplar: [],
        kesifler: {},
        asama: 'form',
        tamamlandi: false,
      };
      return this.kaydet(o);
    },
    aktifVeyaYeni() { return this.aktif() || this.yeni(); },
    havuz(o) { return o && o.ogrenci && (o.ogrenci.kademe === 'lise' || o.ogrenci.kademe === 'mezun') ? 'lise' : 'ortaokul'; },
  };
  MI.Oturum = Oturum;

  /* ======================= Katman (modal) ======================= */
  MI.modal = (baslik, icerik, { genis = false } = {}) => {
    const kok = document.getElementById('katman-kok');
    const onceki = document.activeElement;
    const kapat = () => { perde.remove(); document.removeEventListener('keydown', tus); if (onceki && onceki.focus) onceki.focus(); };
    const tus = (e) => { if (e.key === 'Escape') kapat(); };
    const kapatDugme = el('button', { class: 'modal-kapat', type: 'button', 'aria-label': 'Kapat', onclick: kapat }, MI.ikon('carpi'));
    const kutu = el('div', { class: 'modal' + (genis ? ' genis' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': baslik },
      el('div', { class: 'modal-ust' }, el('h2', { class: 'modal-baslik' }, baslik), kapatDugme),
      el('div', { class: 'modal-govde' }, icerik));
    const perde = el('div', { class: 'perde', onclick: (e) => { if (e.target === perde) kapat(); } }, kutu);
    kok.appendChild(perde);
    document.addEventListener('keydown', tus);
    kapatDugme.focus();
    return kapat;
  };
  MI.bildirim = (metin, sure = 2600) => {
    const b = el('div', { class: 'bildirim', role: 'status' }, metin);
    document.body.appendChild(b);
    requestAnimationFrame(() => b.classList.add('gorunur'));
    setTimeout(() => { b.classList.remove('gorunur'); setTimeout(() => b.remove(), 400); }, sure);
  };

  /* ======================= Geçiş sahnesi ======================= */
  MI.azHareket = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  MI.gecisSahnesi = (baslik, bitis, { sure = 2100 } = {}) => new Promise((coz) => {
    const az = MI.azHareket();
    const bas = el('h2', { class: 'gecis-baslik' }, baslik);
    const cizgi = el('div', { class: 'gecis-cizgi' }, el('span'));
    const zaman = el('ol', { class: 'gecis-zaman', 'aria-hidden': 'true' },
      ['Ortaokul', 'Lise', 'Üniversite', 'Meslek'].map((t, i) => el('li', { css: { '--i': i } }, el('span', { class: 'gecis-nokta' }), t)));
    const baykus = el('div', { class: 'gecis-baykus' }, MI.Baykus ? MI.Baykus.kucukGorsel('kutlama') : null);
    const sahne = el('div', { class: 'gecis-sahne', role: 'status', 'aria-live': 'polite' }, el('div', { class: 'gecis-ic' }, baykus, bas, cizgi, zaman));
    document.body.appendChild(sahne);
    const t1 = az ? 300 : sure;
    setTimeout(() => {
      bas.textContent = bitis;
      sahne.classList.add('hazir');
      setTimeout(() => { sahne.classList.add('cikis'); setTimeout(() => { sahne.remove(); coz(); }, az ? 50 : 380); }, az ? 350 : 800);
    }, t1);
  });

  /* ======================= Atabot asistanı ======================= */
  const Baykus = (() => {
    const POZLAR = ['selam', 'dusunuyor', 'merak', 'kutlama', 'sunum', 'destek'];
    let pozVerisi = null;
    let kok, balon, balonMetin, govde, pozAd = 'selam';
    let ipuclari = [], ipucuSira = 0, zamanlayicilar = [];
    let katmanlar = [], animId = null, imlec = { x: 0, y: 0 };

    const kucuk = () => Depo.al('asistanKucuk', false);
    const kapali = () => Depo.al('asistanKapatildi', false);

    /* Resim dosyaları yüklenemezse çizilen yedek Atabot (sade SVG) */
    const SVG_BAYKUS = '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<line x1="60" y1="6" x2="60" y2="20" stroke="#0033cc" stroke-width="3"/><circle cx="60" cy="6" r="5" fill="#0033cc"/>' +
      '<rect x="24" y="18" width="72" height="52" rx="24" fill="#f4f6fb" stroke="#0c1d3d" stroke-width="3"/>' +
      '<rect x="32" y="28" width="56" height="32" rx="14" fill="#0c1d3d"/>' +
      '<circle class="bk-iris" cx="48" cy="44" r="6" fill="#7be8ff"/><circle class="bk-iris" cx="72" cy="44" r="6" fill="#7be8ff"/>' +
      '<path d="M52 53q8 6 16 0" stroke="#7be8ff" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
      '<path d="M34 74h52v14q0 12-26 22Q34 100 34 88Z" fill="#0033cc" stroke="#0c1d3d" stroke-width="3"/>' +
      '<path d="M86 74v14q0 12-26 22L34 80V74Z" fill="#e11" opacity="0"/>' +
      '<path d="M60 110Q34 100 34 88V74h52L34 100Z" fill="#ee1111"/>' +
      '<text x="60" y="97" text-anchor="middle" font-family="serif" font-weight="700" font-size="26" fill="#fff">A</text></svg>';

    function svgGorsel() { const s = el('span', { class: 'baykus-svg' }); s.innerHTML = SVG_BAYKUS; return s; }

    function kucukGorsel(poz) {
      const k = el('span', { class: 'baykus-mini' });
      const img = MI.resim('assets/maskot/pozlar/' + (poz || 'selam') + '-govde.webp', '', 'baykus-mini-img', 'assets/maskot/pozlar/avatar.webp');
      img.addEventListener('error', () => { if (img.classList.contains('kirik')) { img.remove(); k.appendChild(svgGorsel()); } });
      k.appendChild(img);
      return k;
    }

    /* maskot-pozlari.json esnek okuma: {pozlar:{ad:{katmanlar:[{dosya|src,x,y,genislik|w,yukseklik|h,tur|tip,genlik,hiz,yon}]}}} */
    function pozKatmanlari(ad) {
      if (!pozVerisi) return null;
      const kaynak = pozVerisi.pozlar || pozVerisi;
      const p = Array.isArray(kaynak) ? kaynak.find((x) => x && (x.id === ad || x.ad === ad)) : kaynak[ad];
      if (!p) return null;
      const liste = p.katmanlar || p.layers || null;
      if (!Array.isArray(liste) || !liste.length) return null;
      return { liste, genislik: p.genislik || p.width || pozVerisi.genislik || 200, yukseklik: p.yukseklik || p.height || pozVerisi.yukseklik || 200 };
    }

    function govdeKur(ad) {
      pozAd = POZLAR.includes(ad) ? ad : 'selam';
      MI.temizle(govde);
      katmanlar = [];
      const k = pozKatmanlari(pozAd);
      if (k) {
        const sahne = el('span', { class: 'baykus-katmanli', css: { '--en': String(k.genislik), '--boy': String(k.yukseklik) } });
        for (const L of k.liste) {
          const dosya = L.dosya || L.src || L.gorsel || L.url;
          if (!dosya) continue;
          const src = /^(assets\/|https?:)/.test(dosya) ? MI.gorsel(dosya) : 'assets/maskot/pozlar/' + String(dosya).replace(/^.*\//, '');
          const tur = String(L.tur || L.tip || L.type || dosya);
          const img = el('img', { src, alt: '', class: 'baykus-katman', decoding: 'async',
            style: { left: ((L.x || 0) / k.genislik) * 100 + '%', top: ((L.y || 0) / k.yukseklik) * 100 + '%', width: ((L.genislik || L.w || k.genislik) / k.genislik) * 100 + '%', height: ((L.yukseklik || L.h || k.yukseklik) / k.yukseklik) * 100 + '%', transformOrigin: L.pivot || L.merkez || '50% 20%' } });
          img.addEventListener('error', () => img.remove());
          sahne.appendChild(img);
          katmanlar.push({ img, tur: /kanat|wing/i.test(tur) ? 'kanat' : /iris|goz|eye/i.test(tur) ? 'iris' : 'govde', genlik: L.genlik ?? 8, hiz: L.hiz ?? 2.2, yon: L.yon ?? (/2|sag|right/i.test(tur) ? -1 : 1), menzil: L.menzil ?? 3 });
        }
        govde.appendChild(sahne);
      } else {
        const img = MI.resim('assets/maskot/pozlar/' + pozAd + '-govde.webp', '', 'baykus-govde-img');
        img.addEventListener('error', () => {
          if (img.dataset.yedek) { img.remove(); govde.appendChild(svgGorsel()); return; }
          img.dataset.yedek = '1'; img.src = 'assets/maskot/pozlar/avatar.webp';
        });
        govde.appendChild(img);
      }
      animBaslat();
    }

    function animBaslat() {
      if (animId) cancelAnimationFrame(animId);
      if (MI.azHareket()) return;
      const t0 = performance.now();
      const adim = (t) => {
        const s = (t - t0) / 1000;
        const kutu = govde.getBoundingClientRect();
        const cx = kutu.left + kutu.width / 2, cy = kutu.top + kutu.height / 3;
        const dx = Math.max(-1, Math.min(1, (imlec.x - cx) / 400)), dy = Math.max(-1, Math.min(1, (imlec.y - cy) / 400));
        if (katmanlar.length) {
          for (const k of katmanlar) {
            if (k.tur === 'kanat') k.img.style.transform = 'rotate(' + (Math.sin(s * k.hiz * Math.PI) * k.genlik * k.yon).toFixed(2) + 'deg)';
            else if (k.tur === 'iris') k.img.style.transform = 'translate(' + (dx * k.menzil).toFixed(2) + 'px,' + (dy * k.menzil).toFixed(2) + 'px)';
          }
        } else {
          const svg = govde.querySelector('.baykus-svg');
          if (svg) {
            svg.querySelectorAll('.bk-iris').forEach((i) => i.setAttribute('transform', 'translate(' + (dx * 4).toFixed(2) + ' ' + (dy * 3).toFixed(2) + ')'));
            const a = Math.sin(s * 2.2 * Math.PI) * 6;
            const sl = svg.querySelector('.bk-kanat-sol'), sg = svg.querySelector('.bk-kanat-sag');
            if (sl) sl.setAttribute('transform', 'rotate(' + a.toFixed(2) + ' 22 62)');
            if (sg) sg.setAttribute('transform', 'rotate(' + (-a).toFixed(2) + ' 98 62)');
          }
        }
        animId = requestAnimationFrame(adim);
      };
      animId = requestAnimationFrame(adim);
    }

    function soyle(metin, poz) {
      if (!kok || kapali()) return;
      zamanlayicilar.forEach(clearTimeout); zamanlayicilar = [];
      if (poz && poz !== pozAd) govdeKur(poz);
      if (kucuk()) return;
      balon.hidden = false;
      balon.classList.remove('gorunur');
      balonMetin.textContent = '';
      const gec = (MI.durum.icerik && MI.durum.icerik.baykus && MI.durum.icerik.baykus.konusma_gecikmeleri_ms) || [250, 900, 2200, 4200];
      zamanlayicilar.push(setTimeout(() => { balon.classList.add('gorunur'); balonMetin.textContent = metin; }, MI.azHareket() ? 0 : gec[0]));
    }

    function durumuUygula() {
      kok.classList.toggle('kucuk', !!kucuk());
      kok.classList.toggle('kapali', !!kapali());
      if (kucuk() || kapali()) balon.hidden = true;
    }

    function kur() {
      kok = document.getElementById('baykus-kok');
      if (!kok) return;
      MI.temizle(kok);
      balonMetin = el('p', { class: 'baykus-metin' });
      balon = el('div', { class: 'baykus-balon', hidden: true },
        balonMetin,
        el('button', { class: 'baykus-x', type: 'button', 'aria-label': 'Mesajı kapat', onclick: () => { balon.hidden = true; } }, MI.ikon('carpi')));
      govde = el('span', { class: 'baykus-govde' });
      const dugme = el('button', { class: 'baykus-dugme', type: 'button', 'aria-label': 'Atabot’a dokun: yeni bir ipucu versin', onclick: () => {
        if (kucuk()) { Depo.yaz('asistanKucuk', false); durumuUygula(); }
        ipucuVer();
      } }, govde);
      const kucult = el('button', { class: 'baykus-kucult', type: 'button', 'aria-label': 'Atabot’u küçült', title: 'Atabot’u küçült', onclick: () => { Depo.yaz('asistanKucuk', true); durumuUygula(); } }, '–');
      const kapat = el('button', { class: 'baykus-kapat', type: 'button', 'aria-label': 'Atabot’u kapat', title: 'Atabot’u kapat', onclick: () => { Depo.yaz('asistanKapatildi', true); durumuUygula(); } }, MI.ikon('carpi'));
      const geri = el('button', { class: 'baykus-geri', type: 'button', 'aria-label': 'Atabot asistanını geri çağır', onclick: () => { Depo.yaz('asistanKapatildi', false); Depo.yaz('asistanKucuk', false); durumuUygula(); ipucuVer(); } }, kucukGorsel('selam'));
      kok.append(balon, el('div', { class: 'baykus-govde-kap' }, dugme, kucult, kapat), geri);
      document.addEventListener('pointermove', (e) => { imlec = { x: e.clientX, y: e.clientY }; }, { passive: true });
      Veri.yukle('assets/maskot/maskot-pozlari.json', true).then((v) => { pozVerisi = v; govdeKur(pozAd); }).catch(() => govdeKur(pozAd));
      govdeKur('selam');
      durumuUygula();
    }

    function ipucuVer() {
      const liste = ipuclari.length ? ipuclari : GENEL_IPUCLARI;
      const m = liste[ipucuSira % liste.length];
      ipucuSira++;
      soyle(m, POZLAR[ipucuSira % POZLAR.length]);
    }
    const GENEL_IPUCLARI = [
      'Burası bir keşif yolculuğu; kesin bir meslek kararı vermen gerekmiyor.',
      'İlgi keşfi bir yetenek ölçümü değil; nelerden hoşlandığını görmene yardımcı olur.',
      'Hepsini tek seferde keşfetmek zorunda değilsin; istediğin zaman geri dönebilirsin.',
      'Bir alan ya da meslek hakkında ne kadar çok şey öğrenirsen karar vermek o kadar kolaylaşır.',
      'Bana her dokunduğunda yeni bir ipucu verebilirim.',
      'Beni küçültmek için yanımdaki çarpıya dokunabilirsin.',
    ];
    /** Sayfa mesajı + bu sayfaya özel ipuçları */
    function sayfa(mesaj, poz, ekIpuclari) {
      ipuclari = (ekIpuclari || []).concat(GENEL_IPUCLARI);
      ipucuSira = 0;
      if (mesaj) soyle(mesaj, poz || 'selam');
      else if (balon) balon.hidden = true;
    }
    function atlamaOnayi() {
      const l = (MI.durum.icerik && MI.durum.icerik.baykus && MI.durum.icerik.baykus.atlama_geri_bildirimleri) || ['Not aldım.'];
      soyle(l[Math.floor(Math.random() * l.length)], 'destek');
    }
    return { kur, soyle, sayfa, atlamaOnayi, kucukGorsel, gizle: (g) => kok && kok.classList.toggle('gizli', !!g) };
  })();
  MI.Baykus = Baykus;

  /* ======================= Ortak bileşenler ======================= */
  MI.pill = (metin, href, tur = 'birincil', ekstra = {}) => {
    const sinif = 'pill pill-' + tur + (ekstra.class ? ' ' + ekstra.class : '');
    const cocuk = [metin, ekstra.ok ? MI.ikon('ok-sag', 'pill-ok') : null];
    if (href) return el('a', { ...ekstra, class: sinif, href }, cocuk);
    return el('button', { type: 'button', ...ekstra, class: sinif }, cocuk);
  };
  MI.ustEtiket = (t) => el('p', { class: 'ust-etiket' }, t);
  MI.bolum = (baslik, ...cocuk) => el('section', { class: 'bolum' }, baslik ? el('h2', { class: 'bolum-baslik' }, baslik) : null, ...cocuk);
  MI.uyariNotu = (t) => el('p', { class: 'kesif-uyari' }, MI.ikon('sparkles'), el('span', null, t));
  MI.sayfaBasligi = (t) => { document.title = (t ? t + ' · ' : '') + MI.AD + ' · ' + MI.OKUL; };

  /* Meslek fotoğrafı ya da alan kolajı yedeği */
  MI.meslekFoto = (m) => {
    if (!m) return null;
    if (m.fotograf) return MI.gorsel(m.fotograf);
    const alanId = (m.alanlar && m.alanlar[0] && (m.alanlar[0].id || m.alanlar[0])) || (m.ilgiKategoriIds && m.ilgiKategoriIds[0]);
    const a = MI.durum.alanById.get(alanId);
    if (a && a.fotograflar && a.fotograflar.length) return MI.gorsel(a.fotograflar[MI.ozet(m.id) % a.fotograflar.length]);
    return null;
  };
  MI.alanFoto = (a, i = 0) => (a && a.fotograflar && a.fotograflar.length ? MI.gorsel(a.fotograflar[i % a.fotograflar.length]) : null);

  /** Meslek kartı (liste ve ilgili meslekler) */
  MI.meslekKarti = (m, ek = {}) => {
    const alanId = m.alanlar && m.alanlar[0];
    const alan = MI.durum.alanById.get(alanId);
    const foto = MI.meslekFoto(m);
    const rozetler = [];
    if (m.rekabet_etiketi) rozetler.push(el('span', { class: 'rozet rozet-rekabet' }, m.rekabet_etiketi));
    if (m.gelecegin_meslegi_id) rozetler.push(el('span', { class: 'rozet rozet-gelecek' }, 'Geleceğin mesleği'));
    if (m.okulEki) rozetler.push(el('span', { class: 'rozet rozet-ek' }, 'Okul eki'));
    if (ek.yuzde != null) rozetler.push(el('span', { class: 'rozet rozet-yuzde' }, '%' + ek.yuzde + ' keşif puanı'));
    const gorselKutu = el('div', { class: 'meslek-kart-gorsel' },
      foto ? MI.resim(foto, '', 'kapla') : null,
      el('span', { class: 'meslek-kart-ikon' }, MI.ikon(alan ? alan.ikon : 'sparkles')));
    return el('a', { class: 'meslek-kart', href: '#/meslekler/' + encodeURIComponent(m.id), css: MI.renkCss(alan ? alan.renk : 'slate') },
      gorselKutu,
      el('div', { class: 'meslek-kart-govde' },
        el('span', { class: 'meslek-kart-kategori' }, m.kategori || (alan ? alan.ad : '')),
        el('h3', { class: 'meslek-kart-ad' }, m.ad),
        el('p', { class: 'meslek-kart-kisa' }, m.kisa || ''),
        rozetler.length ? el('div', { class: 'rozetler' }, rozetler) : null,
        el('span', { class: 'meslek-kart-link' }, 'Mesleği incele', MI.ikon('ok-sag'))));
  };
})();
