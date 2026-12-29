// An animated, translucent wire surface drawn locally. No camera or sound input.
export function mountOrb(canvas) {
  const ctx=canvas.getContext('2d'), media=matchMedia('(prefers-reduced-motion: reduce)');
  let t=0,last=0,frame=0,W,H,active=0,seed=717;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const dust=Array.from({length:265},()=>[rand(),rand(),rand(),rand()]);
  const {PI,sin,cos,pow}=Math, tau=PI*2;
  function glow(x,y,r,stops){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    stops.forEach(([n,c])=>g.addColorStop(n,c));
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function draw(now=0) {
    if(!canvas.isConnected) return;
    frame=requestAnimationFrame(draw);
    if(document.hidden || (last && (media.matches||now-last<(active>.05?43:64)))) return;
    const state=canvas.dataset.state;
    const amp=state==='speaking'?1:state==='listening'?.54:state==='thinking'?.35:0;
    active+=(amp-active)*.17;
    t+=Math.min(80,now-last)*.00042*(.8+active*1.75);
    last=now||1;
    ctx.clearRect(0,0,W,H);
    ctx.globalCompositeOperation='source-over';
    dust.forEach(([x,y,a,b])=>{
      const bright=(.25+pow(a,5)*.71)*(.82+.18*sin(t*3+b*20));
      ctx.fillStyle='rgba(210,211,255,'+bright+')';
      ctx.beginPath();ctx.arc(x*W,(y*H+.009*H*sin(t+b*8)),.28+b*b*.87,0,tau);ctx.fill();
    });
    ctx.save();
    ctx.translate(W*.5,H*.5);
    let r=Math.min(H*.321,W*.305);
    ctx.scale(r,r);
    ctx.globalCompositeOperation='lighter';
    glow(0,.03,1.79,[[0,'#3a2aab96'],[.48,'#4724bb50'],[.68,'#484cd51a'],[1,'#230c9400']]);
    // Low, flowing sound ribbons in the distance.
    for(let k=0;k<2;k++){
      for(let j=0;j<34;j++){
        const f=j/33;
        ctx.beginPath();
        for(let i=-120;i<=120;i++){
          const x=i/47;
          let y=.18+.36*sin(x*2+t*.54+f*1.35+k*2.9)+.12*sin(x*3+2*f-t*.5)+.1*f;
          ctx.lineTo(x,y);
        }
        ctx.lineWidth=.003;
        ctx.strokeStyle=k?'#9e68ff23':'#568aff26';ctx.stroke();
      }
    }
    ctx.scale(1+.016*sin(3*t)+active*.035*sin(t*9),1+.025*cos(3*t)+active*.043*cos(12*t));
    glow(-.48,-.38,.94,[[0,'#527fff91'],[.58,'#2158f23d'],[1,'#007dff00']]);
    glow(.43,.34,.96,[[0,'#8d38f796'],[.52,'#9423fa52'],[1,'#bd23ef00']]);
    // Smoothly rotating bands over a spherical hull.
    ctx.rotate(-.35+.15*sin(t));
    for(let layer=0;layer<4;layer++){
      ctx.save();ctx.rotate([0,1.3,2.67,-.5][layer]+.22*cos(t*.7+layer));
      const grad=ctx.createLinearGradient(-1,-.52,.9,.54);
      const colors=[
        ['#70e5ff','#6acfff','#789aff','#ed99ff'],
        ['#dbc1ff','#bd72ff','#695bff','#97d8ff'],
        ['#ff98f9','#dc78ff','#9773ff','#68efff'],
        ['#53cfff','#e6f3ff','#9ca8ff','#ffaff9']
      ][layer];colors.forEach((c,i)=>grad.addColorStop(i/3,c));
      ctx.strokeStyle=grad;
      const phase=t*(layer%2?-1:1)+layer*1.59;
      let n=layer===3?84:65;
      for(let j=0;j<n;j++){
        const f=j/(n-1), phi=f*PI;
        ctx.beginPath();
        for(let i=0;i<=124;i++){
          const a=i/124*tau;
          const waves=.052*sin(3*a+phase)+.028*cos(2*a-phase*1.45+phi)+active*.027*sin(7*a-t*7+phi);
          const radius= .9+waves+(.07+.016*layer)*cos(phi+2*a+.7*sin(phase));
          const y=radius*sin(a),x=radius*cos(a);
          const twist=.51*sin(2*a+phase)+.34*sin(3*a-phase*.6)+.12*cos(a+phase);
          const squeeze=layer===3?.66:.79;
          const xx=x*(1-.05*sin(2*phi+phase));
          const yy=y*(1-squeeze*pow(sin(phi+twist*.8),2))+.22*sin(2*phi+twist+phase)*cos(a);
          ctx.lineTo(xx,yy);
        }
        ctx.closePath();ctx.lineWidth=(layer===3?.004:.0036);
        ctx.globalAlpha=(.16+.14*pow(sin(phi),2))*(layer===3?.80:1);ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha=1;
    for(let i=0;i<dust.length;i++){
      const [a,b,c,d]=dust[i],p=tau*a+t*(d-.5)*.5;
      const rad=.45+.79*b+.055*sin(p*4+t+c);
      ctx.fillStyle='rgba(202,207,255,'+(c*c*.75)+')';
      ctx.beginPath();ctx.arc(rad*cos(p),rad*sin(p),.003+.0035*d,0,tau);ctx.fill();
    }
    ctx.restore();
  }
  function size(){
    const d=Math.min(devicePixelRatio||1.5,1.65);
    W=canvas.clientWidth;H=canvas.clientHeight;
    canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);ctx.setTransform(d,0,0,d,0,0);
    last=0;
  }
  const watch=new ResizeObserver(size);watch.observe(canvas);size();draw();
  return ()=>{cancelAnimationFrame(frame);watch.disconnect()};
}
