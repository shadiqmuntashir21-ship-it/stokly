import {test} from "node:test";
import assert from "node:assert/strict";
import {automaticPurchaseFunding,paymentSplitValid,validPaymentAmount,purchaseFundingError} from "../src/lib/purchase-payment-math";
test("payment status matches cash split",()=>{
 assert.equal(paymentSplitValid("paid",2250000,2250000,0),true);
 assert.equal(paymentSplitValid("paid",2250000,500000,1750000),true);
 assert.equal(paymentSplitValid("partial",2250000,500000,0),true);
 assert.equal(paymentSplitValid("unpaid",2250000,0,0),true);
 assert.equal(paymentSplitValid("paid",2250000,500000,0),false);
 assert.equal(paymentSplitValid("partial",2250000,2250000,0),false);
 assert.equal(paymentSplitValid("unpaid",2250000,100,0),false);
 assert.equal(paymentSplitValid("paid",2250000,2500000,-250000),false);
 assert.equal(validPaymentAmount(1.234),false);
 assert.equal(paymentSplitValid("paid",0.3,0.1,0.2),true);
});

test("Unconfigured cash does not block unpaid purchases but blocks actual payments",()=>{
 const missing={SMALL:null,LARGE:null};
 assert.equal(purchaseFundingError(missing,0,0),"");
 assert.ok(purchaseFundingError(missing,0,1000).includes("Kas Besar"));
 assert.ok(purchaseFundingError(missing,1000,0).includes("Kas Kecil"));
 assert.equal(purchaseFundingError({SMALL:1000,LARGE:null},1000,0),"");
 assert.ok(purchaseFundingError({SMALL:1000,LARGE:500},1000,501).includes("tidak mencukupi"));
 assert.equal(purchaseFundingError({SMALL:1000,LARGE:500},1000,500),"");
 assert.ok(purchaseFundingError({SMALL:0,LARGE:0},1,0));
 assert.equal(purchaseFundingError({SMALL:-100,LARGE:null},0,0),"");
});

test("Automatic funding selects Kas Besar for reported Rp699000 purchase",()=>{
 const available={SMALL:644002.76,LARGE:50000000};
 const plan=automaticPurchaseFunding(available,699000);
 assert.deepEqual(plan,{wallet:"LARGE",small:0,large:699000});
 assert.equal(purchaseFundingError(available,plan.small,plan.large),"");
 assert.equal(paymentSplitValid("paid",699000,plan.small,plan.large),true);
 assert.equal(available.LARGE-plan.large,49301000);
});
test("Automatic funding combines only when needed and refuses insufficient funds",()=>{
 assert.deepEqual(automaticPurchaseFunding({SMALL:100,LARGE:500},90),{wallet:"SMALL",small:90,large:0});
 assert.deepEqual(automaticPurchaseFunding({SMALL:100,LARGE:500},550),{wallet:"BOTH",small:100,large:450});
 const insufficient=automaticPurchaseFunding({SMALL:100,LARGE:500},601);
 assert.ok(purchaseFundingError({SMALL:100,LARGE:500},insufficient.small,insufficient.large));
 assert.deepEqual(automaticPurchaseFunding({SMALL:null,LARGE:500},200),{wallet:"LARGE",small:0,large:200});
});
