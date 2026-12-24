import assert from "node:assert/strict";
import test from "node:test";
// @ts-expect-error Node native type stripping requires explicit extension.
import {filterJobs,summarizeJobs,balance,validateJobAction,parseJobFilters,type Job} from "../src/lib/owner-jobs.ts";
const id="11111111-1111-1111-1111-111111111111", version="2026-12-23T00:00:00.000Z";
const j:Job={id,job_number:"JOB-000001",customer_id:id,customer_name:"วินัย",conversation_ref:"chat",narrative:"เสื้อ\nสีดำ",quantity:100,unit:"ตัว",total_satang:50000,due_date:"2026-12-24",status:"in_progress",steps:[{id,assignee:"พี่วินัย",step:"ตัด",done:false},{id,assignee:"พี่วินัย",step:"เย็บ",done:false}],payments:[{id,kind:"receipt",amount:10000,date:"2026-12-23",reason:"",evidence:[],verified:true},{id,kind:"refund",amount:-2000,date:"2026-12-23",reason:"คืนส่วนต่าง",evidence:[],verified:true},{id,kind:"receipt",amount:5000,date:"2026-12-23",reason:"",evidence:[],verified:false}],events:[],created_at:version,updated_at:version};
test("assignee workload counts unique jobs and separates units",()=>{const jobs=[j,{...j,id:"2",quantity:5,unit:"ชุด"},{...j,id:"3",status:"delivered" as const},{...j,id:"4",steps:j.steps.map(s=>({...s,done:true}))}];const result=filterJobs(jobs,{assignee:"วินัย",pending_step:true,open:true});assert.equal(result.length,2);assert.equal(summarizeJobs(result).quantities["ตัว"],100);assert.equal(summarizeJobs(result).quantities["ชุด"],5);});
test("signed verified balances and date range",()=>{assert.deepEqual(balance(j),{received:8000,due:42000});assert.equal(filterJobs([j],{due_from:"2026-12-24",due_to:"2026-12-24",balance_due:true}).length,1);assert.equal(filterJobs([j],{due_from:"2026-12-25"}).length,0);});
test("reject missing confirmation/version, fractional or incorrect payments, invalid date",()=>{const a={action:"add_payment",id,expected_updated_at:version,confirmed:true,kind:"refund",amount:-100,date:"2026-12-23",reason:"คืนเงิน"};assert.equal(validateJobAction(a).payload.amount,-100);for(const patch of [{confirmed:false},{expected_updated_at:undefined},{amount:1},{amount:-1.5},{reason:""},{date:"2026-02-31"},{evidence:[{url:"javascript:alert(1)"}]}])assert.throws(()=>validateJobAction({...a,...patch}));});
test("only exact existing job with version can change step",()=>{const a={action:"set_step_done",id,expected_updated_at:version,confirmed:true,step_id:id,done:true};assert.equal((validateJobAction(a).payload as Record<string,unknown>).done,true);assert.throws(()=>validateJobAction({...a,step_id:"wrong"}));});
test("create request needs stable customer id and request id",()=>{const a={action:"create_request",request_id:id,customer_id:id,customer_name:"วินัย",confirmed:true,narrative:"เสื้อ\nสีดำ",quantity:5,unit:"ตัว",total_satang:null};assert.equal((validateJobAction(a).payload as Record<string,unknown>).request_id,id);assert.throws(()=>validateJobAction({...a,request_id:undefined}));assert.throws(()=>validateJobAction({...a,customer_id:"name"}));});
test("filter query validation",()=>{assert.deepEqual(parseJobFilters(new URLSearchParams("open=true&assignee=วินัย&pending_step=true")),{open:true,assignee:"วินัย",pending_step:true});assert.throws(()=>parseJobFilters(new URLSearchParams("due_to=2026-02-31")));});
// @ts-expect-error Node native type stripping requires explicit extension.
import {evidenceObjectPath,inspectEvidenceFile,evidenceDownloadHref} from "../src/lib/owner-job-evidence.ts";
test("evidence path is tenant/job/file scoped and rejects traversal",()=>{assert.equal(evidenceObjectPath(id,id,id),[id,id,id].join("/"));assert.throws(()=>evidenceObjectPath(id,id,"../other"));assert.equal(evidenceDownloadHref(id,id),"/api/admin/owner-jobs/evidence?job="+id+"&file="+id);});
test("evidence file magic, claimed MIME, and size",async()=>{const png=new Uint8Array([137,80,78,71,13,10,26,10,1]);assert.deepEqual(await inspectEvidenceFile(new File([png],"test.png",{type:"image/png"})),{name:"test.png",content_type:"image/png",bytes:9});const pdf=new File(["%PDF-1.7\n"],"test.pdf",{type:"application/pdf"});assert.equal((await inspectEvidenceFile(pdf)).content_type,"application/pdf");await assert.rejects(inspectEvidenceFile(new File(["<svg>"],"test.png",{type:"image/png"})));await assert.rejects(inspectEvidenceFile(new File([png],"test.pdf",{type:"application/pdf"})));await assert.rejects(inspectEvidenceFile(new File([new Uint8Array(10000001)],"big.png",{type:"image/png"})));});
test("untrusted metadata cannot masquerade as server-owned file evidence",()=>{assert.throws(()=>validateJobAction({action:"add_event",id,expected_updated_at:version,confirmed:true,message:"done",visibility:"internal",evidence:[{file:{id,name:"other.pdf",content_type:"application/pdf",bytes:10}}]}));});

