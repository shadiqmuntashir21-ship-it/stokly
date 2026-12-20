import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=(path:string)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("supplier grading is the final receiving QC",()=>{
 const form=read("src/components/go-purchase-composer.tsx");
 const action=read("src/app/(private)/go-actions.ts");
 assert.doesNotMatch(form,/Lolos QC<input|Afkir QC<input/);
 assert.match(action,/passed:Number\(x\.quantity\),rejected:0/);
});

test("outlet portal uses revocable hashed links and request staging",()=>{
 const migration=read("database/031_outlet_order_portal.sql");
 const service=read("src/lib/outlet-portal.ts");
 assert.match(migration,/token_hash char\(64\)/);
 assert.match(migration,/status varchar\(16\).*'new','accepted','rejected'/);
 assert.match(service,/createHash\("sha256"\)/);
 assert.doesNotMatch(migration,/\btoken\s+(?:text|varchar)/i);
});

test("outlet prices override standard prices without changing product master",()=>{
 const service=read("src/lib/outlet-portal.ts");
 assert.match(service,/product_price_history/);
 assert.match(service,/h\.outlet_id=\$1/);
 assert.match(service,/COALESCE/);
});
