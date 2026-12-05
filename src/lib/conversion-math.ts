export const WHOLE_SKUS:Record<string,string>={"GRADE-A":"GO-MAKAN-FULL","GRADE-B":"GO-KELAPA-TAR","GRADE-C":"GO-KELAPA-TIPIS"};
export const CONVERSION_SKUS=["GO-SERUT","PRD-003","GO-AIR-KELAPA"] as const;
export const SERUT_GRAMS=110;
export const CUP_MEAT_GRAMS=30;
export type Output={sku:string;quantity:number;share:number};
export type ConversionInput={grade:string;used:number;damaged:number;meat:number;water:number;meatLoss:number;waterLoss:number;cupWater:number;outputs:Output[]};
const integer=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
export function conversionError(d:ConversionInput):string{
 if(![d.used,d.damaged,d.meat,d.water,d.meatLoss,d.waterLoss,d.cupWater].every(integer)||d.used<1||d.damaged>d.used)return "Jumlah atau satuan bahan tidak valid.";
 if(!Array.isArray(d.outputs)||d.outputs.length>3||d.outputs.some(o=>!integer(o.quantity)||o.quantity<1||!Number.isSafeInteger(o.share)||o.share<=0||o.share>10000)||new Set(d.outputs.map(o=>o.sku)).size!==d.outputs.length)return "Rincian hasil tidak valid.";
 const q=(sku:string)=>d.outputs.find(o=>o.sku===sku)?.quantity||0;
 if(d.grade==="GRADE-D"){
  if(d.outputs.some(o=>!(CONVERSION_SKUS as readonly string[]).includes(o.sku)))return "Produk tidak sesuai grade hasil QC.";
  if(q("GO-SERUT")*SERUT_GRAMS+q("PRD-003")*CUP_MEAT_GRAMS+d.meatLoss!==d.meat)return "Neraca daging harus tepat: serut + cup + susut = gram hasil aktual.";
  if(q("PRD-003")*d.cupWater+q("GO-AIR-KELAPA")+d.waterLoss!==d.water)return "Neraca air harus tepat: air cup + air terpisah + susut = mL aktual.";
  if(d.damaged===d.used&&(d.meat||d.water||d.outputs.length))return "Semua kelapa rusak tidak dapat menghasilkan produk jual.";
  if(d.damaged<d.used&&!d.meat&&!d.water)return "Isi hasil penimbangan daging dan air.";
 }else{
  const sku=WHOLE_SKUS[d.grade];
  if(!sku||d.outputs.some(o=>o.sku!==sku)||q(sku)+d.damaged!==d.used||[d.meat,d.water,d.meatLoss,d.waterLoss,d.cupWater].some(Boolean))return "Grade utuh: hasil butir + rusak harus sama dengan jumlah digunakan.";
 }
 if(d.outputs.length&&d.outputs.reduce((s,o)=>s+o.share,0)!==10000)return "Jumlah alokasi biaya harus 100%.";
 return "";
}
export function allocateCents(total:number,shares:number[]):number[]{
 if(!Number.isSafeInteger(total)||total<0||shares.some(x=>!Number.isSafeInteger(x)||x<0||x>10000)||shares.reduce((a,b)=>a+b,0)!==10000)throw new Error("Invalid allocation");
 const items=shares.map((s,i)=>{const p=BigInt(total)*BigInt(s);return {i,base:Number(p/BigInt(10000)),remainder:Number(p%BigInt(10000))}});
 const left=total-items.reduce((n,x)=>n+x.base,0);
 [...items].sort((a,b)=>b.remainder-a.remainder||a.i-b.i).slice(0,left).forEach(x=>x.base++);
 return items.map(x=>x.base);
}
export function receiptCostCents(total:number,accepted:number,consumed:number,taken:number){
 if(!Number.isSafeInteger(total)||total<0||!integer(accepted)||accepted===0||!integer(consumed)||!integer(taken)||consumed+taken>accepted)throw new Error("Invalid batch cost");
 const round=(n:number)=>Number((BigInt(total)*BigInt(n)*BigInt(2)+BigInt(accepted))/(BigInt(accepted)*BigInt(2)));
 return round(consumed+taken)-round(consumed);
}
