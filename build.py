#!/usr/bin/env python3
"""Ata İzi · Atayurt — file:// desteği için veri paketleyici.

Uygulama normalde veriyi fetch ile okur (yerel sunucu / okul sunucusu).
index.html çift tıklanarak (file://) açılacaksa tarayıcı fetch'e izin vermez;
bu betik veri/*.json dosyalarını veri/js/*.js biçimine çevirir:
    window.VERI["veri/x.json"] = {...};
Uygulama file:// altında bu dosyaları <script> ile yükler. Kullanım:
    python build.py
JSON dosyalarını değiştirdikten sonra yeniden çalıştır.
"""
import json
import pathlib

KOK = pathlib.Path(__file__).resolve().parent
VERI = KOK / "veri"
HEDEF = VERI / "js"


def js_yaz(json_yol: pathlib.Path) -> pathlib.Path:
    goreli = json_yol.relative_to(KOK).as_posix()            # veri/meslek/doktor.json
    veri = json.loads(json_yol.read_text(encoding="utf-8"))
    hedef = HEDEF / json_yol.relative_to(VERI).with_suffix(".js")
    hedef.parent.mkdir(parents=True, exist_ok=True)
    govde = json.dumps(veri, ensure_ascii=False, separators=(",", ":"))
    govde = govde.replace("</", "<\\/")                      # <script> içinde güvenli
    hedef.write_text(f'(window.VERI=window.VERI||{{}})[{json.dumps(goreli)}]={govde};\n', encoding="utf-8")
    return hedef


def main() -> None:
    if not VERI.is_dir():
        raise SystemExit("veri/ klasörü bulunamadı")
    sayi = 0
    for yol in sorted(VERI.rglob("*.json")):
        if HEDEF in yol.parents:
            continue
        js_yaz(yol)
        sayi += 1
    # assets altındaki JSON (Atabot pozları): file:// için yanına .js yaz
    for yol in [KOK / "assets" / "maskot" / "maskot-pozlari.json"]:
        if yol.exists():
            goreli = yol.relative_to(KOK).as_posix()
            govde = json.dumps(json.loads(yol.read_text(encoding="utf-8")), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
            yol.with_suffix(".js").write_text(f'(window.VERI=window.VERI||{{}})[{json.dumps(goreli)}]={govde};\n', encoding="utf-8")
    # okul/ogrenciler.csv (file:// açılışında öğrenci listesi otomatik okunsun)
    csv_yol = KOK / "okul" / "ogrenciler.csv"
    if csv_yol.exists():
        hedef = HEDEF / "okul" / "ogrenciler.csv.js"
        hedef.parent.mkdir(parents=True, exist_ok=True)
        govde = json.dumps(csv_yol.read_text(encoding="utf-8-sig"), ensure_ascii=False).replace("</", "<\\/")
        hedef.write_text(f'(window.VERI_METIN=window.VERI_METIN||{{}})["okul/ogrenciler.csv"]={govde};\n', encoding="utf-8")
        print("okul/ogrenciler.csv → veri/js/okul/ogrenciler.csv.js")
    print(f"{sayi} JSON dosyası veri/js/ altına yazıldı (yalnızca file:// açılışında kullanılır).")


if __name__ == "__main__":
    main()
