/**
 * drive.repository.js — pakai Google Drive buat baca gambar (OCR) & file Excel.
 * Butuh Advanced Service "Drive" (appsscript.json → enabledAdvancedServices).
 * File cuma disimpen sebentar di Drive pemilik script, abis dibaca langsung dihapus permanen.
 */
const DriveRepository = {
  /** Drive API udah nyala? */
  aktif() {
    return typeof Drive !== 'undefined';
  },

  /** Upload sementara ke Drive sebagai Google Docs (otomatis di-OCR), ambil teksnya, terus hapus. */
  ocr(blob) {
    const nama = 'catetduit-struk-' + Utilities.getUuid();
    let id = null;
    try {
      if (Drive.Files.create) {
        // Drive API v3: convert ke Google Docs = OCR
        id = Drive.Files.create({ name: nama, mimeType: MimeType.GOOGLE_DOCS }, blob, { ocrLanguage: 'id', fields: 'id' }).id;
      } else {
        // Drive API v2
        id = Drive.Files.insert({ title: nama, mimeType: blob.getContentType() }, blob, { ocr: true, ocrLanguage: 'id' }).id;
      }
      return DocumentApp.openById(id).getBody().getText();
    } finally {
      if (id) {
        try {
          Drive.Files.remove(id);
        } catch (e) {
          try {
            DriveApp.getFileById(id).setTrashed(true);
          } catch (e2) {}
        }
      }
    }
  },

  /**
   * Simpen file Excel sementara di Drive sebagai Google Sheet, baca isinya, terus hapus permanen.
   * Sheet yang dibaca: "Transaksi" kalau ada, kalau nggak sheet pertama.
   */
  bacaExcel(blob) {
    const namaSementara = 'catetduit-upload-saham-' + Utilities.getUuid();
    let id = null;
    try {
      if (Drive.Files.create) {
        // Drive API v3: mimeType Google Sheets = otomatis di-convert
        id = Drive.Files.create({ name: namaSementara, mimeType: MimeType.GOOGLE_SHEETS }, blob, { fields: 'id' }).id;
      } else {
        // Drive API v2
        id = Drive.Files.insert({ title: namaSementara, mimeType: MimeType.GOOGLE_SHEETS }, blob, { convert: true }).id;
      }
      const ss = SpreadsheetApp.openById(id);
      const sh = ss.getSheetByName('Transaksi') || ss.getSheets()[0];
      return { nilai: sh.getDataRange().getValues(), zonaWaktu: ss.getSpreadsheetTimeZone() };
    } finally {
      if (id) {
        try {
          Drive.Files.remove(id);
        } catch (e) {
          try {
            DriveApp.getFileById(id).setTrashed(true);
          } catch (e2) {
            console.warn('File upload sementara gagal dihapus: ' + id);
          }
        }
      }
    }
  },
};
