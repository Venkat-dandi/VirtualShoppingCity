// Pack independent VP8 frames into one short, seekable WebM fixture.
// Headless Chrome can return a header-only file from canvas.captureStream().
export function testReel(frames){
  function element(id,...parts){
    const data=Buffer.concat(parts.map(p=>Buffer.from(p)));
    const size=Buffer.alloc(4);
    size.writeUInt32BE(0x10000000+data.length);
    return Buffer.concat([Buffer.from(id,"hex"),size,data]);
  }
  const header=element("1a45dfa3",element("4286",[1]),element("42f7",[1]),element("42f2",[4]),element("42f3",[8]),
    element("4282","webm"),element("4287",[2]),element("4285",[2]));
  const time=Buffer.alloc(8);
  time.writeDoubleBE(frames.length*100);
  const info=element("1549a966",element("2ad7b1",[15,66,64]),element("4489",time),element("4d80","Tide"),element("5741","Tide"));
  const video=element("e0",element("b0",[2,128]),element("ba",[1,104]));
  const tracks=element("1654ae6b",element("ae",element("d7",[1]),element("73c5",[1]),element("83",[1]),element("86","V_VP8"),video));
  const blocks=frames.map((raw,i)=>{
    const webp=Buffer.from(raw,"base64"),pos=webp.indexOf("VP8 ");
    if(pos<0)throw Error("Expected lossy VP8");
    const payload=webp.subarray(pos+8,pos+8+webp.readUInt32LE(pos+4));
    return element("a3",[129,i*100>>8,i*100&255,128],payload);
  });
  return Buffer.concat([header,element("18538067",info,tracks,element("1f43b675",element("e7",[0]),...blocks))]);
}
