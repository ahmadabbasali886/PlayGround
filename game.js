const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let W,H,DPR=1,game=false,last=0,t=0,keys={},money=0,wanted=0,timeLeft=150,won=false;
const world={w:2600,h:2600};
const player={x:1300,y:1300,angle:-Math.PI/2,speed:0,r:20,health:100};
let shake=0,screenFlash=0;
const roads=[{x:0,y:520,w:2600,h:180},{x:0,y:1200,w:2600,h:180},{x:0,y:1880,w:2600,h:180},{x:520,y:0,w:180,h:2600},{x:1200,y:0,w:180,h:2600},{x:1880,y:0,w:180,h:2600}];
const buildings=[];
for(let y=40;y<2600;y+=280)for(let x=40;x<2600;x+=280){
  if(roads.some(r=>x>r.x-40&&x<r.x+r.w+40&&y>r.y-40&&y<r.y+r.h+40))continue;
  buildings.push({x,y,w:220,h:220,c:Math.random()<.5?'#7b4a32':'#a36d45',dark:Math.random()*20|0});
}
const loot=[]; const coins=[ [610,610],[1410,610],[2020,610],[610,1290],[1410,1290],[2020,1290],[610,1980],[1410,1980],[2020,1980],[300,1200],[2300,1200] ];
coins.forEach((p,i)=>loot.push({x:p[0],y:p[1],got:false,v:i*.7}));
const cops=[];
for(let i=0;i<5;i++)cops.push({x:1200+(i%2?260:-260),y:1200+(i%3?330:-330),angle:0,speed:0,stuck:0});
const gate={x:2190,y:80,r:100};
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();
addEventListener('keydown',e=>{keys[e.key.toLower?e.key.toLowerCase():e.key]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault()});
addEventListener('keyup',e=>keys[e.key.toLower?e.key.toLowerCase():e.key]=false);
function joySetup(){const joy=document.getElementById('joystick'),stick=document.getElementById('stick');let active=false,cx=0,cy=0;joy.onpointerdown=e=>{active=true;joy.setPointerCapture(e.pointerId);cx=e.clientX;cy=e.clientY};joy.onpointermove=e=>{if(!active)return;let dx=e.clientX-cx,dy=e.clientY-cy,l=Math.hypot(dx,dy)||1;dx=Math.max(-38,Math.min(38,dx));dy=Math.max(-38,Math.min(38,dy));stick.style.transform=`translate(${dx}px,${dy}px)`;keys._joyx=dx/38;keys._joyy=dy/38};joy.onpointerup=()=>{active=false;keys._joyx=0;keys._joyy=0;stick.style.transform=''};const boost=document.getElementById('boost');boost.onpointerdown=()=>keys.shift=true;boost.onpointerup=()=>keys.shift=false}
joySetup();
const $=id=>document.getElementById(id);
$('play').onclick=()=>{$('start').style.display='none';game=true;last=performance.now();};
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1400)}
function update(dt){if(!game||won)return;t+=dt;timeLeft-=dt;if(timeLeft<=0){end(false,'TIME EXPIRED');return}
  let throttle=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0)+(keys._joyy? -keys._joyy:0);
  let steer=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+(keys._joyx||0);
  let max=throttle? (keys.shift?330:230) : 0;if(Math.abs(throttle)<.2)throttle=0;
  player.speed+=(throttle*max-player.speed)*Math.min(1,dt*2.4);player.speed*=Math.pow(.985,dt*60);
  player.angle+=steer*dt*(1.7*(.35+Math.min(1,Math.abs(player.speed)/180)))*(player.speed>=0?1:-1);
  let nx=player.x+Math.cos(player.angle)*player.speed*dt,ny=player.y+Math.sin(player.angle)*player.speed*dt;
  if(nx>40&&nx<world.w-40&&ny>40&&ny<world.h-40&&!buildingHit(nx,ny)){player.x=nx;player.y=ny}else{player.speed*=-.25;shake=8}
  loot.forEach(l=>{if(!l.got&&Math.hypot(player.x-l.x,player.y-l.y)<40){l.got=true;money+=500;if(!wanted)wanted=1;toast('ROYAL LOOT +₹500')}});
  if(money>=5000){$('missionText').textContent='Reach the golden getaway gate'; wanted=Math.max(wanted,1)}
  let near=Math.hypot(player.x-gate.x,player.y-gate.y);if(money>=5000&&near<gate.r){end(true,'HEIST COMPLETE');return}
  wanted=Math.max(wanted,money>=2500?2:0); if(money>=5000)wanted=Math.max(wanted,3);
  cops.forEach((c,i)=>{let dx=player.x-c.x,dy=player.y-c.y,d=Math.hypot(dx,dy);let a=Math.atan2(dy,dx);let da=((a-c.angle+Math.PI*3)%(Math.PI*2))-Math.PI;c.angle+=da*Math.min(1,dt*(i>2?2.2:1.8));c.speed+=(wanted?(wanted>=3?210:175):100-c.speed)*dt;if(d<600||wanted) {c.x+=Math.cos(c.angle)*c.speed*dt;c.y+=Math.sin(c.angle)*c.speed*dt;}if(d<43){player.health-=wanted?dt*20:dt*5;shake=5;screenFlash=.5;if(player.health<=0)end(false,'BIKE WRECKED')}});
  $('money').textContent=money.toLocaleString();$('timer').textContent=`${String(Math.floor(timeLeft/60)).padStart(2,'0')}:${String(Math.floor(timeLeft%60)).padStart(2,'0')}`;
  [...$('heat').children].forEach((d,i)=>d.classList.toggle('on',i<wanted));$('distance').textContent=money>=5000?'GETAWAY GATE '+(near/10|0)+' M':'ESCAPE ZONE LOCKED';
}
function buildingHit(x,y){return buildings.some(b=>x>b.x&&x<b.x+b.w&&y>b.y&&y<b.y+b.h)}
function end(ok,msg){won=true;$('start').style.display='grid';$('start').querySelector('h2').innerHTML=`<em>${ok?'ESCAPE SUCCESS':'MISSION FAILED'}</em>${msg}`;$('play').textContent='RIDE AGAIN';$('play').onclick=()=>location.reload()}
function worldToScreen(x,y,cam){return [x-cam.x+W/2,y-cam.y+H/2]}
function draw(){ctx.clearRect(0,0,W,H);let cam={x:player.x,y:player.y};if( H/W < .7 ){}shake*=.88;if(shake>.2)cam.x+=(Math.random-.5)*shake,cam.y+=(Math.random-.5)*shake;
  ctx.fillStyle='#2f3428';ctx.fillRect(0,0,W,H);
  ctx.save();ctx.translate(W/2-cam.x,H/2-cam.y);
  ctx.fillStyle='#44483a';roads.forEach(r=>ctx.fillRect(r.x,r.y,r.w,r.h));ctx.fillStyle='#6a5d48';roads.forEach(r=>{ctx.fillRect(r.x,r.y,r.w,r.h)});
  ctx.strokeStyle='#c7b978';ctx.lineWidth=3;ctx.setLineDash([24,28]);roads.forEach(r=>{ctx.beginPath();if(r.w>r.h){ctx.moveTo(r.x,r.y+r.h/2);ctx.lineTo(r.x+r.w,r.y+r.h/2)}else{ctx.moveTo(r.x+r.w/2,r.y);ctx.lineTo(r.x+r.w/2,r.y+r.h)}ctx.stroke()});ctx.setLineDash([]);
  buildings.forEach(b=>{ctx.fillStyle='rgba(0,0,0,.22)';ctx.fillRect(b.x+14,b.y+14,b.w,b.h);ctx.fillStyle=b.c;ctx.fillRect(b.x,b.y,b.w,b.h);ctx.fillStyle='#c79965';ctx.fillRect(b.x+12,b.y+12,b.w-24,10);ctx.fillStyle='#d9bc7a';for(let yy=b.y+42;yy<b.y+b.h-20;yy+=55)for(let xx=b.x+35;xx<b.x+b.w-20;xx+=55){ctx.fillRect(xx,yy,22,28)}});
  // palace gate
  ctx.fillStyle='#d2a64f';ctx.beginPath();ctx.arc(gate.x,gate.y,gate.r,0,7);ctx.fill();ctx.fillStyle='#3b2418';ctx.beginPath();ctx.arc(gate.x,gate.y,gate.r-16,0,7);ctx.fill();ctx.strokeStyle='#edcf76';ctx.lineWidth=8;ctx.beginPath();ctx.arc(gate.x,gate.y,gate.r-7,0,7);ctx.stroke();ctx.fillStyle='#f2d98d';ctx.font='700 27px Cinzel';ctx.textAlign='center';ctx.fillText('♛',gate.x,gate.y+9);
  loot.forEach(l=>{if(l.got)return;ctx.save();ctx.translate(l.x,l.y);ctx.rotate(t*2+l.v);ctx.fillStyle='#e9c451';ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.fill();ctx.fillStyle='#fff1a4';ctx.fillRect(-4,-10,8,20);ctx.restore()});
  cops.forEach(c=>drawBike(c.x,c.y,c.angle,true));drawBike(player.x,player.y,player.angle,false);
  ctx.restore();
  // Vignette and speed lines
  let g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.68);g.addColorStop(.55,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.48)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  if(Math.abs(player.speed)>260){ctx.strokeStyle='rgba(240,220,175,.12)';ctx.lineWidth=2;for(let i=0;i<12;i++){let x=Math.random()*W,y=Math.random()*H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(player.angle)*50,y-Math.sin(player.angle)*50);ctx.stroke()}}
  if(screenFlash>0){ctx.fillStyle=`rgba(180,30,20,${screenFlash*.25})`;ctx.fillRect(0,0,W,H);screenFlash-=.03}
}
function drawBike(x,y,a,police){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(-2,7,28,12,0,0,7);ctx.fill();ctx.fillStyle='#151313';ctx.fillRect(-20,-8,40,16);ctx.fillStyle=police?'#eee7d2':'#24201c';ctx.beginPath();ctx.ellipse(-4,0,16,11,0,0,7);ctx.fill();ctx.fillStyle=police?'#af2d25':'#b58a3d';ctx.fillRect(-15,-7,12,14);ctx.fillStyle='#111';ctx.fillRect(-25,-13,11,26);ctx.fillRect(17,-13,11,26);ctx.fillStyle=police?'#c84a3c':'#e4c979';ctx.beginPath();ctx.arc(13,0,5,0,7);ctx.fill();ctx.restore()}
function loop(now){let dt=Math.min(.033,(now-last)/1000||0);last=now;update(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);
