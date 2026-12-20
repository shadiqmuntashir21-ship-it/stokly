"use client";
import {useActionState,useState} from "react";
import {SubmitButton} from "@/components/submit-button";
import {submitOutletOrderAction} from "@/app/outlet-order/[token]/actions";
type Product={id:string;name:string;unit:string;price:string};
export function OutletOrderForm({token,products,requestKey}:{token:string;products:Product[];requestKey:string}){
 const [items,setItems]=useState<{productId:string;quantity:number}[]>([{productId:"",quantity:1}]);
 const [state,action,pending]=useActionState(submitOutletOrderAction,{error:"",success:false});
 const total=items.reduce((sum,i)=>sum+i.quantity*Number(products.find(p=>p.id===i.productId)?.price||0),0);
 const valid=items.every(i=>i.productId&&Number.isSafeInteger(i.quantity)&&i.quantity>0&&Number(products.find(p=>p.id===i.productId)?.price)>0)&&new Set(items.map(i=>i.productId)).size===items.length;
 if(state.success)return <div className="success-notice"><strong>Pesanan sudah terkirim ke Admin Coco Palu.</strong><p>Admin akan memeriksa pesanan dan menerbitkan nota. Jangan kirim ulang pesanan yang sama.</p></div>;
 return <form action={action} className="order-compose"><input type="hidden" name="token" value={token}/><input type="hidden" name="requestKey" value={requestKey}/><input type="hidden" name="items" value={JSON.stringify(items)}/>
  <div className="form-grid"><label>Jadwal kebutuhan<input type="date" name="deliveryDate"/></label><label className="wide">Catatan untuk Admin<input name="note" maxLength={400} placeholder="Contoh: dibutuhkan sebelum pukul 10.00 WITA"/></label></div>
  <div className="order-items"><div className="order-items-head"><strong>Produk yang dipesan</strong><button type="button" className="text-action" onClick={()=>setItems(x=>x.length<20?[...x,{productId:"",quantity:1}]:x)}>+ Tambah produk</button></div>
  {items.map((item,index)=><div className="order-item-row" key={index}><label>Produk<select value={item.productId} onChange={e=>setItems(a=>a.map((x,i)=>i===index?{...x,productId:e.target.value}:x))}><option value="">Pilih produk</option>{products.map(p=><option key={p.id} value={p.id} disabled={items.some((x,i)=>i!==index&&x.productId===p.id)}>{p.name} · Rp {Number(p.price).toLocaleString("id-ID")} / {p.unit}</option>)}</select></label><label>Jumlah<input type="number" min="1" step="1" value={item.quantity} onChange={e=>setItems(a=>a.map((x,i)=>i===index?{...x,quantity:Number(e.target.value)}:x))}/></label><button type="button" className="remove-line" disabled={items.length===1} onClick={()=>setItems(a=>a.filter((_,i)=>i!==index))}>Hapus</button></div>)}</div>
  <div className="order-submit"><span><span className="small-muted">Total nominal pesanan</span><strong>Rp {total.toLocaleString("id-ID")}</strong></span><SubmitButton className="primary-button" disabled={pending||!valid}>Kirim Pesanan</SubmitButton></div>
  {state.error&&<p className="error-notice" role="alert">{state.error}</p>}
 </form>;
}
