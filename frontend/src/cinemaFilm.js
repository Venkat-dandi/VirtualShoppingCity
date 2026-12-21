// Three original looping shorts, drawn directly onto the projection surface.
// All motion comes from the screening clock so joining midway gives the same frame.
export function drawShort(ctx,room,time){
  const w=ctx.canvas.width,h=ctx.canvas.height;
  const palettes=[["#162440","#ce7776","#fbd3a2"],["#173857","#dfaa79","#ffedd4"],["#080d29","#352964","#ffba82"]];
  const [night,horizon,sun]=palettes[room],t=time%120;
  const sky=ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,night);sky.addColorStop(.74,horizon);sky.addColorStop(1,night);
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  function circle(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  if(room===0){
    circle(w*.72,h*.38,33,sun);
    for(let layer=0;layer<3;layer++){
      const step=31+layer*12,shift=t*(layer+1)*8;
      for(let i=Math.floor(shift/step);i<Math.ceil((w+shift)/step)+1;i++){
        const x=i*step-shift,y=h*(.52+layer*.1)-(.5+.5*Math.sin(i*12.89+layer))*48;
        ctx.fillStyle=["#795f77","#4d4963","#2b334b"][layer];ctx.fillRect(x,y,step-3,h-y);
        ctx.fillStyle="#dec18b";for(let j=6;j<step-6;j+=10)ctx.fillRect(x+j,y+7,3,5);
      }
    }
    for(let i=0;i<5;i++){let x=i*180-(t*80%180);ctx.fillStyle="#141f31";ctx.fillRect(x,0,6,h);}
    ctx.fillStyle="#131c29";ctx.fillRect(0,h*.91,w,6);
  }else if(room===1){
    circle(w*.36,h*.41,27,sun);
    for(let k=0;k<11;k++){
      ctx.beginPath();
      for(let x=0;x<=w+4;x+=4){
        const y=h*.49+k*11+Math.sin(x*.012+t*.6+k*.61)*(3+k*.75)+Math.sin(x*.03-t*.75)*2;
        if(!x)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();
      ctx.fillStyle="hsl("+(189+k*1.4)+" 35% "+(51-k*3)+"%)";ctx.fill();ctx.strokeStyle="#abc4bf";ctx.lineWidth=.8;ctx.stroke();
    }
    const x=(w*.32+t*2)%w,y=h*.55+Math.sin(t)*2;
    ctx.fillStyle="#eee1c1";ctx.beginPath();ctx.moveTo(x,y-28);ctx.lineTo(x-14,y-3);ctx.lineTo(x,y-3);ctx.fill();
    ctx.fillStyle="#483c3d";ctx.fillRect(x-17,y,24,3);
  }else{
    for(let i=0;i<95;i++)circle((i*79+t*(1+i%3))%w,(i*127)%h,.5+(i%4)*.26,"#f3e5db");
    const x=w*.58+Math.sin(t*.05236)*44,y=h*.51;
    const globe=ctx.createRadialGradient(x-21,y-18,1,x,y,62);
    globe.addColorStop(0,"#ffe6b9");globe.addColorStop(.52,"#dd936e");globe.addColorStop(1,"#3c3056");
    circle(x,y,62,globe);ctx.beginPath();ctx.ellipse(x,y,95,15,-.27,0,Math.PI);ctx.lineWidth=6;ctx.strokeStyle="#e3b59b";ctx.stroke();
    circle(w*.17+Math.sin(t*.1047)*56,h*.21+Math.cos(t*.1047)*13,8,"#c3c7db");
  }
}
