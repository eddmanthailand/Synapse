import test from "node:test";
import assert from "node:assert/strict";
import {projectCustomerJobStatus,customerStatusMessage,validStatusJobId} from "../src/lib/customer-job-status";
test("public job projection discards all internal fields even when provided",()=>{
 const row={job_number:"JOB-000002",status:"in_progress" as const,due_date:null,customer_id:"private-customer",narrative:"secret product specification",steps:[{assignee:"private team"}],payments:[{amount:125000}],events:[{message:"internal note"}]};
 const result=projectCustomerJobStatus(row);assert.deepEqual(result,{jobNumber:"JOB-000002",status:"กำลังดำเนินงาน",dueDate:null});
 const message=customerStatusMessage(result!,"https://example.invalid/status");assert.ok(message.includes("JOB-000002"));for(const secret of ["private","secret","125000","internal"])assert.ok(!message.includes(secret));
});
test("unknown jobs, unconfirmed requests, invalid number and malformed UUID are rejected",()=>{
 assert.equal(projectCustomerJobStatus({job_number:null,status:"request",due_date:null}),null);assert.equal(projectCustomerJobStatus({job_number:"JOB-000002",status:"quoted",due_date:null}),null);assert.equal(projectCustomerJobStatus({job_number:"private employee",status:"confirmed",due_date:null}),null);assert.equal(validStatusJobId("test"),false);
});