{
const $=s=>document.querySelector(s);
const enc=s=>'c-'+Array.from(new TextEncoder().encode(s.trim())).map(b=>b.toString(16).padStart(2,'0')).join('');
function dec(h){
  if(!h)return '';
  const m=h.match(/^c-((?:[0-9a-f]{2})+)$/i);
  if(m){try{return new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(m[1].match(/../g).map(x=>parseInt(x,16))))}catch(e){}}
  return h.split('-').filter(Boolean).map(w=>w[0].toUpperCase()+w.slice(1).toLowerCase()).join(' ');
}
let name='Convidado especial';
function setName(el,t){el.textContent='';el.classList.toggle('long',t.length>14);t.split(' & ').forEach((x,i)=>{if(i)el.append(document.createElement('br'));const sp=document.createElement('span');sp.textContent=(i?'& ':'')+x;el.append(sp)})}
function route(){
  const h=decodeURIComponent(location.hash.slice(1));
  if(h==='gerar'){$('#gen').classList.add('on');renderGen();return}
  $('#gen').classList.remove('on');
  const n=(dec(h)||document.body.dataset.nome||'').replace(/\s*\+\s*/g,' & ').replace(/\s+e\s+/i,' & ').trim();name=n||'Convidado especial';
  const pl=/ & /.test(n);
  document.body.classList.toggle('anon',!n);
  ['#gName','#cName','#fName'].forEach(s=>setName($(s),name));
  document.querySelectorAll('.who').forEach(e=>{e.textContent=pl?'VOCÊS SÃO NOSSOS':'VOCÊ É NOSSO';const em=document.createElement('em');em.textContent=pl?'CONVIDADOS ESPECIAIS!':'CONVIDADO ESPECIAL!';e.append(em)});
  $('#gate p').textContent=!n?'Você recebeu um convite especial':pl?'Convite exclusivo para o casal':'Convite exclusivo para';
  if(!n){$('#cName').textContent='VL';$('#fName').textContent=''}
  const msg=(n?(pl?`Olá! Somos ${n.replace(' & ',' e ')} e confirmamos`:`Olá! Sou ${n} e confirmo`):'Olá! Confirmo')+' presença na inauguração da VIP Loc, sábado, dia 12, às 9h.';
  $('#rsvp').href='https://wa.me/5585992718458?text='+encodeURIComponent(msg);
}
addEventListener('hashchange',route);

/* ---------- generator ---------- */
function getBase(){try{return localStorage.getItem('vl-base')||'https://claude.ai/artifact/DziPEgLB6JLKJnawLWie4w'}catch(e){return 'https://claude.ai/artifact/DziPEgLB6JLKJnawLWie4w'}}
function renderGen(){
  const bi=$('#base');if(!bi.value)bi.value=getBase();
  const base=bi.value.trim().split('#')[0];
  const list=$('#names').value.split('\n').map(s=>s.trim()).filter(Boolean);
  const out=$('#out');out.innerHTML='';
  list.forEach(n=>{
    const link=(base||'[cole o link acima]')+'#'+enc(n);
    const row=document.createElement('div');row.className='row';
    const d=document.createElement('div');const b=document.createElement('b');b.textContent=n;const c=document.createElement('code');c.textContent=link;d.append(b,c);
    const cp=document.createElement('button');cp.className='btn ghost';cp.textContent='Copiar link';
    cp.onclick=()=>{navigator.clipboard?.writeText(link).then(()=>{cp.textContent='Copiado ✓';setTimeout(()=>cp.textContent='Copiar link',1500)}).catch(()=>{cp.textContent='Selecione e copie'})};
    const wa=document.createElement('a');wa.className='btn';wa.target='_blank';wa.rel='noopener';wa.textContent='WhatsApp';
    wa.href='https://wa.me/?text='+encodeURIComponent(`${n}, você é nosso convidado especial para a inauguração da VIP Loc! Abra seu convite: ${link}`);
    row.append(d,cp,wa);out.append(row);
  });
}
$('#base').addEventListener('input',e=>{try{localStorage.setItem('vl-base',e.target.value)}catch(_){}renderGen()});
$('#names').addEventListener('input',renderGen);

