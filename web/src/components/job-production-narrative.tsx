import "./job-production-narrative.css";
import {parseProductionNarrative,productionTotals} from "@/lib/owner-production-draft";
export function JobProductionNarrative({narrative,quantity,unit}:{narrative:string;quantity:number;unit:string}){
 const matrix=parseProductionNarrative(narrative);
 if(!matrix)return <p className="job-production-text">{narrative}</p>;
 const totals=productionTotals(matrix),number=(n:number)=>n.toLocaleString("th-TH");
 return <section className="job-production-matrix" aria-label="รายการผลิต"><div className="job-production-heading"><div><small>รายการผลิต</small><h3>{matrix.name}</h3></div><strong>{number(totals.total)} {unit}</strong></div>
 <div className="job-production-table-scroll" role="region" aria-label={`ตาราง ${matrix.rowLabel} และ ${matrix.columnLabel}`} tabIndex={0}><table className="job-production-table"><thead><tr><th scope="col">{matrix.rowLabel} / {matrix.columnLabel}</th>{matrix.sizes.map(s=><th scope="col" key={s}>{s}</th>)}<th scope="col">รวม</th></tr></thead><tbody>{matrix.rows.map(row=><tr key={row.color}><th scope="row">{row.color}</th>{row.quantities.map((n,i)=><td key={i} className={n===0?"job-zero":""}>{number(n)}</td>)}<td className="job-total">{number(row.quantities.reduce((a,b)=>a+b,0))}</td></tr>)}</tbody><tfoot><tr><th scope="row">รวมทั้งหมด</th>{totals.sizes.map((n,i)=><td key={i}>{number(n)}</td>)}<td>{number(totals.total)}</td></tr></tfoot></table></div>
 {quantity!==totals.total&&<p role="status" className="job-quantity-warning">ยอดรวมรายการผลิต {number(totals.total)} ไม่ตรงกับจำนวนงาน {number(quantity)} {unit} กรุณาตรวจสอบ</p>}</section>;
}
