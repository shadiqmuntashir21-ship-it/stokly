import {createHash,randomBytes} from "node:crypto";
import {query,transaction} from "@/lib/db";
import {BusinessError} from "@/lib/operations";
import {createOrder} from "@/lib/order-operations";

const uuid=(x:string)=>/^[a-f0-9-]{36}$/i.test(x);
const hash=(token:string)=>createHash("sha256").update(token).digest("hex");
export const validPortalToken=(token:string)=>/^[a-f0-9]{64}$/.test(token);

export async function rotateOutletOrderLink(outletId:string,actor:string){
 if(!uuid(outletId))throw new BusinessError("Outlet tidak valid.");
 const token=randomBytes(32).toString("hex");
 await query("INSERT INTO outlet_order_links(outlet_id,token_hash,created_by) SELECT id,$2,$3 FROM outlets WHERE id=$1 AND active=true ON CONFLICT(outlet_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,active=true,created_by=EXCLUDED.created_by,rotated_at=now()",[outletId,hash(token),actor]);
 return token;
}

export async function portalOutlet(token:string){
 if(!validPortalToken(token))return null;
 const rows=await query<{id:string;name:string}>("SELECT o.id::text,o.name FROM outlet_order_links l JOIN outlets o ON o.id=l.outlet_id WHERE l.token_hash=$1 AND l.active=true AND o.active=true",[hash(token)]);
 return rows[0]||null;
}

export async function portalProducts(outletId:string){
 return query<{id:string;name:string;unit:string;price:string}>(`SELECT p.id::text,p.name,p.unit,COALESCE((SELECT h.price FROM product_price_history h WHERE h.product_id=p.id AND h.outlet_id=$1 ORDER BY h.effective_at DESC,h.id DESC LIMIT 1),p.price)::text AS price
 FROM products p WHERE p.active=true AND p.sku IN ('GO-MAKAN-FULL','GO-KELAPA-TAR','GO-KELAPA-TIPIS','GO-SERUT','PRD-003','GO-AIR-KELAPA') ORDER BY p.name`,[outletId]);
}

export async function submitOutletRequest(data:{token:string;requestKey:string;deliveryDate:string;note:string;items:{productId:string;quantity:number}[]}){
 const outlet=await portalOutlet(data.token);
 if(!outlet||!uuid(data.requestKey)||!Array.isArray(data.items)||data.items.length<1||data.items.length>30||data.items.some(i=>!uuid(i.productId)||!Number.isSafeInteger(i.quantity)||i.quantity<1)||new Set(data.items.map(i=>i.productId)).size!==data.items.length)throw new BusinessError("Pesanan tidak valid atau tautan outlet sudah tidak aktif.");
 const products=await portalProducts(outlet.id);
 if(data.items.some(i=>!products.some(p=>p.id===i.productId&&Number(p.price)>0)))throw new BusinessError("Ada produk yang belum memiliki harga untuk outlet ini.");
 return transaction(async c=>{
  const old=await c.query<{id:string}>("SELECT id::text FROM outlet_order_requests WHERE request_key=$1",[data.requestKey]);if(old.rows[0])return old.rows[0].id;
  const request=await c.query<{id:string}>("INSERT INTO outlet_order_requests(request_key,outlet_id,desired_delivery,note) VALUES($1,$2,$3,$4) RETURNING id::text",[data.requestKey,outlet.id,data.deliveryDate||null,data.note.trim().slice(0,400)]);
  for(const item of data.items){const product=products.find(p=>p.id===item.productId)!;await c.query("INSERT INTO outlet_order_request_items(request_id,product_id,quantity,unit_price) VALUES($1,$2,$3,$4)",[request.rows[0].id,item.productId,item.quantity,product.price]);}
  return request.rows[0].id;
 });
}

export async function listOutletRequests(){
 return query<{id:string;outlet:string;desired_delivery:string|null;note:string;status:string;created_at:Date;items:number;total:string}>("SELECT r.id::text,o.name outlet,r.desired_delivery::text,r.note,r.status,r.created_at,SUM(i.quantity)::int items,SUM(i.quantity*i.unit_price)::text total FROM outlet_order_requests r JOIN outlets o ON o.id=r.outlet_id JOIN outlet_order_request_items i ON i.request_id=r.id GROUP BY r.id,o.name ORDER BY CASE r.status WHEN 'new' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 100");
}

export async function acceptOutletRequest(id:string,actor:string){
 const rows=await query<{id:string;request_key:string;outlet_id:string;desired_delivery:string|null;note:string;status:string}>("SELECT id::text,request_key::text,outlet_id::text,desired_delivery::text,note,status FROM outlet_order_requests WHERE id=$1",[id]);
 const request=rows[0];if(!request||request.status!=="new")throw new BusinessError("Permintaan outlet tidak tersedia atau sudah diproses.");
 const items=await query<{productId:string;quantity:number;unitPrice:string}>("SELECT product_id::text AS \"productId\",quantity,unit_price::text AS \"unitPrice\" FROM outlet_order_request_items WHERE request_id=$1",[id]);
 const orderId=await createOrder({requestKey:request.request_key,outletId:request.outlet_id,deliveryDate:request.desired_delivery||"",note:"Order aplikasi outlet. "+request.note,priceReason:"Harga khusus outlet dari aplikasi",items:items.map(i=>({productId:i.productId,quantity:i.quantity,unitPrice:Number(i.unitPrice)}))},actor,true);
 await query("UPDATE outlet_order_requests SET status='accepted',accepted_order_id=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$1 AND status='new'",[id,orderId,actor]);
 return orderId;
}