/* ---------- canvas fx ---------- */
const cv=$('#fx'),cx=cv.getContext('2d');let W=0,H=0,DPR=1;
function size(){DPR=Math.min(devicePixelRatio||1,2);W=cv.clientWidth||innerWidth;H=cv.clientHeight||innerHeight;cv.width=W*DPR;cv.height=H*DPR;cx.setTransform(DPR,0,0,DPR,0,0)}
const ro=new ResizeObserver(size);ro.observe(cv);addEventListener('resize',size);size();
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const P=Array.from({length:230},()=>({x:rnd(),y:rnd(),r:.6+rnd()*2.2,s:.2+rnd()*.8,a:.3+rnd()*.7,vx:0,vy:0,ph:rnd()*6.28}));
const T=Array.from({length:46},()=>({ang:rnd()*6.28,d:rnd(),sp:.5+rnd()*1.2,w:1+rnd()*2.5,hue:rnd()}));
const B=Array.from({length:18},()=>({x:rnd(),y:rnd(),r:30+rnd()*90,s:.1+rnd()*.3,ph:rnd()*6.28}));
const G=Array.from({length:16},()=>({x:rnd(),y:rnd(),ph:rnd()*6.28,sz:6+rnd()*14}));
let C=[];
function confetti(){C=Array.from({length:150},()=>({x:rnd(),y:-.05-rnd()*.6,vy:.002+rnd()*.004,vx:(rnd()-.5)*.002,rot:rnd()*6.28,vr:(rnd()-.5)*.2,w:5+rnd()*7,h:8+rnd()*10,c:['#D4AF37','#f6e3a1','#b8922b','#fff3c4'][Math.floor(rnd()*4)]}))}
function bokeh(a){cx.globalCompositeOperation='lighter';B.forEach(b=>{b.y-=.0004*b.s;if(b.y<-.2)b.y=1.2;const x=b.x*W+Math.sin(clock*.3+b.ph)*30,y=b.y*H;const g=cx.createRadialGradient(x,y,0,x,y,b.r);const al=(.08+.05*Math.sin(clock+b.ph))*a;g.addColorStop(0,`rgba(212,175,55,${al})`);g.addColorStop(1,'rgba(212,175,55,0)');cx.fillStyle=g;cx.beginPath();cx.arc(x,y,b.r,0,6.28);cx.fill()});cx.globalCompositeOperation='source-over'}
function glints(){cx.globalCompositeOperation='lighter';G.forEach(g=>{const v=Math.sin(clock*1.6+g.ph);if(v<-.97){g.x=rnd();g.y=rnd()}if(v<.6)return;const k=(v-.6)/.4,x=g.x*W,y=g.y*H,s=g.sz*k;
  cx.fillStyle=`rgba(255,246,210,${k})`;cx.beginPath();cx.moveTo(x,y-s);cx.lineTo(x+s*.12,y);cx.lineTo(x,y+s);cx.lineTo(x-s*.12,y);cx.closePath();cx.moveTo(x-s,y);cx.lineTo(x,y+s*.12);cx.lineTo(x+s,y);cx.lineTo(x,y-s*.12);cx.closePath();cx.fill();
  const h=cx.createRadialGradient(x,y,0,x,y,s*.8);h.addColorStop(0,`rgba(255,236,170,${.6*k})`);h.addColorStop(1,'rgba(255,236,170,0)');cx.fillStyle=h;cx.beginPath();cx.arc(x,y,s*.8,0,6.28);cx.fill()});cx.globalCompositeOperation='source-over'}
function confettiDraw(){C.forEach(p=>{p.y+=p.vy;p.x+=p.vx+Math.sin(clock*2+p.rot)*.0008;p.rot+=p.vr;if(p.y<-.05||p.y>1.1)return;cx.save();cx.translate(p.x*W,p.y*H);cx.rotate(p.rot);cx.scale(1,Math.cos(clock*4+p.rot)||.01);cx.fillStyle=p.c;cx.fillRect(-p.w/2,-p.h/2,p.w,p.h);cx.restore()});C=C.filter(p=>p.y<1.1)}
let mode='gate',burstAt=-9,t0=0,playing=false,clock=0,s0b=false;
function burst(){burstAt=clock;P.forEach(p=>{const a=Math.atan2(p.y-.5,p.x-.5)+(rnd()-.5);const v=.004+rnd()*.012;p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v;p.x=.5+(rnd()-.5)*.05;p.y=.5+(rnd()-.5)*.05})}
function bg(){const g=cx.createRadialGradient(W/2,H*.45,0,W/2,H*.45,Math.max(W,H)*.8);g.addColorStop(0,'#16130c');g.addColorStop(1,'#050505');cx.fillStyle=g;cx.fillRect(0,0,W,H)}
function motes(alpha){cx.globalCompositeOperation='lighter';
  P.forEach(p=>{p.x+=p.vx;p.y+=p.vy-.0006*p.s;p.vx*=.985;p.vy*=.985;if(p.y<-.05){p.y=1.05;p.x=rnd()}if(p.x<-.05)p.x=1.05;if(p.x>1.05)p.x=-.05;if(p.y>1.1)p.y=-.05;
    const tw=.6+.4*Math.sin(clock*2+p.ph);cx.fillStyle=`rgba(232,196,90,${p.a*tw*alpha})`;cx.beginPath();cx.arc(p.x*W,p.y*H,p.r,0,6.28);cx.fill()});
  cx.globalCompositeOperation='source-over'}
