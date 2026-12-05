"use server";
import {requireActor} from "@/lib/access";
import {recordConversion} from "@/lib/coconut-conversion";
import {BusinessError} from "@/lib/operations";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
export async function saveConversion(_prev:{error:string},f:FormData):Promise<{error:string}>{
 const actor=await requireActor(["owner","admin"]);
 try{
  const parsed=JSON.parse(String(f.get("payload")||""));
  if(!parsed||typeof parsed!=="object"||!Array.isArray(parsed.outputs))return {error:"Data hasil tidak valid."};
  await recordConversion({...parsed,requestKey:String(f.get("requestKey")||""),date:String(f.get("date")||""),note:String(f.get("note")||""),expenseIds:f.getAll("expenseId").map(String)},actor.id,actor.role==="owner");
 }catch(e){return {error:e instanceof BusinessError?e.message:"Produksi gagal disimpan. Isian tetap tersedia."};}
 for(const path of ["/production","/products","/orders","/dashboard","/owner","/owner/finance","/qc","/costing","/expenses"])revalidatePath(path);
 redirect("/production?success=1");
}
