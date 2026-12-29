/**
 * Web.js — pintu masuk web app.
 *
 * Nama file di Apps Script = path relatif dari folder src, tanpa ekstensi:
 *   src/index.html                       → 'index'
 *   src/login/login.html                 → 'login/login'
 *   src/pages/dashboard/dashboard.html   → 'pages/dashboard/dashboard'
 */

function doGet() {
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('Catet Duit')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Setting yang aman dikirim ke browser sebelum login (dipakai di index.html jadi const PUBLIK).
 * Jangan taruh yang rahasia di sini.
 */
function configPublik_() {
  let data;
  try {
    data = {
      registerBuka: settingBool_('Register:Buka'),
      minPassword: settingAngka_('Auth:MinPassword'),
    };
  } catch (e) {
    data = { registerBuka: false, minPassword: 8 }; // spreadsheet belum siap: tutup register
  }
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/** Dipakai di index.html: <?!= include_('login/login') ?> */
function include_(nama) {
  return HtmlService.createHtmlOutputFromFile(nama).getContent();
}
