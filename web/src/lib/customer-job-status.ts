import {JOB_STATUS_LABELS,type JobStatus} from "./owner-jobs";
export const validStatusJobId=(id:unknown):id is string=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export const customerJobStatusPath=(id:string)=>"/catalog/test/job/"+encodeURIComponent(id);
export type CustomerJobStatus={jobNumber:string;status:string;dueDate:string|null};
// Closed projection. Never serialize the full job, arbitrary narrative/steps,
// employee names, payments, internal events, attachments or customer identifiers.
export function projectCustomerJobStatus(row:{job_number:string|null;status:JobStatus;due_date:string|null}):CustomerJobStatus|null{
 if(!row.job_number||!/^JOB-[0-9]+$/.test(row.job_number)||!Object.hasOwn(JOB_STATUS_LABELS,row.status)||["request","quoted"].includes(row.status))return null;
 return {jobNumber:row.job_number,status:JOB_STATUS_LABELS[row.status],dueDate:row.due_date&&/^\d{4}-\d{2}-\d{2}$/.test(row.due_date)?row.due_date:null};
}
export function customerStatusMessage(status:CustomerJobStatus,url:string){return "อัปเดตสถานะงาน "+status.jobNumber+"\nสถานะ: "+status.status+(status.dueDate?"\nกำหนดส่ง: "+status.dueDate:"")+"\nติดตามงาน: "+url;}