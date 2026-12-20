"use server";
import {BusinessError} from "@/lib/operations";
import {submitOutletRequest} from "@/lib/outlet-portal";
export async function submitOutletOrderAction(_prev:{error:string;success:boolean},form:FormData){
 try{
  const raw=JSON.parse(String(form.get("items")||"[]"));
  await submitOutletRequest({token:String(form.get("token")||""),requestKey:String(form.get("requestKey")||""),deliveryDate:String(form.get("deliveryDate")||""),note:String(form.get("note")||""),items:Array.isArray(raw)?raw.map(x=>({productId:String(x.productId||""),quantity:Number(x.quantity)})):[]});
  return {error:"",success:true};
 }catch(e){return {error:e instanceof BusinessError?e.message:"Pesanan belum berhasil dikirim. Silakan coba lagi.",success:false};}
}
