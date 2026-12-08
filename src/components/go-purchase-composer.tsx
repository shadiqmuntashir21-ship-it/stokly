"use client";
import {useActionState,useState} from "react";
import {paymentSplitValid,purchaseFundingError,type CashAvailability} from "@/lib/purchase-payment-math";
import {combinedPurchaseAction} from "@/app/(private)/go-actions";
import {SubmitButton} from "@/components/submit-button";
type Grade={id:string;name:string;code:string};
type Supplier={id:string;name:string;active:boolean};
type LastPrice={supplier_id:string;grade_id:string;unit_price:string};
type Line={gradeId:string;quantity:number;unitPrice:number;passed:number;rejected:number};
export function GoPurchaseComposer({suppliers,grades,prices,requestKey,date,available,isOwner}:{suppliers:Supplier[];grades:Grade[];prices:LastPrice[];requestKey:string;date:string;available:CashAvailability;isOwner:boolean}){
 const [supplier,setSupplier]=useState("");
 const canUse=(wallet:keyof CashAvailability)=>available[wallet]!==null&&Number(available[wallet])>0;
 const canPay=canUse("SMALL")||canUse("LARGE");
 const [status,setStatus]=useState(canPay?"":"unpaid");
 const [purchaseDate,setPurchaseDate]=useState(date);
 const [note,setNote]=useState("");
 const [stableRequestKey]=useState(requestKey);
 const [result,formAction,pending]=useActionState(combinedPurchaseAction,{error:"",groupId:null});
 const [wallet,setWallet]=useState("");
 const [partial,setPartial]=useState(0);
 const [split,setSplit]=useState(0);
 const [lines,setLines]=useState<Line[]>([{gradeId:"",quantity:1,unitPrice:0,passed:0,rejected:0}]);
 const addLine=()=>setLines(a=>a.length<Math.min(15,grades.length)?[...a,{gradeId:"",quantity:1,unitPrice:0,passed:0,rejected:0}]:a);
 const update=(i:number,patch:Partial<Line>)=>setLines(a=>a.map((x,j)=>j===i?{...x,...patch}:x));
 const issues:string[]=[];
 if(!supplier)issues.push("Pilih supplier.");
 if(!purchaseDate||purchaseDate>date)issues.push("Tanggal pembelian wajib diisi dan tidak boleh melebihi hari ini.");
 lines.forEach((x,i)=>{
  const name="Grade "+(i+1);
  if(!x.gradeId)issues.push(name+": pilih grade.");
  if(!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>=10000000)issues.push(name+": jumlah masuk harus bilangan bulat positif di bawah 10 juta.");
  if(!Number.isFinite(x.unitPrice)||x.unitPrice<=0||x.unitPrice>1e9||Math.abs(x.unitPrice*100-Math.round(x.unitPrice*100))>=0.01)issues.push(name+": harga per butir harus positif, maksimal dua angka desimal.");
  if(!Number.isSafeInteger(x.passed)||x.passed<0||!Number.isSafeInteger(x.rejected)||x.rejected<0||x.passed+x.rejected>x.quantity)issues.push(name+": jumlah lolos + afkir tidak boleh melebihi jumlah masuk; gunakan bilangan bulat.");
 });
 if(new Set(lines.map(x=>x.gradeId).filter(Boolean)).size!==lines.filter(x=>x.gradeId).length)issues.push("Grade tidak boleh diulang.");
 if(!status)issues.push("Pilih status pembayaran.");
 if(status&&status!=="unpaid"&&!wallet)issues.push("Pilih sumber dana pembayaran.");
 const total=lines.reduce((s,x)=>s+Math.round(x.unitPrice*100)*x.quantity,0)/100;
 const paid=status==="paid"?total:status==="partial"?partial:0;
 const small=status==="unpaid"?0:wallet==="SMALL"?paid:wallet==="BOTH"?split:0;
 const large=status==="unpaid"?0:wallet==="LARGE"?paid:wallet==="BOTH"?Math.round((paid-split)*100)/100:0;
 const fundingError=purchaseFundingError(available,small,large);
 const paymentValid=paymentSplitValid(status,total,small,large)&&!fundingError&&(status==="unpaid"||!!wallet);
 if(status&&!paymentValid&&!fundingError)issues.push("Nominal pembayaran tidak sesuai status dan total pembelian.");
 if(fundingError)issues.push(fundingError);
 const valid=issues.length===0;
 const suggestedWallet=paid>0&&available.SMALL!==null&&available.SMALL>=paid?"SMALL":paid>0&&available.LARGE!==null&&available.LARGE>=paid?"LARGE":null;
 const money=(n:number)=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:2}).format(n);
 if(result.groupId)return <div className="purchase-form"><div className="success-notice purchase-success" role="status"><strong>Pembelian berhasil tersimpan.</strong><p>Nomor referensi: {result.groupId}. Jangan input ulang transaksi yang sama. Pembayaran dan QC telah dicatat sesuai isian.</p><div className="purchase-success-actions"><a className="primary-button" href="/procurement">Buat pembelian baru</a><a className="primary-button" href={"/procurement#purchase-"+result.groupId}>Lihat transaksi</a><a className="primary-button" href="/cash">Lihat saldo kas</a></div></div></div>;
 return <form className="purchase-form" action={formAction} noValidate onSubmit={e=>{if(!valid||pending)e.preventDefault();}}>
  <input type="hidden" name="requestKey" value={stableRequestKey}/>
  <input type="hidden" name="lines" value={JSON.stringify(lines)}/>
  <div className="form-grid">
   <label>Tanggal pembelian<input name="date" type="date" max={date} value={purchaseDate} onChange={e=>setPurchaseDate(e.target.value)} required/></label>
   <label>Supplier<select required name="supplierId" value={supplier} onChange={e=>{setSupplier(e.target.value);setLines(xs=>xs.map(x=>({...x,unitPrice:Number(prices.find(p=>p.supplier_id===e.target.value&&p.grade_id===x.gradeId)?.unit_price||0)})));}}>
    <option value="" disabled>Pilih supplier</option>{suppliers.filter(x=>x.active).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
   </select></label>
  </div>
  <div className="order-items">
   <div className="order-items-head"><strong>Rincian grade kelapa ({lines.length})</strong></div><p className="form-hint">Pilih supplier satu kali. Masukkan semua grade yang dibawa supplier, dengan jumlah dan harga per butir masing-masing.</p>
   {lines.map((x,i)=><div key={i} className="order-item-row">
    <label>Grade {i+1}<select required value={x.gradeId} onChange={e=>update(i,{gradeId:e.target.value,unitPrice:Number(prices.find(p=>p.supplier_id===supplier&&p.grade_id===e.target.value)?.unit_price||0)})}>
     <option value="" disabled>Pilih grade</option>{grades.map(g=><option value={g.id} key={g.id} disabled={lines.some((line,j)=>j!==i&&line.gradeId===g.id)}>{g.name}</option>)}
    </select></label>
    <label>Jumlah masuk<input required type="number" min="1" step="1" value={x.quantity} onChange={e=>update(i,{quantity:Number(e.target.value)})}/></label>
    <label>Harga beli / butir (Rp)<input required type="number" min="0.01" step="0.01" value={x.unitPrice} onChange={e=>update(i,{unitPrice:Number(e.target.value)})}/></label>
    <label>Lolos QC<input type="number" min="0" max={x.quantity} step="1" value={x.passed} onChange={e=>update(i,{passed:Number(e.target.value)})}/></label>
    <label>Afkir QC<input type="number" min="0" max={x.quantity} step="1" value={x.rejected} onChange={e=>update(i,{rejected:Number(e.target.value)})}/></label>
    <p className="form-hint purchase-row-total">Subtotal grade: <strong>{money(Math.round(x.unitPrice*100)*x.quantity/100)}</strong></p><button type="button" className="remove-line" disabled={lines.length===1} onClick={()=>setLines(a=>a.filter((_,j)=>j!==i))}>Hapus</button>
   </div>)}
   <button className="primary-button" type="button" onClick={addLine} disabled={lines.length>=Math.min(15,grades.length)}>+ Tambah Grade Kelapa</button>
   <p className="form-hint">Total kelapa: <strong>{lines.reduce((n,x)=>n+x.quantity,0).toLocaleString("id-ID")} butir</strong> · {lines.length} rincian grade · {money(total)}</p>
  </div>
  <div className="form-grid"><label className="wide">Catatan / alasan afkir<input name="note" value={note} onChange={e=>setNote(e.target.value)} maxLength={400} placeholder="Contoh: sebagian masih perlu QC atau kondisi kelapa masuk"/></label></div>
  <div className="metrics-grid">{(["SMALL","LARGE"] as const).map(w=><section className="metric" key={w}><div className="metric-label">{w==="SMALL"?"Kas Kecil":"Kas Besar"} · saldo tersedia</div><strong>{available[w]===null?"Belum ditetapkan":money(available[w]!)}</strong></section>)}</div>
  {(!canUse("SMALL")||!canUse("LARGE"))&&<p className="form-hint">{!canPay?"Belum ada kas yang dapat digunakan. Pembelian dan QC tetap bisa disimpan sebagai utang supplier. ":"Gunakan kas dengan saldo mencukupi, atau simpan sebagai utang supplier. "}{isOwner?<a href="/cash" target="_blank" rel="noopener noreferrer">Kelola saldo awal kas (tab baru)</a>:"Hubungi Owner untuk menetapkan saldo awal atau menambah dana."}</p>}
  <div className="form-grid"><label>Status pembayaran<select name="paymentStatus" value={status} onChange={e=>setStatus(e.target.value)} required><option value="" disabled>Pilih status pembayaran</option><option value="paid" disabled={!canPay}>Lunas</option><option value="partial" disabled={!canPay}>Dibayar sebagian</option><option value="unpaid">Belum dibayar (utang supplier)</option></select></label>
  {status==="partial"&&<label>Jumlah dibayar (Rp)<input type="number" min="0.01" step=".01" max={total} value={partial} onChange={e=>setPartial(Number(e.target.value))} required/></label>}
  <label>Sumber dana<select disabled={status==="unpaid"||!canPay} value={status==="unpaid"?"NONE":wallet} onChange={e=>setWallet(e.target.value)}><option value="" disabled>Pilih sumber dana</option><option value="NONE" disabled>Belum ada pembayaran</option><option value="SMALL" disabled={!canUse("SMALL")}>Kas Kecil {available.SMALL===null?"— saldo awal belum ditetapkan":money(available.SMALL)}</option><option value="LARGE" disabled={!canUse("LARGE")}>Kas Besar {available.LARGE===null?"— saldo awal belum ditetapkan":money(available.LARGE)}</option><option value="BOTH" disabled={!canUse("SMALL")||!canUse("LARGE")}>Kombinasi kedua kas</option></select></label>{status&&status!=="unpaid"&&wallet==="BOTH"&&<label>Bagian Kas Kecil (Rp)<input type="number" min="0.01" step=".01" max={paid} value={split} onChange={e=>setSplit(Number(e.target.value))} required/></label>}
  <input type="hidden" name="smallPayment" value={small}/><input type="hidden" name="largePayment" value={large}/>
  <p className="form-hint wide">Kas Kecil: {money(small)} · Kas Besar: {money(large)} · Sisa utang: {money(Math.max(0,total-paid))}. Jangan input ulang di buku kas. Pembayaran memerlukan saldo awal kas terverifikasi.</p></div>
   {status!=="unpaid"&&suggestedWallet&&fundingError&&<button type="button" className="primary-button" onClick={()=>setWallet(suggestedWallet)}>Gunakan {suggestedWallet==="SMALL"?"Kas Kecil":"Kas Besar"} yang mencukupi</button>}
   {status!=="unpaid"&&paymentValid&&<p className="form-hint">Saldo setelah pembayaran: Kas Kecil {available.SMALL===null?"—":money(available.SMALL-small)} · Kas Besar {available.LARGE===null?"—":money(available.LARGE-large)}.</p>}
   <div className="purchase-links"><a href="/procurement#supplier-payments">Lihat atau bayar utang supplier (jangan input ulang)</a><a href="/cash#cash-topup">Tambah dana kas</a></div>
  {result.error&&<p className="error-notice" role="alert">{result.error} Isian pembelian tetap tersedia; periksa dan coba lagi.</p>}
  {fundingError&&<p className="error-notice" role="alert">{fundingError} Ubah sumber dana/nominal atau pilih simpan sebagai utang jika memang belum dibayar.</p>}
  {status!=="unpaid"&&(fundingError||result.error)&&<button className="primary-button" type="button" disabled={pending} onClick={()=>setStatus("unpaid")}>Ubah menjadi Belum Dibayar</button>}
  {status==="unpaid"&&<p className="form-hint">Tidak ada kas keluar saat penyimpanan. Bayar kemudian melalui Utang & pembayaran supplier setelah dana tersedia.</p>}
  {!valid&&<div className="error-notice" role="status"><strong>Belum bisa disimpan:</strong><ul>{issues.map((issue,i)=><li key={i}>{issue}</li>)}</ul></div>}
   <div className="order-submit"><span><span className="small-muted">Total nilai pembelian</span><strong>{money(total)}</strong></span>
   <SubmitButton className="primary-button" disabled={pending||!valid}>{status==="unpaid"?"Simpan Pembelian + QC sebagai Utang":"Simpan Pembelian + QC"}</SubmitButton>
  </div>
  <p className="form-hint">QC boleh dicatat sebagian. Sisa masuk status belum QC dan dapat dilanjutkan di menu QC. Setiap grade mempunyai jumlah dan harga tersendiri.</p>
 </form>;
}
