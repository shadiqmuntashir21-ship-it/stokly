import test from "node:test";
import assert from "node:assert/strict";
import {conversionError,allocateCents,receiptCostCents,type ConversionInput} from "../src/lib/conversion-math";
const base:ConversionInput={grade:"GRADE-D",used:100,damaged:0,meat:10000,water:20000,meatLoss:400,waterLoss:0,cupWater:150,outputs:[{sku:"GO-SERUT",quantity:60,share:4500},{sku:"PRD-003",quantity:100,share:5000},{sku:"GO-AIR-KELAPA",quantity:5000,share:500}]};
test("one coconut produces multiple output units without mixing units",()=>assert.equal(conversionError(base),""));
test("no double count of cup water or meat",()=>{assert.ok(conversionError({...base,water:19000}));assert.ok(conversionError({...base,meatLoss:0}));});
test("reject wrong grade, overallocated cost and all damaged yields",()=>{assert.ok(conversionError({...base,grade:"GRADE-B"}));assert.ok(conversionError({...base,damaged:100}));assert.ok(conversionError({...base,outputs:base.outputs.map(x=>({...x,share:1}))}));});
test("exact shared costs and receipt rounding",()=>{assert.deepEqual(allocateCents(52000000,[4500,5000,500]),[23400000,26000000,2600000]);assert.equal(allocateCents(101,[3333,3333,3334]).reduce((a,b)=>a+b,0),101);assert.equal(receiptCostCents(100,3,0,1)+receiptCostCents(100,3,1,1)+receiptCostCents(100,3,2,1),100);});
test("whole grade uses only matching product",()=>{assert.equal(conversionError({grade:"GRADE-A",used:10,damaged:1,meat:0,water:0,meatLoss:0,waterLoss:0,cupWater:0,outputs:[{sku:"GO-MAKAN-FULL",quantity:9,share:10000}]}),"");});
