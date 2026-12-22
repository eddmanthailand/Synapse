/** JPEG SOF parser: only accept bounded, genuine JPEG raster dimensions. */
export function jpegDimensions(bytes:Uint8Array):{width:number;height:number}|null{
 if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return null;
 for(let i=2;i+3<bytes.length;){
  if(bytes[i++]!==255)return null;while(bytes[i]===255)i++;
  const marker=bytes[i++];if(marker===0xda||marker===0xd9)return null;
  if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  const length=(bytes[i]<<8)|bytes[i+1];if(length<2||i+length>bytes.length)return null;
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=7){
   const height=(bytes[i+3]<<8)|bytes[i+4],width=(bytes[i+5]<<8)|bytes[i+6];
   return width>0&&height>0?{width,height}:null;
  }
  i+=length;
 }
 return null;
}
