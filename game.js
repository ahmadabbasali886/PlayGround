(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const mini = document.getElementById('minimap');
  const mctx = mini.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const ui = { overlay:$('overlay'), start:$('start-btn'), speed:$('speed'), speedBar:$('speed-bar'), gear:$('gear'), mission:$('mission-title'), copy:$('mission-copy'), cp:$('checkpoint-count'), progress:$('mission-progress'), district:$('district-name'), toast:$('toast'), toastText:$('toast-text'), coords:$('map-coords'), result:$('result-panel'), sound:$('sound-btn'), next:$('next-btn') };
  const TAU = Math.PI * 2, GRID = 620, ROAD = 142, WORLD = GRID * 4.65;
  let W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  let running = false, stage = 0, last = 0, toastTimer = 0, soundOn = false, audio = null;
  const keys = Object.create(null), touch = Object.create(null);
  const player = { x:0, y:0, a:-Math.PI/2, v:0, drift:0, distance:0, best:0, nitro:100, shake:0, color:'#d5b66d' };
  const routes = [
    {name:'THE OLD CITY RUN', desc:'Ride through the golden gates. Hit every marker before time runs out.', district:'OLD CITY', points:[[GRID,0],[GRID,GRID],[0,GRID],[-GRID,GRID],[-GRID,0],[0,0]]},
    {name:'THE RIVER CIRCUIT', desc:'Cut across the riverfront and bring it home in one piece.', district:'RIVERFRONT', points:[[0,-GRID],[-GRID,-GRID],[-GRID,0],[-GRID,GRID],[0,GRID],[0,0]]},
    {name:'PALACE AFTER DARK', desc:'One final ride. The palace gates are waiting.', district:'PALACE QUARTER', points:[[GRID,0],[GRID,-GRID],[0,-GRID],[-GRID,-GRID],[-GRID,0],[0,0]]}
  ];
  let routeIndex = 0, checkpoint = 0, traffic = [], buildings = [], particles = [];
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const dist = (x,y,X,Y) => Math.hypot(X-x,Y-y);
  const hash = (a,b) => { let n = Math.sin(a*127.1+b*311.7+17.3)*43758.5453; return n-Math.floor(n); };
  const mod = (n,m) => ((n%m)+m)%m;

  function resize(){ W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0); }
  addEventListener('resize',resize); resize();
  function makeCity(){
    buildings=[]; traffic=[];
    for(let gx=-5;gx<=5;gx++) for(let gy=-5;gy<=5;gy++){
      const cx=gx*GRID+GRID/2, cy=gy*GRID+GRID/2;
      if(Math.abs(cx)>WORLD||Math.abs(cy)>WORLD) continue;
      const count=3+Math.floor(hash(gx,gy)*4);
      for(let i=0;i<count;i++){
        const bw=58+hash(gx*9+i,gy*13)*100, bh=55+hash(gx*17,gy*3+i)*118;
        const pad=30+hash(gx+i,gy-i)*34;
        const cellx=gx*GRID+ROAD/2+pad, celly=gy*GRID+ROAD/2+pad;
        const usable=GRID-ROAD-2*pad;
        let bx=cellx+hash(gx*4+i,gy*7)*Math.max(1,usable-bw), by=celly+hash(gx*10+i,gy*11)*Math.max(1,usable-bh);
        buildings.push({x:bx,y:by,w:bw,h:bh,z:20+hash(gx*7+i,gy*5)*45,tone:Math.floor(hash(gx+i*4,gy-i)*5),seed:hash(gx-i,gy+i)});
      }
      if(hash(gx,gy)>.5){
        for(let i=0;i<2;i++) buildings.push({x:gx*GRID+ROAD/2+45+i*34,y:gy*GRID+GRID-ROAD/2-39,w:20,h:20,z:0,tone:5,tree:true,seed:hash(gx+i,gy)});
      }
    }
    for(let i=0;i<36;i++){ const vertical=i%2===0, lane=Math.floor(i/2)%2===0?1:-1; traffic.push({x:(Math.floor(i/4)-4)*GRID+(vertical?lane*25:0)+(vertical?0:(i%4-2)*120),y:(Math.floor(i/4)-4)*GRID+(vertical?0:lane*25)+(vertical?(i%4-2)*120:0),vertical,dir:lane,phase:hash(i,8),color:['#ae785c','#657d78','#b9ac8b','#7a758d','#bdc1b4'][i%5],speed:75+hash(i,22)*48}); }
  }
  makeCity();
  function route(){return routes[routeIndex%routes.length];}
  function notify(text){ui.toastText.textContent=text;ui.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),1800);}
  function startRun(){
    running=true;ui.overlay.classList.add('hidden');ui.result.hidden=true;checkpoint=0;player.x=0;player.y=0;player.a=-Math.PI/2;player.v=0;player.distance=0;player.nitro=100;stage=0;
    routeIndex=stage; setMission();notify('RUN STARTED · FIND THE GOLD MARKER');last=performance.now();
  }
  function setMission(){const r=route();ui.mission.textContent=r.name;ui.copy.textContent=r.desc;ui.district.textContent=r.district;ui.cp.textContent=`${checkpoint} / ${r.points.length}`;ui.progress.style.width=(checkpoint/r.points.length*100)+'%';}
  ui.start.addEventListener('click',startRun);
  ui.next.addEventListener('click',()=>{stage=(stage+1)%3;routeIndex=stage;startRun();});
  ui.sound.addEventListener('click',()=>{soundOn=!soundOn;ui.sound.style.color=soundOn?'#f4d58c':'';ui.sound.innerHTML=soundOn?'♫ <span>ON</span>':'♫ <span>SOUND</span>';if(soundOn){try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}}});
  addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='escape'&&running){running=false;ui.overlay.classList.remove('hidden');ui.start.textContent='RESUME YOUR RIDE ↗';}});
  addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
  document.querySelectorAll('.mobile-controls button').forEach(btn=>{const c=btn.dataset.control;const down=e=>{e.preventDefault();touch[c]=true;};const up=e=>{e.preventDefault();touch[c]=false;};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('pointerleave',up);});
  function input(name){ if(name==='gas')return keys.w||keys.arrowup||touch.gas; if(name==='brake')return keys.s||keys.arrowdown||touch.brake; if(name==='left')return keys.a||keys.arrowleft||touch.left; if(name==='right')return keys.d||keys.arrowright||touch.right; if(name==='nitro')return keys.shift||touch.nitro; if(name==='hand')return keys[' ']; }
  function blip(freq=720){if(!soundOn||!audio)return;try{const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.055,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.19);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.2)}catch(e){}}
  function update(dt){
    if(!running)return;
    const gas=input('gas'), brake=input('brake'), left=input('left'), right=input('right'), nitro=input('nitro'), hand=input('hand');
    let max=235; if(nitro&&player.nitro>0&&gas){max=330;player.nitro=Math.max(0,player.nitro-28*dt);for(let n=0;n<2;n++)particles.push({x:player.x-Math.cos(player.a)*20+(Math.random()-.5)*8,y:player.y-Math.sin(player.a)*20+(Math.random()-.5)*8,v:60+Math.random()*70,life:.45,color:'#eaa84f'});}else player.nitro=Math.min(100,player.nitro+9*dt);
    if(gas)player.v+=260*dt;else if(brake)player.v-=330*dt;else player.v*=Math.pow(.985,dt*60);
    if(hand)player.v*=Math.pow(.94,dt*60);
    player.v=clamp(player.v,-65,max);const steer=(right?1:0)-(left?1:0);
    const speedFactor=clamp(Math.abs(player.v)/90,.18,1);player.a+=steer*speedFactor*(hand?3.5:2.55)*dt*(player.v<0?-1:1);
    const oldx=player.x,oldy=player.y;player.x+=Math.cos(player.a)*player.v*dt;player.y+=Math.sin(player.a)*player.v*dt;
    player.distance+=Math.abs(player.v)*dt/1000;player.best=Math.max(player.best,Math.abs(player.v)*.74);
    // Building and city-edge collision
    let crashed=false;for(const b of buildings){if(b.tree)continue;if(player.x>b.x-13&&player.x<b.x+b.w+13&&player.y>b.y-13&&player.y<b.y+b.h+13){crashed=true;break;}}
    if(Math.abs(player.x)>WORLD||Math.abs(player.y)>WORLD)crashed=true;
    if(crashed){player.x=oldx;player.y=oldy;player.v*=-.23;player.shake=8;}
    for(const car of traffic){if(dist(player.x,player.y,car.x,car.y)<28){player.v*=.7;player.shake=5;car.x+=Math.cos(player.a)*28;car.y+=Math.sin(player.a)*28;}}
    traffic.forEach(c=>{if(c.vertical){c.y+=c.dir*c.speed*dt;if(c.y>WORLD)c.y=-WORLD;if(c.y<-WORLD)c.y=WORLD;}else{c.x+=c.dir*c.speed*dt;if(c.x>WORLD)c.x=-WORLD;if(c.x<-WORLD)c.x=WORLD;}});
    if(player.shake>0)player.shake=Math.max(0,player.shake-dt*20);
    particles=particles.filter(p=>{p.life-=dt;p.x-=Math.cos(player.a)*p.v*dt;p.y-=Math.sin(player.a)*p.v*dt;return p.life>0;});
    const target=route().points[checkpoint];if(target&&dist(player.x,player.y,target[0],target[1])<76){checkpoint++;setMission();blip(580+checkpoint*90);notify(checkpoint>=route().points.length?'RUN COMPLETE · BEAUTIFULLY DONE':'CHECKPOINT CLEARED');if(checkpoint>=route().points.length){running=false;setTimeout(showResult,700);}}
    const kmh=Math.round(Math.abs(player.v)*.74);ui.speed.textContent=String(kmh).padStart(3,'0');ui.speedBar.style.width=(Math.min(100,kmh/2.5))+'%';ui.gear.textContent='GEAR '+String(Math.min(5,Math.max(1,Math.floor(kmh/42)+1))).padStart(2,'0');
    const gx=Math.floor(player.x/GRID),gy=Math.floor(player.y/GRID);ui.coords.textContent=`N ${String(4-gy).padStart(2,'0')} · E ${String(8+gx).padStart(2,'0')}`;if(gx<=-2)ui.district.textContent='RIVERFRONT';else if(gy<=-2)ui.district.textContent='PALACE QUARTER';else if(gx>=2)ui.district.textContent='BAZAAR DISTRICT';else ui.district.textContent=route().district;
  }
  function showResult(){ui.result.hidden=false;$('result-kicker').textContent=stage===2?'ALL RUNS COMPLETE':'RUN COMPLETE';$('result-title').textContent=stage===2?'THE CITY IS YOURS.':'GOLDEN GATES CLEARED.';$('result-copy').textContent=stage===2?'Three runs. One legend. The midnight belongs to you.':'A clean ride through '+route().district.toLowerCase()+'.';$('result-distance').textContent=player.distance.toFixed(1)+' KM';$('result-speed').textContent=String(Math.round(player.best)).padStart(3,'0')+' KM/H';ui.next.textContent=stage===2?'RIDE AGAIN ↗':'NEXT RUN ↗';}

  function roundedRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
  const palette=['#645f4d','#716b55','#827b62','#5d6958','#776950','#575e4f'];
  function drawBuilding(b){
    const x=b.x,y=b.y,w=b.w,h=b.h;
    if(b.tree){ctx.fillStyle='rgba(4,8,4,.32)';ctx.beginPath();ctx.ellipse(x+11,y+17,15,12,0,0,TAU);ctx.fill();ctx.fillStyle='#66513b';ctx.fillRect(x+8,y+7,5,14);ctx.fillStyle=['#354b36','#3d573b','#496344'][Math.floor(b.seed*3)];ctx.beginPath();ctx.arc(x+10,y+5,13,0,TAU);ctx.fill();ctx.fillStyle='#68784b';ctx.beginPath();ctx.arc(x+5,y+1,7,0,TAU);ctx.fill();return;}
    const depth=8+b.z*.16, col=palette[b.tone];
    ctx.fillStyle='rgba(0,0,0,.25)';roundedRect(ctx,x+9,y+depth+5,w,h,4);ctx.fill();
    ctx.fillStyle='#35382d';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+depth,y+depth);ctx.lineTo(x+depth,y+h+depth);ctx.lineTo(x,y+h);ctx.closePath();ctx.fill();
    ctx.fillStyle='#46483a';ctx.beginPath();ctx.moveTo(x+w,y);ctx.lineTo(x+w+depth,y+depth);ctx.lineTo(x+w+depth,y+h+depth);ctx.lineTo(x+w,y+h);ctx.closePath();ctx.fill();
    ctx.fillStyle=col;roundedRect(ctx,x,y,w,h,3);ctx.fill();
    ctx.fillStyle='rgba(218,194,139,.14)';ctx.fillRect(x+5,y+6,w-10,3);
    ctx.fillStyle='#3d4135';ctx.fillRect(x+w*.42,y+h*.63,Math.min(14,w*.2),h*.37);
    const cols=Math.max(2,Math.floor(w/25)), rows=Math.max(1,Math.floor(h/27));
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const wx=x+10+i*(w-20)/cols,wy=y+15+j*(h-22)/rows;ctx.fillStyle=(hash(Math.floor(wx),Math.floor(wy))>.55?'#c5aa6d':'#3e5042');ctx.globalAlpha=.72;ctx.fillRect(wx,wy,5,7);}
    ctx.globalAlpha=1;
    // rooftop courtyard and small awnings give the blocks a lived-in old-city silhouette
    if(b.seed>.64){ctx.fillStyle='#a07847';ctx.fillRect(x+w*.12,y+h*.1,w*.26,5);ctx.fillStyle='#d2b578';ctx.fillRect(x+w*.12,y+h*.1+5,w*.26,2);}
    if(b.z>48){ctx.fillStyle='#544d3b';ctx.fillRect(x+w*.22,y-5,w*.56,6);ctx.fillStyle='#8b7b56';ctx.fillRect(x+w*.28,y-8,w*.44,3);}
  }
  function drawWorld(){
    ctx.save();const shake=player.shake;ctx.translate(W/2+(Math.random()-.5)*shake,H/2+H*.13+(Math.random()-.5)*shake);ctx.rotate(-player.a-Math.PI/2);ctx.translate(-player.x,-player.y);
    ctx.fillStyle='#202b20';ctx.fillRect(-WORLD-900,-WORLD-900,WORLD*2+1800,WORLD*2+1800);
    // City blocks and landscaped courtyards
    for(let gx=-5;gx<=5;gx++)for(let gy=-5;gy<=5;gy++){
      const x=gx*GRID+ROAD/2,y=gy*GRID+ROAD/2;if(Math.abs(x-player.x)>1450||Math.abs(y-player.y)>1450)continue;
      ctx.fillStyle=(gx+gy)%2?'#263126':'#293327';ctx.fillRect(x,y,GRID-ROAD,GRID-ROAD);
      ctx.strokeStyle='rgba(191,170,113,.12)';ctx.lineWidth=2;ctx.strokeRect(x+12,y+12,GRID-ROAD-24,GRID-ROAD-24);
      // warm pools of light, courtyards and tiny market stalls
      const sx=x+100+hash(gx,gy)*210,sy=y+90+hash(gy,gx)*240;ctx.fillStyle='rgba(194,152,78,.10)';ctx.beginPath();ctx.ellipse(sx,sy,45,28,hash(gx,gy)*3,0,TAU);ctx.fill();
      for(let k=0;k<4;k++){const tx=x+24+k*42,ty=y+GRID-ROAD-30;ctx.fillStyle='#354a35';ctx.beginPath();ctx.arc(tx,ty,8,0,TAU);ctx.fill();}
    }
    // broad, connected asphalt grid
    ctx.fillStyle='#41443a';for(let i=-5;i<=5;i++){ctx.fillRect(i*GRID-ROAD/2,-WORLD-400,ROAD,WORLD*2+800);ctx.fillRect(-WORLD-400,i*GRID-ROAD/2,WORLD*2+800,ROAD);}
    // road shoulders and pavement strips
    ctx.strokeStyle='#837c64';ctx.globalAlpha=.38;ctx.lineWidth=2;for(let i=-5;i<=5;i++){for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(i*GRID+s*ROAD/2,-WORLD-400);ctx.lineTo(i*GRID+s*ROAD/2,WORLD+400);ctx.stroke();ctx.beginPath();ctx.moveTo(-WORLD-400,i*GRID+s*ROAD/2);ctx.lineTo(WORLD+400,i*GRID+s*ROAD/2);ctx.stroke();}}ctx.globalAlpha=1;
    // center lane dashes and crosswalks
    ctx.strokeStyle='#d0b673';ctx.lineWidth=2;ctx.setLineDash([17,19]);ctx.globalAlpha=.42;for(let i=-5;i<=5;i++){ctx.beginPath();ctx.moveTo(i*GRID,-WORLD);ctx.lineTo(i*GRID,WORLD);ctx.stroke();ctx.beginPath();ctx.moveTo(-WORLD,i*GRID);ctx.lineTo(WORLD,i*GRID);ctx.stroke();}ctx.setLineDash([]);ctx.globalAlpha=1;
    for(let gx=-5;gx<=5;gx++)for(let gy=-5;gy<=5;gy++){let x=gx*GRID,y=gy*GRID;if(Math.abs(x-player.x)<1100&&Math.abs(y-player.y)<1100){ctx.strokeStyle='rgba(224,211,167,.52)';ctx.lineWidth=2;for(let k=-4;k<=4;k++){ctx.beginPath();ctx.moveTo(x-ROAD/2+5,y+k*9);ctx.lineTo(x-ROAD/2+30,y+k*9);ctx.stroke();ctx.beginPath();ctx.moveTo(x+ROAD/2-30,y+k*9);ctx.lineTo(x+ROAD/2-5,y+k*9);ctx.stroke();}}}
    // decorative lamps along sidewalks
    for(let i=-5;i<=5;i++)for(let s of [-1,1])for(let n=-4;n<=4;n++){const x=i*GRID+s*(ROAD/2+18),y=n*GRID+100;if(Math.abs(x-player.x)<950&&Math.abs(y-player.y)<950){ctx.fillStyle='#d6b66e';ctx.globalAlpha=.22;ctx.beginPath();ctx.arc(x,y,20,0,TAU);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#c1a665';ctx.fillRect(x-2,y-2,4,8);}}
    // gold route painted as a fine line along the road
    const points=route().points;ctx.beginPath();ctx.moveTo(player.x,player.y);for(let i=checkpoint;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.strokeStyle='rgba(233,190,101,.26)';ctx.lineWidth=5;ctx.setLineDash([12,12]);ctx.stroke();ctx.setLineDash([]);
    points.forEach((p,i)=>{if(i<checkpoint)return;const active=i===checkpoint;ctx.beginPath();ctx.arc(p[0],p[1],active?23:10,0,TAU);ctx.fillStyle=active?'rgba(234,190,100,.18)':'rgba(234,190,100,.08)';ctx.fill();ctx.strokeStyle=active?'#e7c16e':'#8c784c';ctx.lineWidth=active?2:1;ctx.stroke();if(active){ctx.save();ctx.translate(p[0],p[1]);ctx.rotate(Math.PI/4);ctx.fillStyle='#efcf84';ctx.fillRect(-6,-6,12,12);ctx.restore();}});
    buildings.forEach(b=>{if(Math.abs(b.x-player.x)<1050&&Math.abs(b.y-player.y)<1050)drawBuilding(b);});
    // traffic rides the grid; headlights and tail lamps brighten the night
    traffic.forEach(c=>{if(Math.abs(c.x-player.x)>750||Math.abs(c.y-player.y)>750)return;const a=c.vertical?(c.dir>0?Math.PI/2:-Math.PI/2):(c.dir>0?0:Math.PI);ctx.save();ctx.translate(c.x,c.y);ctx.rotate(a);ctx.fillStyle='#121510';roundedRect(ctx,-12,-20,26,43,6);ctx.fill();ctx.fillStyle=c.color;roundedRect(ctx,-10,-20,20,40,5);ctx.fill();ctx.fillStyle='#b9bca1';ctx.fillRect(-8,-14,16,8);ctx.fillStyle='#db6850';ctx.fillRect(-8,15,4,3);ctx.fillRect(4,15,4,3);ctx.fillStyle='#ffe5a0';ctx.shadowColor='#ffe2a0';ctx.shadowBlur=10;ctx.fillRect(-7,-20,5,3);ctx.fillRect(3,-20,5,3);ctx.restore();});
    // exhaust embers
    particles.forEach(p=>{ctx.globalAlpha=clamp(p.life*2,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,3,0,TAU);ctx.fill();});ctx.globalAlpha=1;
    drawBike();ctx.restore();
  }
  function drawBike(){
    ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.a+Math.PI/2);
    // long ground shadow
    ctx.fillStyle='rgba(0,0,0,.55)';ctx.beginPath();ctx.ellipse(6,5,19,32,0,0,TAU);ctx.fill();
    // tire tread
    ctx.fillStyle='#090b09';roundedRect(ctx,-5,-26,10,19,5);ctx.fill();roundedRect(ctx,-5,13,10,19,5);ctx.fill();
    ctx.strokeStyle='#9b8351';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,-18,7,9,0,0,TAU);ctx.stroke();ctx.beginPath();ctx.ellipse(0,23,7,9,0,0,TAU);ctx.stroke();
    // chassis, tank and rider
    ctx.strokeStyle='#c1a35f';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(-8,2);ctx.lineTo(0,17);ctx.lineTo(8,2);ctx.closePath();ctx.stroke();
    ctx.fillStyle='#a8823d';ctx.beginPath();ctx.moveTo(-8,-10);ctx.quadraticCurveTo(-13,-3,-7,4);ctx.lineTo(7,4);ctx.quadraticCurveTo(13,-3,8,-10);ctx.closePath();ctx.fill();
    ctx.fillStyle='#161a14';roundedRect(ctx,-8,3,16,10,4);ctx.fill();ctx.fillStyle='#c8ad68';ctx.fillRect(-9,12,18,3);
    ctx.fillStyle='#2c241a';ctx.beginPath();ctx.ellipse(0,-2,7,12,-.1,0,TAU);ctx.fill();ctx.fillStyle='#d4b264';ctx.beginPath();ctx.arc(0,-13,6,0,TAU);ctx.fill();ctx.fillStyle='#342c1f';ctx.fillRect(-6,-16,12,4);
    // handlebars & headlight bloom
    ctx.strokeStyle='#c7b17c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-10,-19);ctx.lineTo(10,-19);ctx.stroke();ctx.fillStyle='#ffe4a0';ctx.shadowColor='#f9d982';ctx.shadowBlur=17;ctx.beginPath();ctx.arc(0,-24,4,0,TAU);ctx.fill();ctx.shadowBlur=0;
    // small warm pool ahead
    const grd=ctx.createRadialGradient(0,-39,3,0,-66,66);grd.addColorStop(0,'rgba(250,220,140,.19)');grd.addColorStop(1,'rgba(250,220,140,0)');ctx.fillStyle=grd;ctx.beginPath();ctx.ellipse(0,-65,30,66,0,0,TAU);ctx.fill();
    ctx.restore();
  }

  function drawMinimap(){
    const w=mini.width,h=mini.height,cx=w/2,cy=h/2,scale=.096;
    mctx.clearRect(0,0,w,h);mctx.fillStyle='#111a14';mctx.fillRect(0,0,w,h);
    const ox=cx-player.x*scale,oy=cy-player.y*scale;
    mctx.save();mctx.translate(ox,oy);mctx.fillStyle='#293227';
    for(let i=-6;i<=6;i++){mctx.fillRect(i*GRID*scale-ROAD*scale/2,-h,ROAD*scale,h*2);mctx.fillRect(-w,i*GRID*scale-ROAD*scale/2,w*2,ROAD*scale);}
    mctx.strokeStyle='rgba(219,192,132,.38)';mctx.lineWidth=1;mctx.setLineDash([3,3]);for(let i=-6;i<=6;i++){mctx.beginPath();mctx.moveTo(i*GRID*scale,-h);mctx.lineTo(i*GRID*scale,h);mctx.stroke();mctx.beginPath();mctx.moveTo(-w,i*GRID*scale);mctx.lineTo(w,i*GRID*scale);mctx.stroke();}mctx.setLineDash([]);
    const pts=route().points;mctx.beginPath();mctx.moveTo(player.x*scale,player.y*scale);for(let i=checkpoint;i<pts.length;i++)mctx.lineTo(pts[i][0]*scale,pts[i][1]*scale);mctx.strokeStyle='#d9b560';mctx.lineWidth=2;mctx.stroke();
    pts.forEach((p,i)=>{if(i<checkpoint)return;mctx.fillStyle=i===checkpoint?'#f4d284':'#a18348';mctx.beginPath();mctx.arc(p[0]*scale,p[1]*scale,i===checkpoint?3:2,0,TAU);mctx.fill();});
    traffic.forEach(c=>{mctx.fillStyle='#9f8c64';mctx.fillRect(c.x*scale-1,c.y*scale-1,2,2);});
    mctx.restore();mctx.save();mctx.translate(cx,cy);mctx.rotate(player.a+Math.PI/2);mctx.fillStyle='#f5d178';mctx.beginPath();mctx.moveTo(0,-7);mctx.lineTo(4,5);mctx.lineTo(0,3);mctx.lineTo(-4,5);mctx.closePath();mctx.fill();mctx.restore();
    mctx.strokeStyle='rgba(219,192,132,.25)';mctx.lineWidth=1;mctx.strokeRect(.5,.5,w-1,h-1);
  }
  function frame(now){const dt=Math.min(.04,(now-last)/1000||0);last=now;update(dt);drawWorld();drawMinimap();requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
})();
