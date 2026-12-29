/** Layar pas ngecek sesi login di awal. */
export function LayarMuat() {
  return (
    <div className="layar-tengah">
      <div className="kartu kartu-muat" role="status">
        <span className="pemutar" aria-hidden="true" />
        <p>Memuat…</p>
      </div>
    </div>
  );
}

/** Tanda memuat di area isi, pas halaman lagi diambil (pertama kali dibuka). */
export function MemuatHalaman() {
  return (
    <div className="memuat-halaman" role="status">
      <span className="pemutar" aria-hidden="true" />
      <span>Memuat halaman…</span>
    </div>
  );
}
