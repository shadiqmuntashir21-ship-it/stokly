import {notFound} from "next/navigation";
import {randomUUID} from "node:crypto";
import {BrandLockup} from "@/components/brand";
import {OutletOrderForm} from "@/components/outlet-order-form";
import {portalOutlet,portalProducts} from "@/lib/outlet-portal";
export const dynamic="force-dynamic";
export default async function OutletOrderPage({params}:{params:Promise<{token:string}>}){
 const {token}=await params;const outlet=await portalOutlet(token);if(!outlet)notFound();const products=await portalProducts(outlet.id);
 return <main className="public-order-page"><div className="public-order-card"><BrandLockup/><p className="eyebrow">APLIKASI ORDER OUTLET</p><h1>{outlet.name}</h1><p>Pilih kebutuhan produk hari ini. Harga yang tampil adalah harga yang berlaku untuk outlet ini.</p><OutletOrderForm token={token} products={products} requestKey={randomUUID()}/></div></main>;
}
