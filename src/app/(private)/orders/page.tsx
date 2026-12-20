import {randomUUID} from "node:crypto";
import Link from "next/link";
import {query} from "@/lib/db";
import {requireActor} from "@/lib/access";
import {listProducts} from "@/lib/operations";
import {outlets} from "@/lib/v2-master";
import {listOrders,listOrderLines,receiptNumberReady} from "@/lib/order-operations";
import {PageHead,Panel,Empty,Notice,rupiah} from "@/components/ui";
import {OrderComposer} from "@/components/order-composer";
import {DispatchComposer} from "@/components/dispatch-composer";
import {SubmitButton} from "@/components/submit-button";
import {cancelDraftAction,acceptOutletRequestAction} from "../order-actions";
import {listOutletRequests} from "@/lib/outlet-portal";
export const dynamic="force-dynamic";
export default async function Orders({searchParams}:{searchParams:Promise<{success?:string;error?:string;repeat?:string;dispatch?:string;receipt?:string;order?:string;delivery?:string;q?:string}>}){
 const actor=await requireActor(["owner","admin","marketing"]);
 const params=await searchParams;
 const [products,outletList,orders,lines,ready,requests]=await Promise.all([listProducts(),outlets(),listOrders(params.q||""),listOrderLines(),receiptNumberReady(),listOutletRequests()]);
 const remaining=lines.filter(x=>x.quantity>x.shipped);
 const original=orders.find(o=>o.id===params.repeat);
 const repeat=original?await query<{productId:string;quantity:number}>("SELECT product_id::text AS \"productId\",quantity FROM customer_order_items WHERE order_id=$1 ORDER BY id",[original.id]):[];
 const initialOutlet=original?(await query<{outlet_id:string}>("SELECT outlet_id::text FROM customer_orders WHERE id=$1",[original.id]))[0]?.outlet_id:"";
 const initialItems=repeat.map(x=>({productId:x.productId,quantity:x.quantity,unitPrice:null}));

 return <><PageHead eyebrow="DISTRIBUSI / TRANSAKSI" title="Order Outlet" description="Harga transaksi bisa disesuaikan oleh Admin/Owner. Satu pengiriman bisa berisi banyak item."/><Notice success={params.success} error={params.error}/>
 {params.receipt&&/^\d{7}$/.test(params.receipt)&&<p className="success-notice" role="status"><strong>Order tersimpan! Nomor nota: {params.receipt}</strong> — simpan nomor ini untuk referensi pengiriman. {actor.role!=="marketing"&&params.order&&/^[a-f0-9-]{36}$/i.test(params.order)&&<Link href={"/receipts/"+params.order+"/print"}>Lihat / cetak bukti pesanan →</Link>}</p>}
 {!ready&&actor.role==="owner"&&<p className="form-hint">Nomor kwitansi belum diaktifkan. <Link href="/settings/receipts">Aktifkan penomoran di Pengaturan Owner</Link> setelah memeriksa spreadsheet dan buku fisik.</p>}
 {params.delivery&&/^[a-f0-9-]{36}$/i.test(params.delivery)&&<p className="success-notice" role="status">Pengiriman dicatat. <Link href={"/invoices/notes/"+params.delivery+"/print"}>Lihat / cetak kwitansi pengiriman →</Link></p>}
 {actor.role!=="marketing"&&<Panel title="Pesanan Masuk dari Aplikasi Outlet" detail={requests.filter(r=>r.status==="new").length+" pesanan baru"}>{requests.length===0?<Empty label="pesanan aplikasi outlet"/>:<div className="table-wrap"><table><thead><tr><th>Waktu</th><th>Outlet</th><th>Jadwal</th><th>Jumlah</th><th>Nominal</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td>{new Date(r.created_at).toLocaleString("id-ID",{timeZone:"Asia/Makassar"})}</td><td>{r.outlet}</td><td>{r.desired_delivery||"—"}</td><td>{r.items}</td><td>{rupiah(r.total)}</td><td>{r.status}</td><td>{r.status==="new"?<form action={acceptOutletRequestAction}><input type="hidden" name="requestId" value={r.id}/><SubmitButton className="primary-button">Terbitkan Nota</SubmitButton></form>:"Sudah diproses"}</td></tr>)}</tbody></table></div>}</Panel>}
 <Panel title={original?"Salin order sebelumnya":"Order Baru"} detail="Nomor nota 7 digit langsung muncul setelah order berhasil disimpan">
  <OrderComposer products={products} outlets={outletList} requestKey={randomUUID()} canOverride={actor.role!=="marketing"} numberReady={ready} initialOutlet={initialOutlet||""} initialItems={initialItems}/>
 </Panel>
 {actor.role!=="marketing"&&<Panel title="Pengiriman & Nota Keluar" detail={remaining.length+" jenis item menunggu pengiriman"}>
  <DispatchComposer lines={remaining} requestKey={randomUUID()} initialOrderId={params.dispatch||""}/>
 </Panel>}
 <Panel title="Daftar Order" detail={orders.length+" order · maksimal 100 hasil terbaru"}><form method="get" className="form-grid"><label>Cari nomor nota atau outlet<input name="q" defaultValue={params.q||""} maxLength={100} placeholder="Contoh: 0001630 atau AIBA"/></label><button className="primary-button" type="submit">Cari</button><Link href="/orders">Reset</Link></form>{orders.length===0?<Empty label="order"/>:<div className="table-wrap"><table><thead><tr><th>No. Kwitansi</th><th>Tanggal</th><th>Outlet</th><th>Status</th><th>Dipesan</th><th>Terkirim</th><th>Nilai order</th><th>Tindakan</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td className="mono">{o.document_number||"Order lama tanpa nota — perlu dicocokkan"}</td><td>{o.ordered_on}</td><td>{o.outlet}</td><td>{o.status.replaceAll("_"," ")}</td><td>{o.items}</td><td>{o.shipped}</td><td>{rupiah(o.total)}</td><td><Link href={"/orders/"+o.id}>Detail</Link>{actor.role!=="marketing"&&o.status==="confirmed"&&o.shipped===0&&<> · <Link href={"/orders/"+o.id+"#edit-order"}>Edit / Rename</Link><details className="edit-detail"><summary>Batalkan order</summary><form action={cancelDraftAction} className="form-grid"><input type="hidden" name="orderId" value={o.id}/><input type="hidden" name="returnToList" value="1"/><label>Alasan<input name="reason" minLength={5} maxLength={400} required/></label><label><input name="confirm" type="checkbox" value="1" required/> Konfirmasi pembatalan</label><SubmitButton className="primary-button">Batalkan pesanan</SubmitButton></form></details></>} · {actor.role!=="marketing"&&<><Link href={"/receipts/"+o.id+"/print"}>{o.shipped>0?"Cetak kwitansi":"Cetak pesanan"}</Link> · </>}<Link href={"/orders?repeat="+o.id}>Salin</Link> · {o.status!=="delivered"&&o.status!=="cancelled"&&actor.role!=="marketing"&&<Link href={"/orders?dispatch="+o.id}>Kirim</Link>}</td></tr>)}</tbody></table></div>}</Panel>
 </>;
}
