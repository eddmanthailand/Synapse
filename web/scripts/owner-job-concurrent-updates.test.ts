import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import type {Job} from "../src/lib/owner-jobs";
// @ts-expect-error Node native loader requires extension.
import {mutationMessage} from "../src/lib/owner-job-update-result.ts";
const job={id:"job",job_number:"JOB-000001",customer_name:"ลูกค้า",status:"in_progress",updated_at:"2026-12-23T00:00:00Z"} as Job;
test("duplicate step feedback identifies assignee, state, recorded time and preserves prior record",()=>{const text=mutationMessage({outcome:"already_current",job,current_step:{id:"step",assignee:"พี่วินัย",step:"ตัด",done:true},state_at:"2026-12-23T00:00:00Z"});assert.match(text,/พี่วินัย · ตัด · เสร็จแล้ว/);assert.match(text,/07:00:00/);assert.match(text,/ไม่บันทึกซ้ำ/);});
test("legacy status does not invent the time or employee",()=>{const text=mutationMessage({outcome:"already_current",job});assert.match(text,/กำลังดำเนินงาน/);assert.match(text,/ไม่มีเวลาบันทึกเฉพาะสถานะเดิม/);assert.doesNotMatch(text,/พนักงาน/);});
test("conflicting stale status requires new confirmation with actual current state",()=>{assert.match(mutationMessage({outcome:"conflict",job}),/กำลังดำเนินงาน.*ยืนยันคำสั่งใหม่/);});
test("draft SQL uses row lock before duplicate checks and CAS before mutation",()=>{const sql=readFileSync(new URL("../../supabase/drafts/owner_job_concurrent_updates.sql",import.meta.url),"utf8"),lock=sql.indexOf("for update;"),dedup=sql.indexOf("if current_step->'done'=p_payload->'done'"),cas=sql.indexOf("if j.updated_at is distinct from"),mutate=sql.lastIndexOf("select * into j from public.owner_job_mutate");assert.ok(lock>=0&&lock<dedup&&dedup<cas&&cas<mutate);assert.match(sql,/from_done.*to_done/);assert.match(sql,/payment_verified/);assert.match(sql,/before_details,after_details/);assert.match(sql,/state_actor_id',p_owner/);assert.match(sql,/actor_role','owner'/);assert.match(sql,/update public.synapse_test_jobs set steps=j.steps,events=j.events\|\|jsonb_build_array\(audit\),updated_at=at_time/);});
