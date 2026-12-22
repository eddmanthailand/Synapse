const assistantPath="/admin/owner-assistant-mobile";
self.addEventListener("push",event=>{
 let data={};try{data=event.data?.json()??{};}catch{}
 const title="Synapse · AI ผู้ช่วย";
 event.waitUntil(self.registration.showNotification(title,{
  body:"มีข้อความใหม่ในผู้ช่วยของคุณ",
  icon:"/assistant/icon-192.png",
  data:{path:assistantPath}
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const url=new URL(assistantPath,self.location.origin).href;
  const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  const current=windows.find(c=>c.url===url);
  if(current){await current.focus();return;}
  await self.clients.openWindow(url);
 })());
});
