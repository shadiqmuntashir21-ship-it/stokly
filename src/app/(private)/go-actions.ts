"use server";
import {randomUUID} from "node:crypto";
import {requireActor,requireOwner} from "@/lib/access";
import {safeWrite} from "@/lib/safe-action";
import {BusinessError} from "@/lib/operations";
import {setOpeningBalance,walletBalances} from "@/lib/operational-cash";
import {recordCombinedPurchase,registerVoidReceipt,createCashEntry,addInventoryAsset,moveInventoryAsset} from "@/lib/kelapa-go-operations";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
const s=(f:FormData,k:string)=>String(f.get(k)||"");
export async function refreshPurchaseCashAction(){
 await requireActor(["owner","admin"]);
 const wallets=await walletBalances();
 const balance=(wallet:"SMALL"|"LARGE")=>{const w=wallets.find(x=>x.wallet===wallet);return w?.balance==null?null:Number(w.balance);};
 return {SMALL:balance("SMALL"),LARGE:balance("LARGE")};
}
export async function combinedPurchaseAction(_previous:{error:string},f:FormData):Promise<{error:string}>{
 const actor=await requireActor(["owner","admin"]);
 let lines:unknown;try{lines=JSON.parse(s(f,"lines"));}catch{return {error:"Grade tidak valid."};}
 if(!Array.isArray(lines))return {error:"Grade tidak valid."};
 try{await recordCombinedPurchase({
  requestKey:s(f,"requestKey"),supplierId:s(f,"supplierId"),date:s(f,"date"),note:s(f,"note"),paymentStatus:s(f,"paymentStatus"),smallPayment:Number(s(f,"smallPayment")),largePayment:Number(s(f,"largePayment")),
  lines:lines.map(x=>({gradeId:String(x.gradeId||""),quantity:Number(x.quantity),unitPrice:Number(x.unitPrice),
   passed:Number(x.passed),rejected:Number(x.rejected)}))
 },actor.id);}catch(error){if(!(error instanceof BusinessError))console.error("go.purchase.failed",{code:typeof error==="object"&&error!==null&&"code" in error?String(error.code):"unknown"});return {error:error instanceof BusinessError?error.message:"Pembelian tidak dapat disimpan karena kesalahan sistem. Coba lagi atau laporkan ke pengelola."};}
 revalidatePath("/cash");revalidatePath("/expenses");revalidatePath("/owner/finance");revalidatePath("/procurement");revalidatePath("/qc");revalidatePath("/production");revalidatePath("/dashboard");revalidatePath("/owner");
 redirect("/procurement?success=1");
}
export async function dailyProductionAction(_f:FormData){
 await requireActor(["owner","admin"]);
 redirect("/production?error="+encodeURIComponent("Form produksi lama tidak berlaku. Muat ulang halaman dan pilih grade."));
}
export async function voidReceiptAction(f:FormData){
 const actor=await requireActor(["owner","admin"]);
 await safeWrite("/invoices",()=>registerVoidReceipt({number:s(f,"number"),reason:s(f,"reason")},actor.id));
 revalidatePath("/invoices");revalidatePath("/orders");redirect("/invoices?success=1");
}
export async function newCashEntryAction(f:FormData){
 const actor=await requireActor(["owner","admin"]);
 const direction=s(f,"direction");
 if(direction!=="IN"&&direction!=="OUT")redirect("/cash?error=Arah%20kas%20tidak%20valid");
 await safeWrite("/cash",()=>createCashEntry({key:s(f,"requestKey")||randomUUID(),date:s(f,"date"),
  direction,wallet:s(f,"wallet") as "SMALL"|"LARGE",category:s(f,"category"),amount:Number(f.get("amount")),description:s(f,"description"),assetName:s(f,"assetName"),assetQuantity:Number(f.get("assetQuantity")),assetVendor:s(f,"assetVendor")},actor.id));
 revalidatePath("/cash");revalidatePath("/procurement");revalidatePath("/owner/finance");revalidatePath("/inventory");revalidatePath("/dashboard");revalidatePath("/owner");redirect("/cash?success=1");
}
export async function newAssetAction(f:FormData){
 const actor=await requireActor(["owner","admin"]);
 await safeWrite("/inventory",()=>addInventoryAsset({name:s(f,"name"),quantity:Number(f.get("quantity")),note:s(f,"note")},actor.id));
 revalidatePath("/inventory");redirect("/inventory?success=1");
}
export async function assetMovementAction(f:FormData){
 const actor=await requireActor(["owner","admin"]);
 await safeWrite("/inventory",()=>moveInventoryAsset({id:s(f,"assetId"),date:s(f,"date"),kind:s(f,"kind"),
  quantity:Number(f.get("quantity")),outletId:s(f,"outletId"),note:s(f,"note")},actor.id));
 revalidatePath("/inventory");redirect("/inventory?success=1");
}

export async function openingCashAction(f:FormData){
 const actor=await requireOwner();
 const amount=s(f,"amount");
 if(!/^[0-9]+$/.test(amount))redirect("/cash?error=Saldo%20awal%20tidak%20valid");
 await safeWrite("/cash",()=>setOpeningBalance({wallet:s(f,"wallet"),amount:Number(amount),reason:s(f,"reason")},actor.id));
 revalidatePath("/cash");revalidatePath("/procurement");revalidatePath("/owner/finance");revalidatePath("/owner");redirect("/cash?success=1");
}