function showroom(t){
  const z=1+t*.035;cx.save();cx.translate(W/2,H*.6);cx.scale(z,z);cx.translate(-W/2,-H*.6);
  const hz=H*.64;const fl=cx.createLinearGradient(0,hz,0,H);fl.addColorStop(0,'#1d1810');fl.addColorStop(1,'#060606');cx.fillStyle=fl;cx.fillRect(-W,hz,W*3,H);
  cx.strokeStyle='rgba(212,175,55,.18)';cx.lineWidth=1;cx.beginPath();cx.moveTo(-W,hz);cx.lineTo(W*2,hz);cx.stroke();
  cx.globalCompositeOperation='lighter';
  [.2,.5,.8].forEach((px,i)=>{const sw=Math.sin(t*.9+i*2)*.06;const x0=W*(px+sw*.4),x1=W*(px+sw);const on=Math.min(1,Math.max(0,(t-i*.35)*1.5));
    const g=cx.createLinearGradient(0,0,0,hz);g.addColorStop(0,`rgba(255,236,170,${.38*on})`);g.addColorStop(1,`rgba(212,175,55,${.02*on})`);
    cx.fillStyle=g;cx.beginPath();cx.moveTo(x0-6,-10);cx.lineTo(x0+6,-10);cx.lineTo(x1+Math.min(W*.08,90),hz);cx.lineTo(x1-Math.min(W*.08,90),hz);cx.closePath();cx.fill();
    const e=cx.createRadialGradient(x1,hz+H*.05,0,x1,hz+H*.05,W*.2);e.addColorStop(0,`rgba(246,227,161,${.45*on})`);e.addColorStop(1,'rgba(212,175,55,0)');
    cx.fillStyle=e;cx.save();cx.translate(x1,hz+H*.05);cx.scale(1,.22);cx.translate(-x1,-(hz+H*.05));cx.beginPath();cx.arc(x1,hz+H*.05,W*.2,0,6.28);cx.fill();cx.restore();
    const r=cx.createLinearGradient(0,hz,0,H);r.addColorStop(0,`rgba(212,175,55,${.16*on})`);r.addColorStop(1,'rgba(212,175,55,0)');cx.fillStyle=r;cx.fillRect(x1-W*.05,hz,W*.1,H-hz)});
  const sx=W*((t*.35)%1.6-.3);const s=cx.createLinearGradient(sx-80,0,sx+80,0);s.addColorStop(0,'rgba(255,240,190,0)');s.addColorStop(.5,'rgba(255,240,190,.10)');s.addColorStop(1,'rgba(255,240,190,0)');cx.fillStyle=s;cx.fillRect(0,0,W,H);
  cx.globalCompositeOperation='source-over';cx.restore()}
function intro(t){const y=H*.5;cx.globalCompositeOperation='lighter';
  const k=Math.min(1,Math.max(0,(t-.6)/1.3)),e=k<.5?4*k**3:1-(-2*k+2)**3/2;const x=-W*.2+W*1.4*e;
  if(t>.4&&t<2.3){const tail=cx.createLinearGradient(x-W*.9,0,x,0);tail.addColorStop(0,'rgba(212,175,55,0)');tail.addColorStop(1,'rgba(255,236,170,.85)');cx.fillStyle=tail;cx.fillRect(x-W*.9,y-2,W*.9,4);
    const hd=cx.createRadialGradient(x,y,0,x,y,90);hd.addColorStop(0,'rgba(255,255,240,1)');hd.addColorStop(.25,'rgba(255,226,140,.6)');hd.addColorStop(1,'rgba(212,175,55,0)');cx.fillStyle=hd;cx.beginPath();cx.arc(x,y,90,0,6.28);cx.fill();
    const fl=cx.createLinearGradient(0,0,W,0);fl.addColorStop(0,'rgba(255,236,170,0)');fl.addColorStop(.5,'rgba(255,236,170,.35)');fl.addColorStop(1,'rgba(255,236,170,0)');cx.fillStyle=fl;cx.fillRect(0,y-1,W,2);
    for(let i=0;i<4;i++){P[(Math.floor(t*60)*4+i)%P.length].x=x/W;P[(Math.floor(t*60)*4+i)%P.length].y=(y+(rnd()-.5)*40)/H;P[(Math.floor(t*60)*4+i)%P.length].vx=-.002-rnd()*.004;P[(Math.floor(t*60)*4+i)%P.length].vy=(rnd()-.5)*.003}}
  if(t>2.2){const a=Math.min(1,(t-2.2)/1.2);const g=cx.createRadialGradient(W/2,y,0,W/2,y,Math.max(W,H)*.45);g.addColorStop(0,`rgba(212,175,55,${.22*a})`);g.addColorStop(1,'rgba(212,175,55,0)');cx.fillStyle=g;cx.fillRect(0,0,W,H)}
  cx.globalCompositeOperation='source-over';
  if(t>2.0&&!s0b){s0b=true;burst()}}
