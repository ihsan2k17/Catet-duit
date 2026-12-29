// CSS dasar di-import PALING DULUAN, biar CSS halaman (di-import di halamannya masing-masing)
// masuk belakangan dan bisa nimpa gaya dasar. Urutan: dasar → komponen umum → kerangka app → halaman.
import '@/shared/styles/base.css';
import '@/shared/styles/ui.css';
import '@/app/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
