"use client";
import {useActionState,useState} from "react";
import {saveConversion} from "@/app/(private)/production/conversion-actions";
import {conversionError,WHOLE_SKUS,SERUT_GRAMS,CUP_MEAT_GRAMS,type Output} from "@/lib/conversion-math";
import {SubmitButton} from "@/components/submit-button";
type Product={id:string;sku:string;name:string;unit:string;price:string};
type Grade={code:string;name:string;available:number;pending:number};
type Expense={id:string;name:string;amount:string;incurred_on:string;note:string};
const rupiah=(n:number)=>n.toLocaleString("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:2});
export function CoconutConversionComposer({products,grades,expenses,requestKey,date}:{products:Product[];grades:Grade[];expenses:Expense[];requestKey:string;date:string}){
 const [grade,setGrade]=useState("GRADE-D");
 const [values,setValues]=useState<Record<string,number>>({used:1,damaged:0,meat:0,water:0,meatLoss:0,waterLoss:0,cupWater:0});
 const [qty,setQty]=useState<Record<string,number>>({});
 const [pct,setPct]=useState<Record<string,number>>({});
 const [note,setNote]=useState("");
 const [productionDate,setDate]=useState(date);
 const [state,action,pending]=useActionState(saveConversion,{error:""});
 const converting=grade==="GRADE-D";
 const skus=converting?["GO-SERUT","PRD-003","GO-AIR-KELAPA"]:[WHOLE_SKUS[grade]];
 const out:Output[]=skus.filter(s=>s&&(qty[s]||0)>0).map(s=>({sku:s,quantity:qty[s],share:Math.round((pct[s]||0)*100)}));
 if(out.length===1)out[0].share=10000;
 const payload={grade,used:values.used,damaged:values.damaged,meat:converting?values.meat:0,water:converting?values.water:0,meatLoss:converting?values.meatLoss:0,waterLoss:converting?values.waterLoss:0,cupWater:converting?values.cupWater:0,outputs:out};
 const available=grades.find(g=>g.code===grade)?.available||0;
 const error=conversionError(payload)|| (values.used>available?"Stok grade dengan QC lengkap tidak mencukupi.":"") || (out.some(o=>!products.some(p=>p.sku===o.sku))?"Produk belum aktif di master.":"");
 const field=(key:string,label:string)=> <label>{label}<input type="number" min="0" step="1" value={values[key]||0} onChange={e=>setValues(v=>({...v,[key]:Number(e.target.value)}))}/></label>;
 const meatUsed=(qty["GO-SERUT"]||0)*SERUT_GRAMS+(qty["PRD-003"]||0)*CUP_MEAT_GRAMS;
 const waterUsed=(qty["PRD-003"]||0)*values.cupWater+(qty["GO-AIR-KELAPA"]||0);
 const priced=out.length>0&&out.every(o=>Number(products.find(p=>p.sku===o.sku)?.price)>0);
 const potential=out.reduce((s,o)=>s+o.quantity*Number(products.find(p=>p.sku===o.sku)?.price||0),0);
 const allocateByValue=()=>{if(!priced||!potential)return;let remaining=10000;const shares:Record<string,number>={};out.forEach((o,i)=>{const n=i===out.length-1?remaining:Math.min(remaining,Math.round(o.quantity*Number(products.find(p=>p.sku===o.sku)!.price)/potential*10000));shares[o.sku]=n/100;remaining-=n;});setPct(shares);};
 return <form action={action}>
  <input type="hidden" name="requestKey" value={requestKey}/><input type="hidden" name="payload" value={JSON.stringify(payload)}/>
  <div className="form-grid"><label>Tanggal produksi<input name="date" type="date" required value={productionDate} max={date} onChange={e=>setDate(e.target.value)}/></label>
   <label>Grade bahan baku<select value={grade} onChange={e=>{setGrade(e.target.value);setQty({});setPct({});setValues({used:1,damaged:0,meat:0,water:0,meatLoss:0,waterLoss:0,cupWater:0});}}>{grades.map(g=><option key={g.code} value={g.code}>{g.name} · {g.available} butir</option>)}</select></label>
   {field("used","Kelapa diproses (butir)")}{field("damaged","Rusak saat produksi (butir)")}
  </div><p className="form-hint">FIFO otomatis dalam grade terpilih. Hanya penerimaan dengan QC lengkap digunakan agar biaya bahan tidak berubah setelah produksi.</p>
  {converting&&<><div className="form-grid">{field("meat","Daging aktual (gram)")}{field("water","Air aktual (mL)")}{field("cupWater","Air kelapa per cup (mL)")}<p className="form-hint">Serut {SERUT_GRAMS} g/bungkus · cup {CUP_MEAT_GRAMS} g daging. Volume air per cup sesuai pengukuran aktual.</p></div></>}
  <div className="order-items"><strong>Hasil siap jual & alokasi biaya</strong>
  {skus.map(s=>{const p=products.find(p=>p.sku===s);return <div className="order-item-row" key={s}><label>{p?.name||s} ({p?.unit||"unit"})<input type="number" min="0" step="1" value={qty[s]||0} onChange={e=>setQty(q=>({...q,[s]:Number(e.target.value)}))}/></label>
   {out.length>1&&qty[s]>0&&<label>Alokasi biaya (%)<input type="number" min="0" max="100" step=".01" value={pct[s]||0} onChange={e=>setPct(q=>({...q,[s]:Number(e.target.value)}))}/></label>}
   <span className="form-hint">{Number(p?.price)>0?rupiah(Number(p?.price))+" / "+p?.unit:"Harga jual belum diatur"}</span></div>;})}
  {out.length>1&&<><p className="form-hint">Alokasi biaya bersama: {out.reduce((s,o)=>s+o.share,0)/100}% / 100%. Jika harga belum tersedia, masukkan proporsi berdasarkan kebijakan Owner.</p><button type="button" className="primary-button" disabled={!priced} onClick={allocateByValue}>Isi proporsi nilai jual</button></>}
  </div>
  {converting&&<><div className="form-grid">{field("meatLoss","Susut / afkir daging (gram)")}{field("waterLoss","Susut / afkir air (mL)")}</div>
  <p className="form-hint">Daging: {meatUsed} g terpakai · selisih belum dijelaskan {values.meat-meatUsed-values.meatLoss} g. Air: {waterUsed} mL terpakai · selisih belum dijelaskan {values.water-waterUsed-values.waterLoss} mL. Air terpisah dicatat per mL (1.000 mL = 1 L). Batch ini harus selesai dikemas; jangan masukkan sisa bahan layak pakai sebagai susut.</p>
  <p className="form-hint">Rendemen per butir diproses: {values.used>0?(values.meat/values.used).toFixed(1):"—"} g daging · {values.used>0?(values.water/values.used).toFixed(1):"—"} mL air · {values.used>0?((qty["GO-SERUT"]||0)/values.used).toFixed(2):"—"} bungkus · {values.used>0?((qty["PRD-003"]||0)/values.used).toFixed(2):"—"} cup.</p></>}
  {expenses.length>0&&<details className="edit-detail"><summary>Alokasikan biaya produksi yang sudah dicatat (Owner)</summary>{expenses.map(e=><label key={e.id}><input type="checkbox" name="expenseId" value={e.id}/> {e.incurred_on} · {e.name} · {rupiah(Number(e.amount))} · {e.note}</label>)}</details>}
  <p className="form-hint">Biaya yang dipilih hanya dialokasikan ke HPP, tidak membuat pengeluaran atau transaksi kas baru. Biaya yang belum dicatat tidak termasuk HPP.</p>
  <div className="form-grid"><label className="wide">Catatan / alasan susut dan rusak<input name="note" value={note} onChange={e=>setNote(e.target.value)} maxLength={400} required={!!(values.damaged||values.meatLoss||values.waterLoss)}/></label></div>
  <p className="form-hint">Potensi nilai jual batch: {priced?rupiah(potential):"Belum dapat dihitung — harga standar belum lengkap"}. Bukan pendapatan aktual.</p>
  {(state.error||error)&&<p role="alert" className="error-notice">{state.error||error}</p>}
  <SubmitButton className="primary-button" disabled={pending||!!error}>Simpan Produksi & Stok</SubmitButton>
 </form>;
}
