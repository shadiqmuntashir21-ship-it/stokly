"use server";
import {safeWrite} from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActor } from "@/lib/access";
import {saveProduct,setProductPrice,correctStock,archiveProduct,saveSupplier,archiveSupplier,saveOutlet,archiveOutlet,createOutletGroup,deleteOutlet,setOutletProductPrice} from "@/lib/v2-master";
import {rotateOutletOrderLink} from "@/lib/outlet-portal";
const v=(f:FormData,k:string)=>String(f.get(k)||"");
const n=(f:FormData,k:string)=>Number(f.get(k));
export async function productSave(f:FormData){
 const a=await requireActor(["owner","admin"]);
 await safeWrite("/products",()=>saveProduct({id:v(f,"id")||undefined,name:v(f,"name"),category:v(f,"category"),unit:v(f,"unit"),description:v(f,"description"),minStock:n(f,"minStock")},a.id));
 revalidatePath("/products");redirect("/products?success=1");
}
export async function productPrice(f:FormData){
 const a=await requireActor(["owner","admin"]);
 await safeWrite("/products",()=>setProductPrice(v(f,"id"),n(f,"price"),v(f,"reason"),a.id));
 revalidatePath("/products");redirect("/products?success=1");
}
export async function productStock(f:FormData){
 const a=await requireActor(["owner","admin"]);
 await safeWrite("/products",()=>correctStock(v(f,"id"),n(f,"expected"),n(f,"actual"),v(f,"reason"),a.id));
 revalidatePath("/products");revalidatePath("/dashboard");redirect("/products?success=1");
}
export async function productArchive(f:FormData){
 const a=await requireActor(["owner","admin"]);await safeWrite("/products",()=>archiveProduct(v(f,"id"),a.id));
 revalidatePath("/products");redirect("/products?success=1");
}
export async function supplierSave(f:FormData){
 const a=await requireActor(["owner","admin"]);
 await safeWrite("/suppliers",()=>saveSupplier({id:v(f,"id")||undefined,name:v(f,"name"),phone:v(f,"phone"),address:v(f,"address"),notes:v(f,"notes")},a.id));
 revalidatePath("/suppliers");redirect("/suppliers?success=1");
}
export async function supplierArchive(f:FormData){
 const a=await requireActor(["owner","admin"]);await safeWrite("/suppliers",()=>archiveSupplier(v(f,"id"),a.id));
 revalidatePath("/suppliers");redirect("/suppliers?success=1");
}
export async function outletSave(f:FormData){
 const a=await requireActor(["owner","admin","marketing"]);
 await safeWrite("/outlets",()=>saveOutlet({id:v(f,"id")||undefined,name:v(f,"name"),phone:v(f,"phone"),pic:v(f,"pic"),address:v(f,"address"),lat:v(f,"lat").trim()===""?null:Number(v(f,"lat")),lng:v(f,"lng").trim()===""?null:Number(v(f,"lng")),groupId:v(f,"groupId"),preserveLocation:v(f,"preserveLocation")==="1"},a.id));
 revalidatePath("/outlets");redirect("/outlets?success=1");
}
export async function outletArchive(f:FormData){
 const a=await requireActor(["owner","admin"]);await safeWrite("/outlets",()=>archiveOutlet(v(f,"id"),a.id));
 revalidatePath("/outlets");redirect("/outlets?success=1");
}

export async function outletGroupSave(f:FormData){
 const a=await requireActor(["owner","admin"]);
 await safeWrite("/outlets",()=>createOutletGroup(v(f,"name"),a.id));
 revalidatePath("/outlets");redirect("/outlets?success=1");
}

export async function outletDelete(f:FormData){
 const a=await requireActor(["owner","admin"]);
 if(v(f,"confirm")!=="1")redirect("/outlets?error=Konfirmasi%20hapus%20wajib");
 await safeWrite("/outlets",()=>deleteOutlet(v(f,"id"),a.id));
 revalidatePath("/outlets");revalidatePath("/owner/outlets");redirect("/outlets?success=1");
}
export async function outletPriceSave(f:FormData){
 const a=await requireActor(["owner","admin"]);await safeWrite("/outlets",()=>setOutletProductPrice(v(f,"outletId"),v(f,"productId"),n(f,"price"),v(f,"reason"),a.id));revalidatePath("/outlets");redirect("/outlets?success=1");
}
export async function outletLinkRotate(f:FormData){
 const a=await requireActor(["owner","admin"]);const token=await safeWrite("/outlets",()=>rotateOutletOrderLink(v(f,"outletId"),a.id));redirect("/outlets?portal="+encodeURIComponent(token));
}
