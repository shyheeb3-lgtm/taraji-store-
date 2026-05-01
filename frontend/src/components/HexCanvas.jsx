import { useEffect, useRef } from "react";

const HexCanvas = () => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animId, t = 0;
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener("resize", resize);
    const hexSize = 34;
    const cols = Math.ceil(window.innerWidth  / (hexSize * 1.73)) + 2;
    const rows = Math.ceil(window.innerHeight / (hexSize * 1.5))  + 2;
    const hexes = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        hexes.push({ col:c, row:r, phase:Math.random()*Math.PI*2, speed:0.003+Math.random()*0.004 });

    const drawHex = (x, y, size, alpha, glow) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI/3)*i - Math.PI/6;
        i===0 ? ctx.moveTo(x+size*Math.cos(a), y+size*Math.sin(a)) : ctx.lineTo(x+size*Math.cos(a), y+size*Math.sin(a));
      }
      ctx.closePath();
      ctx.strokeStyle = glow>0.3 ? `rgba(200,151,42,${alpha*1.8})` : `rgba(200,151,42,${alpha*0.55})`;
      ctx.lineWidth   = glow>0.3 ? 1.2 : 0.6;
      ctx.stroke();
      if (glow>0.6) { ctx.fillStyle=`rgba(200,151,42,${glow*0.04})`; ctx.fill(); }
    };

    const draw = () => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      t += 0.008;
      ctx.fillStyle="#0A0C0F"; ctx.fillRect(0,0,canvas.width,canvas.height);
      const grad = ctx.createRadialGradient(canvas.width/2,canvas.height/2,0,canvas.width/2,canvas.height/2,canvas.width*0.55);
      grad.addColorStop(0,"rgba(30,40,60,0.85)"); grad.addColorStop(0.5,"rgba(15,20,30,0.6)"); grad.addColorStop(1,"rgba(5,7,10,0.9)");
      ctx.fillStyle=grad; ctx.fillRect(0,0,canvas.width,canvas.height);
      const pulse = ctx.createRadialGradient(canvas.width/2,canvas.height/2,0,canvas.width/2,canvas.height/2,canvas.width*0.4);
      const pa = 0.04+Math.sin(t*0.8)*0.025;
      pulse.addColorStop(0,`rgba(200,151,42,${pa})`); pulse.addColorStop(0.6,"rgba(200,151,42,0.01)"); pulse.addColorStop(1,"rgba(200,151,42,0)");
      ctx.fillStyle=pulse; ctx.fillRect(0,0,canvas.width,canvas.height);
      hexes.forEach(({ col,row,phase,speed }) => {
        const xOff=(row%2)*hexSize*0.865, x=col*hexSize*1.73+xOff-hexSize, y=row*hexSize*1.5-hexSize;
        const glow=((Math.sin(t*speed*120+phase+col*0.3+row*0.4))+1)/2;
        const dx=x-canvas.width/2, dy=y-canvas.height/2, dist=Math.sqrt(dx*dx+dy*dy);
        const fade=Math.max(0,1-dist/(canvas.width*0.55));
        drawHex(x,y,hexSize-3,fade*0.6,glow*fade);
      });
      const vig=ctx.createRadialGradient(canvas.width/2,canvas.height/2,canvas.height*0.3,canvas.width/2,canvas.height/2,canvas.height*0.9);
      vig.addColorStop(0,"rgba(0,0,0,0)"); vig.addColorStop(1,"rgba(0,0,0,0.7)");
      ctx.fillStyle=vig; ctx.fillRect(0,0,canvas.width,canvas.height);
      animId=requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(animId); window.removeEventListener("resize",resize); };
  }, []);
  return <canvas ref={canvasRef} className="fixed inset-0 z-0 w-full h-full" />;
};

export default HexCanvas;
