/* Uygulama adı ve marka sabitleri — adı değiştirmek için YALNIZ bu dosyayı düzenle.
 * Veri dosyalarındaki ({{AD}}) yer tutucuları da buradan doldurulur. */
window.ATA_AYAR = {
  adBas: 'Ata',          // logoda normal yazılan kısım
  adVurgu: 'İzi',        // logoda renkli yazılan kısım
  get ad() { return this.adBas + ' ' + this.adVurgu; },   // "Ata İzi"
  okul: 'Eskişehir Özel Atayurt Ortaokulu',
  maskot: 'Atabot',
};