function trails(t){const vx=W/2,vy=H*.42;cx.globalCompositeOperation='lighter';
  T.forEach(k=>{k.d+=.006*k.sp;if(k.d>1){k.d=0;k.ang=rnd()*6.28}const ang=k.ang;const R=Math.hypot(W,H)*.8;const a=k.d**2*R,b=Math.min(R,(k.d+.12)**2*R);
    const g=cx.createLinearGradient(vx+Math.cos(ang)*a,vy+Math.sin(ang)*a*.7,vx+Math.cos(ang)*b,vy+Math.sin(ang)*b*.7);
    const c=k.hue>.75?'255,255,255':'232,190,80';g.addColorStop(0,`rgba(${c},0)`);g.addColorStop(1,`rgba(${c},${.7*k.d})`);
    cx.strokeStyle=g;cx.lineWidth=k.w*(.5+k.d*2);cx.beginPath();cx.moveTo(vx+Math.cos(ang)*a,vy+Math.sin(ang)*a*.7);cx.lineTo(vx+Math.cos(ang)*b,vy+Math.sin(ang)*b*.7);cx.stroke()});
  const gl=cx.createRadialGradient(vx,vy,0,vx,vy,W*.5);gl.addColorStop(0,'rgba(246,227,161,.35)');gl.addColorStop(1,'rgba(212,175,55,0)');cx.fillStyle=gl;cx.fillRect(0,0,W,H);
  cx.globalCompositeOperation='source-over'}
function rays(t){cx.save();cx.translate(W/2,H*.4);cx.rotate(t*.08);cx.globalCompositeOperation='lighter';
  for(let i=0;i<14;i++){cx.rotate(6.28/14);const g=cx.createLinearGradient(0,0,0,-Math.max(W,H));g.addColorStop(0,'rgba(212,175,55,.16)');g.addColorStop(1,'rgba(212,175,55,0)');cx.fillStyle=g;cx.beginPath();cx.moveTo(0,0);cx.lineTo(-40,-Math.max(W,H));cx.lineTo(40,-Math.max(W,H));cx.fill()}
  cx.restore();cx.globalCompositeOperation='source-over'}
function frame(now){
  if(playing){clock=(now-t0)/1000;step(clock)}else clock=now/1000;
  {const d=Math.min(devicePixelRatio||1,2);if(cv.clientWidth!==W||cv.clientHeight!==H||d!==DPR)size();}
  cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);cx.setTransform(DPR,0,0,DPR,0,0);cx.globalCompositeOperation='source-over';
  bg();bokeh(mode==='s1'?.5:1);if(mode==='gate'||mode==='fin')rays(clock);
  if(mode==='s0')intro(clock);
  if(mode==='s1')showroom(clock-4.6);
  if(mode==='s4')trails(clock);
  if(mode==='s5'||mode==='s3')rays(clock);
  const b=clock-burstAt;if(b>=0&&b<1.2){const g=cx.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.max(W,H)*(.2+b));g.addColorStop(0,`rgba(255,244,200,${.9*(1-b/1.2)})`);g.addColorStop(1,'rgba(212,175,55,0)');cx.globalCompositeOperation='lighter';cx.fillStyle=g;cx.fillRect(0,0,W,H);cx.globalCompositeOperation='source-over'}
  glints();motes(mode==='s4'?.5:1);confettiDraw();
  requestAnimationFrame(frame)}
requestAnimationFrame(frame);

