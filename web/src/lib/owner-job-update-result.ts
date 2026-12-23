// @ts-expect-error Node native loader uses explicit extension.
import {JOB_STATUS_LABELS,type Job,type JobStep} from "./owner-jobs.ts";
export type JobMutationResult={outcome:"updated"|"already_current"|"conflict";job:Job;current_step?:JobStep|null;state_at?:string|null;actor_id?:string|null;reason?:string;message?:string};
export function mutationMessage(r:JobMutationResult){
 if(r.outcome==="updated")return "บันทึกงานแล้ว";
 const state=r.current_step?r.current_step.assignee+" · "+r.current_step.step+" · "+(r.current_step.done?"เสร็จแล้ว":"ยังไม่เสร็จ"):JOB_STATUS_LABELS[r.job.status];
 const date=r.state_at?new Date(r.state_at):null;
 const at=date&&!Number.isNaN(date.getTime())?" ("+date.toLocaleString("th-TH",{timeZone:"Asia/Bangkok"})+" น.)":" (ไม่มีเวลาบันทึกเฉพาะสถานะเดิม)";
 const label=r.job.job_number||r.job.customer_name;
 if(r.outcome==="already_current"&&r.reason==="request_exists")return label+" มีคำขอนี้แล้ว"+at+" เก็บข้อมูลเดิมไว้ ไม่บันทึกซ้ำ";
 return r.outcome==="already_current"?label+" มีสถานะนี้แล้ว: "+state+at+" เก็บข้อมูลเดิมไว้ ไม่บันทึกซ้ำ":
 label+" มีข้อมูลล่าสุด: "+state+at+" ข้อมูลที่ยืนยันไว้ไม่ตรงกับปัจจุบัน กรุณาตรวจสอบและยืนยันคำสั่งใหม่";
}
