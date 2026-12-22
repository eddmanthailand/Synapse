"use client";
import {createContext,useContext,useEffect,useId,useRef,useState,type ReactNode} from "react";

type Request={message:string;action:()=>void;title:string;confirmLabel:string};
type Confirm=(message:string,action:()=>void,title?:string,confirmLabel?:string)=>void;
const ConfirmContext=createContext<Confirm|null>(null);
export function useConfirmAction(){
  const confirm=useContext(ConfirmContext);
  if(!confirm)throw new Error("Missing confirmation provider");
  return confirm;
}
export default function ConfirmActionProvider({children}:{children:ReactNode}){
 const [pending,setPending]=useState<Request|null>(null);
 const dialog=useRef<HTMLDialogElement>(null),titleId=useId(),descriptionId=useId();
 useEffect(()=>{if(pending&&dialog.current&&!dialog.current.open)dialog.current.showModal()},[pending]);
 function dismiss(){dialog.current?.close();setPending(null)}
 return <ConfirmContext.Provider value={(message,action,title="ยืนยันการลบ",confirmLabel="ยืนยันการลบ")=>setPending({message,action,title,confirmLabel})}>
  {children}
  {pending&&<dialog ref={dialog} className="workspace-confirm-dialog" aria-labelledby={titleId} aria-describedby={descriptionId} onCancel={e=>{e.preventDefault();dismiss()}}>
    <div className="workspace-confirm-icon" aria-hidden="true">!</div><h2 id={titleId}>{pending.title}</h2><p id={descriptionId}>{pending.message}</p><div className="workspace-confirm-actions"><button type="button" className="pin-secondary" onClick={dismiss}>ยกเลิก</button><button type="button" className="workspace-confirm-danger" onClick={()=>{const action=pending.action;dismiss();action()}}>{pending.confirmLabel}</button></div>
  </dialog>}
 </ConfirmContext.Provider>
}