import {normalizeJobNumbers,describeJobProposalFields,completeJobEdit,resolveJobStep,thaiJobTime} from "../src/lib/owner-job-assistant";
test("model job number normalization is limited to unambiguous integer strings",()=>{assert.deepEqual(normalizeJobNumbers({jobAction:{quantity:"100",total_satang:null,amount:"-250",unit:"ใบ"}}),{jobAction:{quantity:100,total_satang:null,amount:-250,unit:"ใบ"}});assert.deepEqual(normalizeJobNumbers({jobAction:{quantity:"100 ใบ",amount:"10.2"}}),{jobAction:{quantity:"100 ใบ",amount:"10.2"}});});

test("job preview hides internal IDs and shows actual quantity and baht",()=>{const rows=describeJobProposalFields({customer_id:"id",customer_name:"QA test",quantity:100,unit:"ใบ",total_satang:700000});assert.deepEqual(rows,[{label:"ลูกค้า",after:"QA test"},{label:"จำนวน",after:"100 ใบ"},{label:"ยอดงาน",after:"7,000.00 บาท"}]);});

test("partial job edit fills only omitted fields from exact job and preserves explicit null",()=>{const existing={id:"one",customer_name:"QA",narrative:"เดิม",quantity:100,total_satang:700000,due_date:"2027-01-15"};const action={action:"edit_details",id:"one",due_date:null};assert.deepEqual(completeJobEdit(action,existing),{...action,customer_name:"QA",narrative:"เดิม",quantity:100,total_satang:700000});assert.deepEqual(completeJobEdit(action,{...existing,id:"two"}),action);});

test("only unique exact named step may repair model-supplied ID",()=>{const job={id:"j",steps:[{id:"true",step:"ตัดผ้า",assignee:"QA ตัด",done:false},{id:"other",step:"ตัดผ้า",assignee:"ทีมอื่น",done:false}]};const action={action:"set_step_done",id:"j",step_id:"invalid",step_name:"ตัดผ้า",assignee:"QA ตัด",done:true};assert.equal(resolveJobStep(action,job).step_id,"true");assert.equal(resolveJobStep({...action,assignee:""},job).step_id,"invalid");});

test("job audit time uses Bangkok timezone",()=>{assert.match(thaiJobTime("2026-12-24T14:06:58Z")??"",/21:06:58/);});

import {resolveJobPayment,jobProposalFields} from "../src/lib/owner-job-assistant";
test("payment verification uses only actual unique amount and date; ambiguous or mismatched IDs fail",()=>{
 const payment={id:"p1",amount:200000,date:"2026-12-24",kind:"receipt" as const,verified:false,reason:"",evidence:[]};
 const job:Job={...j,id:"j",payments:[payment,{...payment,id:"p2",date:"2026-12-23"}]};
 const action={action:"verify_payment",id:"j",payment_date:"2026-12-24",payment_amount:200000};
 assert.equal(resolveJobPayment({...action,payment_id:"unknown"},job).payment_id,"p1");
 assert.equal(resolveJobPayment({...action,payment_date:"2026-12-22",payment_id:"p1"},job).payment_id,undefined);
 assert.equal(resolveJobPayment(action,{...job,payments:[...job.payments,{...payment,id:"p3"}]}).payment_id,undefined);
 assert.match(JSON.stringify(jobProposalFields({...action,payment_id:"p1"},job)),/2,000.00/);
});

import {paymentVerificationNoop,compactJob} from "../src/lib/owner-job-assistant";
test("verified payment no-op uses actual balance, not another write",()=>{
 const job:Job={...j,id:"mock-job",job_number:"JOB-TEST",total_satang:700000,payments:[{id:"receipt-1",kind:"receipt",date:"2026-12-24",amount:200000,verified:true,evidence:[],reason:""}]};
 const action={action:"verify_payment",id:job.id,payment_id:"receipt-1"};
 const response=paymentVerificationNoop(action,job)!;assert.match(response,/2,000.00/);assert.match(response,/5,000.00/);assert.match(response,/ไม่ต้องบันทึกซ้ำ/);
 assert.equal(compactJob(job).balance_due_satang,500000);assert.equal(compactJob(job).verified_received_satang,200000);
 assert.equal(paymentVerificationNoop(action,{...job,payments:[{...job.payments[0],verified:false}]}),null);
});
