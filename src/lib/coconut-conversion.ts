import {transaction,query} from "@/lib/db";
import {BusinessError} from "@/lib/operations";
import {conversionError,allocateCents,receiptCostCents,SERUT_GRAMS,CUP_MEAT_GRAMS,type ConversionInput} from "./conversion-math";
const uuid=(s:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Makassar",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
export async function conversionGradeStock(){
 return query<{code:string;name:string;available:number;pending:number}>(`SELECT g.code,g.name,COALESCE(SUM(b.accepted_qty-b.consumed_qty) FILTER(WHERE b.received_qty=b.accepted_qty+b.rejected_qty),0)::int available,COALESCE(SUM(b.received_qty-b.accepted_qty-b.rejected_qty),0)::int pending FROM coconut_grades g LEFT JOIN coconut_receipts r ON r.grade_id=g.id LEFT JOIN coconut_batches b ON b.receipt_id=r.id AND b.voided_at IS NULL WHERE g.active=true AND g.code IN ('GRADE-A','GRADE-B','GRADE-C','GRADE-D') GROUP BY g.code,g.name ORDER BY g.code`);
}
export async function unallocatedProductionExpenses(){
 return query<{id:string;name:string;amount:string;incurred_on:string;note:string}>(`SELECT e.id::text,c.name,e.amount::text,e.incurred_on::text,e.note FROM expense_entries e JOIN expense_categories c ON c.code=e.category_code WHERE c.cost_class='production' AND e.production_id IS NULL AND NOT EXISTS(SELECT 1 FROM coconut_day_expense_allocations a WHERE a.expense_id=e.id) ORDER BY e.incurred_on DESC LIMIT 100`);
}
export async function recordConversion(input:ConversionInput&{requestKey:string;date:string;note:string;expenseIds:string[]},actor:string,isOwner:boolean){
 const error=conversionError(input);
 if(error)throw new BusinessError(error);
 if(!uuid(input.requestKey)||!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||!Number.isFinite(Date.parse(input.date))||input.date>today()||input.note.length>400)throw new BusinessError("Tanggal atau identitas produksi tidak valid.");
 if((input.meatLoss||input.waterLoss||input.damaged)&&input.note.trim().length<5)throw new BusinessError("Isi alasan susut/rusak.");
 if(!Array.isArray(input.expenseIds)||input.expenseIds.length>100||input.expenseIds.some(x=>!uuid(x))||new Set(input.expenseIds).size!==input.expenseIds.length||(!isOwner&&input.expenseIds.length))throw new BusinessError("Alokasi pengeluaran hanya oleh Owner.");
 return transaction(async c=>{
  await c.query("SELECT pg_advisory_xact_lock(hashtext($1))",[input.requestKey]);
  const old=await c.query<{id:string}>("SELECT id::text FROM coconut_production_days WHERE request_key=$1",[input.requestKey]);
  if(old.rows[0])return old.rows[0].id;
  const grade=await c.query<{id:string}>("SELECT id::text FROM coconut_grades WHERE code=$1 AND active=true",[input.grade]);
  if(!grade.rows[0])throw new BusinessError("Grade tidak tersedia.");
  const products=await c.query<{id:string;sku:string;unit:string;price:string}>("SELECT id::text,sku,unit,price::text FROM products WHERE active=true AND sku=ANY($1::text[]) ORDER BY id FOR SHARE",[input.outputs.map(o=>o.sku)]);
  if(products.rowCount!==input.outputs.length||products.rows.some(p=>p.sku==="GO-AIR-KELAPA"?p.unit!=="ML":p.sku==="PRD-003"?p.unit!=="CUP":p.sku==="GO-SERUT"?p.unit!=="PCS":p.unit!=="BUTIR"))throw new BusinessError("Produk atau satuan master tidak sesuai. Hubungi Owner.");
  const expenses=await c.query<{id:string;amount:string}>(`SELECT e.id::text,e.amount::text FROM expense_entries e JOIN expense_categories cat ON cat.code=e.category_code WHERE e.id=ANY($1::uuid[]) AND cat.cost_class='production' AND e.production_id IS NULL AND e.incurred_on<=$2::date AND NOT EXISTS(SELECT 1 FROM coconut_day_expense_allocations a WHERE a.expense_id=e.id) ORDER BY e.id FOR UPDATE OF e`,[input.expenseIds,input.date]);
  if(expenses.rowCount!==input.expenseIds.length)throw new BusinessError("Pengeluaran sudah dialokasikan atau belum tersedia pada tanggal produksi.");
  const additional=expenses.rows.reduce((s,e)=>s+Math.round(Number(e.amount)*100),0);
  const batches=await c.query<{id:string;accepted:number;consumed:number;total_value:string}>(`SELECT b.id::text,b.accepted_qty accepted,b.consumed_qty consumed,r.total_value::text total_value FROM coconut_batches b JOIN coconut_receipts r ON r.id=b.receipt_id WHERE b.voided_at IS NULL AND r.grade_id=$1 AND b.received_qty=b.accepted_qty+b.rejected_qty AND b.accepted_qty>b.consumed_qty AND (r.received_at AT TIME ZONE 'Asia/Makassar')::date<=$2::date ORDER BY r.received_at,b.id FOR UPDATE OF b`,[grade.rows[0].id,input.date]);
  if(batches.rows.reduce((s,b)=>s+b.accepted-b.consumed,0)<input.used)throw new BusinessError("Stok grade dengan QC lengkap tidak mencukupi pada tanggal produksi.");
  const id=(await c.query<{id:string}>(`INSERT INTO coconut_production_days(request_key,production_date,coconut_used,damaged_qty,note,created_by,production_mode,source_grade_id,meat_grams,water_ml,meat_loss_grams,water_loss_ml,serut_grams,cup_meat_grams,cup_water_ml,additional_cost) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id::text`,[input.requestKey,input.date,input.used,input.damaged,input.note,actor,input.grade==="GRADE-D"?"conversion":"whole",grade.rows[0].id,input.meat,input.water,input.meatLoss,input.waterLoss,SERUT_GRAMS,CUP_MEAT_GRAMS,input.cupWater,additional/100])).rows[0].id;
  let remaining=input.used,raw=0;
  for(const b of batches.rows){
   if(!remaining)break;
   const take=Math.min(remaining,b.accepted-b.consumed);
   const cents=receiptCostCents(Math.round(Number(b.total_value)*100),b.accepted,b.consumed,take);
   raw+=cents;remaining-=take;
   await c.query("UPDATE coconut_batches SET consumed_qty=consumed_qty+$2 WHERE id=$1",[b.id,take]);
   await c.query("INSERT INTO coconut_production_day_consumptions(production_id,batch_id,quantity,raw_cost) VALUES($1,$2,$3,$4)",[id,b.id,take,cents/100]);
  }
  for(const e of expenses.rows)await c.query("INSERT INTO coconut_day_expense_allocations(expense_id,production_id,amount) VALUES($1,$2,$3)",[e.id,id,e.amount]);
  const sorted=[...input.outputs].sort((a,b)=>a.sku.localeCompare(b.sku));
  const costs=sorted.length?allocateCents(raw+additional,sorted.map(o=>o.share)):[];
  for(const [i,o] of sorted.entries()){
   const p=products.rows.find(p=>p.sku===o.sku)!;
   await c.query("INSERT INTO coconut_production_day_outputs(production_id,product_id,quantity,unit_cost,allocated_cost,sale_price_snapshot,share_basis_points) VALUES($1,$2,$3,$4,$5,$6,$7)",[id,p.id,o.quantity,costs[i]/100/o.quantity,costs[i]/100,p.price,o.share]);
   await c.query("INSERT INTO inventory_balances(product_id,quantity) VALUES($1,$2) ON CONFLICT(product_id) DO UPDATE SET quantity=inventory_balances.quantity+$2,updated_at=now()",[p.id,o.quantity]);
   await c.query("INSERT INTO stock_movements(product_id,quantity_delta,source_type,source_id,actor_id) VALUES($1,$2,'adjustment',$3,$4)",[p.id,o.quantity,id,actor]);
  }
  await c.query("UPDATE coconut_production_days SET raw_material_cost=$2 WHERE id=$1",[id,raw/100]);
  await c.query("INSERT INTO activity_logs(actor_id,action,entity,entity_id) VALUES($1,'go.production.conversion','production',$2)",[actor,id]);
  return id;
 });
}
