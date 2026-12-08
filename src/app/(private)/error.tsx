"use client";
import {useEffect} from "react";
import Link from "next/link";
export default function AppError({error,reset}:{error:Error&{digest?:string};reset:()=>void}){
 useEffect(()=>{console.error("KELAPA GO page error",error.digest||"unknown");},[error.digest]);
 return <section className="panel" style={{padding:35}}>
  <h1>Halaman belum berhasil dimuat</h1>
  <p className="muted">Data yang telah tersimpan tidak otomatis hilang. Kegagalan memuat halaman bisa terjadi karena koneksi, pembaruan aplikasi atau server. Jika baru menyimpan transaksi, jangan input ulang sebelum mengecek riwayat.</p>
  <div style={{display:"flex",gap:12,marginTop:20,flexWrap:"wrap"}}>
    <button className="primary-button" onClick={reset}>Coba lagi</button><button className="primary-button" onClick={()=>window.location.reload()}>Muat ulang halaman</button><Link className="primary-button" href="/procurement#supplier-payments">Periksa pembelian / utang</Link><Link className="primary-button" href="/cash">Periksa kas</Link><Link className="primary-button" href="/dashboard">Kembali ke Dashboard</Link>
  </div>
  {error.digest&&<p className="small-muted" style={{marginTop:20}}>Kode bantuan: {error.digest}</p>}
 </section>;
}
