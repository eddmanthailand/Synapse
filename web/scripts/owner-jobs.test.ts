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

import {applyWorkflow,workflowRows,validateWorkflow} from "../src/lib/owner-jobs";
const step2="22222222-2222-2222-2222-222222222222",step3="33333333-3333-3333-3333-333333333333";
const workflowJob:Job={...j,steps:[{...j.steps[0],id,done:true,state_changed_at:version},{...j.steps[1],id:step2,done:false}]};
test("workflow reorders changes assignee, preserves stable IDs and finished audit, creates new step",()=>{
 const before=workflowRows(workflowJob), rows=validateWorkflow([{...before[1],assignee:"ทีมใหม่"},{...before[0]},{step:"แพ็ก",assignee:"",skipped:false}]);
 const result=applyWorkflow(workflowJob,rows,()=>step3);
 assert.equal(result.changed,true);assert.equal(result.steps[0].id,step2);assert.equal(result.steps[0].assignee,"ทีมใหม่");assert.equal(result.steps[1].state_changed_at,version);assert.equal(result.steps[1].done,true);assert.equal(result.steps[2].id,step3);
 assert.match(JSON.stringify(jobProposalFields({action:"edit_workflow",workflow:rows},workflowJob)),/ทีมใหม่/);
 assert.equal(applyWorkflow(workflowJob,before).changed,false);
});
test("workflow rejects unknown, omitted, duplicate IDs and skipping completed, keeps others intact",()=>{
 const rows=workflowRows(workflowJob);
 assert.throws(()=>applyWorkflow(workflowJob,[rows[0]]));
 assert.throws(()=>validateWorkflow([rows[0],rows[0]]));
 assert.throws(()=>applyWorkflow(workflowJob,[...rows,{id:step3,step:"คนนอก",assignee:"",skipped:false}]));
 assert.throws(()=>applyWorkflow(workflowJob,[{...rows[0],skipped:true},rows[1]]));
 const skipped=applyWorkflow(workflowJob,[rows[0],{...rows[1],skipped:true}]).steps;
 assert.equal(filterJobs([{...workflowJob,steps:skipped}],{pending_step:true}).length,0);
 assert.throws(()=>applyWorkflow({...workflowJob,status:"delivered"},rows));
});
test("workflow validates typed action and explicit confirmation",()=>{
 const a={action:"edit_workflow",id,expected_updated_at:version,confirmed:true,workflow:workflowRows(workflowJob)};
 assert.deepEqual(validateJobAction(a).payload.workflow,a.workflow);assert.throws(()=>validateJobAction({...a,confirmed:false}));
 assert.throws(()=>validateJobAction({...a,workflow:[{step:"",assignee:"",skipped:false}]}));
});

import {jobPhoto} from "../src/lib/owner-jobs";
test("job product image uses latest photo audit only, old evidence remains and clear hides current",()=>{
 const image={id:step2,name:"job.webp",content_type:"image/webp",bytes:32};
 const event={id,at:version,message:"photo",visibility:"internal" as const,kind:"job_photo_changed",evidence:[{file:image}],after:{source:"catalog",product_id:id,image_id:step3}};
 assert.equal(jobPhoto({...j,events:[event]})?.file.id,step2);
 assert.equal(jobPhoto({...j,events:[event,{...event,id:step3,kind:"add_event",evidence:[]} ]})?.file.id,step2);
 assert.equal(jobPhoto({...j,events:[event,{...event,id:step3,evidence:[],after:{source:"clear"}}]}),null);
 const action={action:"set_job_photo",id,expected_updated_at:version,confirmed:true,source:"catalog",product_id:id,image_id:step3};
 assert.equal((validateJobAction(action).payload as Record<string,unknown>).image_id,step3);
 assert.throws(()=>validateJobAction({...action,image_id:"bad"}));
 assert.throws(()=>validateJobAction({...action,source:"other"}));
});

test("customer relink schema validates explicit id and confirmation and previews only customer/link",()=>{
 const a={action:"reassign_customer",id,expected_updated_at:version,confirmed:true,customer_id:step2,customer_name:"EDD"};
 assert.equal(validateJobAction(a).payload.customer_id,step2);assert.throws(()=>validateJobAction({...a,customer_id:"EDD"}));assert.throws(()=>validateJobAction({...a,confirmed:false}));
 const f=jobProposalFields(a,j);assert.deepEqual(f[0],{label:"ลูกค้า",before:"วินัย",after:"EDD"});assert.equal(f.length,2);
});
