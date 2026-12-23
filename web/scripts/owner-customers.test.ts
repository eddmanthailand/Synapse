import test from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node native TypeScript loader requires a file extension.
import {validateCustomers,previewCustomers,phoneKey} from "../src/lib/owner-customers.ts";
// @ts-expect-error Node native TypeScript loader requires a file extension.
import {extractTabularCustomers} from "../src/lib/owner-customer-import-file.ts";
const old=validateCustomers([{display_name:"วินัย",phone:"081-234-5678",email:"winai@example.com",company:"ร้านเอ"}])[0];
const existing=[{...old,id:"existing-id"}];
test("normalize exact contact, never merge or overwrite",()=>{
 assert.equal(phoneKey("+66 81 234 5678"),"0812345678");
 const r=previewCustomers(validateCustomers([{display_name:"คุณวินัย",phone:"+66 81 234 5678",email:"WINAI@EXAMPLE.COM"}]),existing)[0];
 assert.equal(r.status,"existing");assert.deepEqual(r.matches,["existing-id"]);
});
test("same name/company and conflicting contact are ambiguous",()=>{
 for(const raw of [{display_name:"วินัย"},{display_name:"ชื่ออื่น",company:"ร้านเอ"},{display_name:"คนใหม่",phone:"0812345678",email:"other@example.com"}]){
  assert.equal(previewCustomers(validateCustomers([raw]),existing)[0].status,"review");
 }
});
test("batch duplicates are not auto imported; unrelated customer can be selected",()=>{
 const rows=previewCustomers(validateCustomers([{display_name:"ร้านบี",phone:"0821234567"},{display_name:"ร้านซี",phone:"+66821234567"},{display_name:"ร้านดี"}]),existing);
 assert.deepEqual(rows.map(r=>r.status),["review","review","new"]);
});
test("validation rejects missing names, unreasonable batches and malformed contacts",()=>{
 for(const raw of [[],[{email:"a@b.c"}],Array(101).fill({display_name:"A"}),[{display_name:"A",email:"nope"}],[{display_name:"A",phone:"a"}]])assert.throws(()=>validateCustomers(raw));
});
test("extract CSV quoted and XLSX sparse columns locally without sending payload to model",()=>{
 const csv=extractTabularCustomers("test.csv",'ชื่อลูกค้า,เบอร์โทร,หมายเหตุ\r\n"วินัย, ชัย",0812345678,"บรรทัด 1\nบรรทัด 2"');
 assert.deepEqual(csv,[{display_name:"วินัย, ชัย",phone:"0812345678",notes:"บรรทัด 1\nบรรทัด 2"}]);
 const xlsx=extractTabularCustomers("test.xlsx","sheet1.xml\nA1: ชื่อลูกค้า | B1: เบอร์โทร | C1: อีเมล\nA2: วินัย | C2: a@example.com");
 assert.deepEqual(xlsx,[{display_name:"วินัย",email:"a@example.com"}]);
 assert.throws(()=>extractTabularCustomers("test.xlsx","sheet1.xml\nA1: name\nA2: A\nsheet2.xml\nA1: name\nA2: B"));
});