/* ---------- timeline ---------- */
const SC=[['s0',0],['s1',4.6],['s2',9.2],['s3',13.4],['s4',18],['s5',22.2],['fin',28.1]];
let cur='';
function show(id){if(cur===id)return;cur=id;mode=id;
  document.querySelectorAll('.layer').forEach(l=>l.classList.toggle('on',l.id===id));
  if(id!=='s0'){const f=$('#flash');f.classList.remove('go');void f.offsetWidth;f.classList.add('go');hit()}
  if(id==='s2')burst();
  if(id==='s5'||id==='fin')confetti();
  if(id==='fin'){playing=false;$('#skip').hidden=true;$('#fin').scrollTop=0}}
function step(t){let id='s1';SC.forEach(([s,at])=>{if(t>=at)id=s});show(id)}
function start(){cur='';s0b=false;t0=performance.now();playing=true;$('#skip').hidden=false;$('#mute').hidden=false;music()}
$('#open').onclick=start;
$('#again').onclick=()=>{stopMusic();start()};
$('#skip').onclick=()=>{playing=false;show('fin');fadeMusic()};
window.vlSeek=s=>{t0=performance.now()-s*1000;playing=true};

/* ---------- music (Web Audio, synthesized) ---------- */
let ac=null,master=null,muted=false,nodes=[];
function music(){
  try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){return}
  master=ac.createGain();master.gain.value=muted?0:.55;master.connect(ac.destination);
  const now=ac.currentTime+.05,bpm=118,b=60/bpm,len=29;
  const noise=ac.createBuffer(1,ac.sampleRate*.4,ac.sampleRate);const nd=noise.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  const kick=t=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(42,t+.18);g.gain.setValueAtTime(.9,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(g).connect(master);o.start(t);o.stop(t+.4);nodes.push(o)};
  const hat=(t,v)=>{const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;f.type='highpass';f.frequency.value=7000;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);s.connect(f).connect(g).connect(master);s.start(t);s.stop(t+.08);nodes.push(s)};
  const prog=[[45,57,60,64],[41,53,57,60],[48,60,64,67],[43,55,59,62]];
  const mf=m=>440*2**((m-69)/12);
  const bars=Math.floor(len/(b*4));
  for(let bar=0;bar<bars;bar++){const ch=prog[bar%4],tb=now+bar*b*4;
    const intro=bar<2;
    for(let q=0;q<4;q++){const t=tb+q*b;if(!intro)kick(t);hat(t+b/2,intro?.05:.12);
      const o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();o.type='sawtooth';o.frequency.value=mf(ch[0]-12);f.type='lowpass';f.frequency.value=intro?300:700;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.22,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+b*.9);o.connect(f).connect(g).connect(master);o.start(t);o.stop(t+b);nodes.push(o)}
    ch.slice(1).forEach(m=>{const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=mf(m);g.gain.setValueAtTime(0,tb);g.gain.linearRampToValueAtTime(.05,tb+.4);g.gain.linearRampToValueAtTime(0,tb+b*4);o.connect(g).connect(master);o.start(tb);o.stop(tb+b*4+.05);nodes.push(o)});
    [0,3,5,7].forEach((st,i)=>{const t=tb+b*(i*.75+2);const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=mf(ch[1]+12+st);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.06,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+.5);o.connect(g).connect(master);o.start(t);o.stop(t+.55);nodes.push(o)});
  }
  const end=now+bars*b*4;master.gain.setValueAtTime(muted?0:.55,end-2);master.gain.linearRampToValueAtTime(0,end+.5);
}
function hit(){if(!ac||!master)return;const t=ac.currentTime;const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(90,t);o.frequency.exponentialRampToValueAtTime(30,t+.8);g.gain.setValueAtTime(.7,t);g.gain.exponentialRampToValueAtTime(.001,t+1.1);o.connect(g).connect(master);o.start(t);o.stop(t+1.2)}
function stopMusic(){nodes.forEach(n=>{try{n.stop()}catch(e){}});nodes=[];if(master)master.disconnect()}
function fadeMusic(){if(!ac||!master)return;master.gain.cancelScheduledValues(ac.currentTime);master.gain.setValueAtTime(master.gain.value,ac.currentTime);master.gain.linearRampToValueAtTime(0,ac.currentTime+1.2);setTimeout(stopMusic,1400)}
$('#mute').onclick=()=>{muted=!muted;$('#mute').textContent=muted?'MUDO':'SOM';if(master&&ac)master.gain.setValueAtTime(muted?0:.55,ac.currentTime)};

route();
if(matchMedia('(prefers-reduced-motion: reduce)').matches&&location.hash!=='#gerar'){$('#open').onclick=()=>show('fin')}
}
