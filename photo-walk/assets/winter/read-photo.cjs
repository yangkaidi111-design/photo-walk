// Read dimensions and remove photo metadata before embedding. Inputs should
// already be sRGB, upright, opaque stills. No source filenames enter the HTML.
'use strict';
module.exports=function readPhoto(buf,id){
  const bad=msg=>{throw Error(id+' '+msg)};
  const str=(start,n)=>buf.toString('ascii',start,start+n);
  const out=(mime,w,h,data)=>{
    if(!w||!h||Math.max(w,h)>8192||w*h>32e6)bad('分辨率无效或过大，请先导出 8192 像素边长以内、3200 万像素以下的图片');
    return {mime,w,h,data};
  };
  if(buf.length<24)bad('文件过短');
  if(buf.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))&&str(12,4)==='IHDR'){
    const chunks=[buf.subarray(0,8)];
    for(let p=8;p+12<=buf.length;){
      const kind=str(p+4,4),end=p+buf.readUInt32BE(p)+12;
      if(end>buf.length)break;
      if(kind==='acTL')bad('需要静态 PNG');
      if(['IHDR','PLTE','IDAT','IEND','tRNS','sRGB','gAMA','cHRM'].includes(kind))chunks.push(buf.subarray(p,end));
      if(kind==='IEND')return out('png',buf.readUInt32BE(16),buf.readUInt32BE(20),Buffer.concat(chunks));
      p=end;
    }
    bad('PNG 数据不完整');
  }
  if(buf.readUInt16BE(0)===0xffd8){
    const parts=[buf.subarray(0,2)];let w,h;
    for(let p=2;p+4<=buf.length;){
      if(buf[p]!==255)break;
      if(buf[p+1]===255){p++;continue}
      const marker=buf[p+1],end=p+2+buf.readUInt16BE(p+2);
      if(end<=p+3||end>buf.length)break;
      if([192,193,194].includes(marker)){h=buf.readUInt16BE(p+5);w=buf.readUInt16BE(p+7)}
      if(marker===218){
        const eoi=buf.lastIndexOf(Buffer.from([255,217]));
        if(eoi<end)break;
        parts.push(buf.subarray(p,eoi+2));return out('jpeg',w,h,Buffer.concat(parts));
      }
      if(marker!==254&&(marker<224||marker>239||marker===238))parts.push(buf.subarray(p,end));
      p=end;
    }
    bad('请先转存为标准 JPEG');
  }
  if(str(0,4)==='RIFF'&&str(8,4)==='WEBP'){
    const head=Buffer.from(buf.subarray(0,12)),parts=[head];let w,h;
    for(let p=12;p+8<=buf.length;){
      const kind=str(p,4),size=buf.readUInt32LE(p+4),end=p+8+size+(size%2);
      if(end>buf.length)bad('WebP 数据不完整');
      if(kind==='ANIM'||kind==='ANMF')bad('需要静态 WebP');
      if(kind==='VP8X'){
        const ext=Buffer.from(buf.subarray(p,end));ext[8]&=16;parts.push(ext);
      }
      if(kind==='VP8 '){w=buf.readUInt16LE(p+14)&0x3fff;h=buf.readUInt16LE(p+16)&0x3fff}
      if(kind==='VP8L'){const dim=buf.readUInt32LE(p+9);w=1+(dim&0x3fff);h=1+((dim>>>14)&0x3fff)}
      if(['VP8 ','VP8L','ALPH'].includes(kind))parts.push(buf.subarray(p,end));
      p=end;
    }
    const image=Buffer.concat(parts);image.writeUInt32LE(image.length-8,4);
    return out('webp',w,h,image);
  }
  bad('仅支持 JPEG、PNG 或静态 WebP，请先把照片转正并转换为 sRGB');
};
