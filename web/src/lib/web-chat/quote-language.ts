/** Thai arithmetic words and digits only in explicit quantity expressions.
 * No conversion of size codes, product names, material weights or prices. */
const digits:Record<string,number>={ศูนย์:0,หนึ่ง:1,เอ็ด:1,สอง:2,ยี่:2,สาม:3,สี่:4,ห้า:5,หก:6,เจ็ด:7,แปด:8,เก้า:9};
const places:Record<string,number>={สิบ:10,ร้อย:100,พัน:1000,หมื่น:10000,แสน:100000};
const tokens=Object.keys({...digits,...places}).sort((a,b)=>b.length-a.length).join("|");
function thaiNumber(word:string){
 const list=word.match(new RegExp(tokens,"g"))??[];if(list.join("")!==word)return null;
 let total=0,pending:number|null=null,last=Infinity;
 for(const t of list){if(t in digits){if(pending!==null)return null;pending=digits[t];}
  else {const n=places[t];if(!n||n>=last||pending===0)return null;total+=(pending??1)*n;pending=null;last=n;}}
 const n=total+(pending??0);return Number.isSafeInteger(n)&&n>0?n:null;
}
export function quoteText(text:string){
 const s=text.normalize("NFKC").replace(/\u0e4d\u0e32/g,"ำ").replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-0xe50));
 return s.replace(new RegExp("((?:"+tokens+")+)(?=\\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน|pcs))","g"),word=>String(thaiNumber(word)??word));
}
