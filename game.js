/* game.js - enhanced game logic for Rugby Union Superstar */
(function(){
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  function resize(){ canvas.width = Math.floor(canvas.clientWidth); canvas.height = Math.floor(canvas.clientHeight); }
  window.addEventListener('resize', resize); resize();

  // load sprite
  const sprite = new Image(); sprite.src = 'assets/player.png';

  const AudioSys = (function(){
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    function beep(freq, time=0.08, type='sine', gain=0.12){
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.value = gain; o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + time);
    }
    function crowd(){ const bufferSize = ac.sampleRate * 0.6; const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate); const data = buffer.getChannelData(0); for(let i=0;i<bufferSize;i++) data[i] = (Math.random()*2-1) * Math.exp(-i/bufferSize*2); const s = ac.createBufferSource(); s.buffer = buffer; const g = ac.createGain(); g.gain.value=0.12; s.connect(g); g.connect(ac.destination); s.start(); }
    return {beep,crowd,ac};
  })();

  const SAVE_KEY = 'rugbysuperstar_vfinal';
  function save(state){ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); UI.pushEvent('Saved game'); }
  function load(){ try{ return JSON.parse(localStorage.getItem(SAVE_KEY)||'null'); }catch(e){return null;} }

  function defaultPlayer(name,pos,style){ return { name:name||'Digby', age:15, position:pos||'Fullback', playStyle:style||'Run', season:0, attributes:{speed:55,strength:50,endurance:50,agility:52,passing:48,kicking:40,decision:44}, fitness:85,morale:72,form:50,reputation:12,experience:0,matches:0,tries:0,points:0,caps:0,achievements:[],injury:{status:false,days:0,severity:0},contract:{team:'Local RFC',level:'Junior',salary:0} }; }

  let G = {screen:'menu', season:1, player:null, messages:[]};
  const saved = load(); if(saved && saved.player){ G = saved; UI.pushEvent('Loaded saved career'); } else { G.player = defaultPlayer('Digby','Fullback','Run'); UI.pushEvent('Welcome to Rugby Union Superstar!'); }

  window.RUGBY = {
    startNewCareer(name){ G.player = defaultPlayer(name||'Digby', document.getElementById('selPosition').value, document.getElementById('selStyle').value); G.season=1; G.player.season=0; save(G); refresh(); },
    continueCareer(){ refresh(); },
    showHowTo(){ G.screen='howto'; drawHowTo(); },
    showStats(){ G.screen='stats'; drawStats(); },
    train(){ trainAction(); },
    rest(){ restAction(); },
    playMatch(){ if(G.player.injury.status){ UI.pushEvent('You are injured — rest to recover.'); return; } startMatch(); },
    setPosition(v){ G.player.position=v; save(G); refresh(); },
    setStyle(v){ G.player.playStyle=v; save(G); refresh(); },
    saveToStorage(){ save(G); },
    exportSave(){ window.downloadFile('RugbyUnionSuperstarSave.json', JSON.stringify(G)); }
  };

  function pushMsg(t){ G.messages.unshift({t, time:Date.now()}); if(G.messages.length>80) G.messages.length=80; UI.pushEvent(t); }

  function refresh(){ UI.setSummary(renderSummary()); renderMessages(); document.getElementById('selPosition').value = G.player.position; document.getElementById('selStyle').value = G.player.playStyle; drawIdle(); }

  function renderSummary(){ const p=G.player; return `<div style="font-weight:800">${p.name} — ${p.position}</div><div class="small">Age ${p.age} • Season ${p.season} • Team: ${p.contract.team}</div><div style="height:8px"></div><div class="small">Fitness: ${Math.round(p.fitness)}</div><div class="bar" style="height:10px;background:rgba(255,255,255,0.03);border-radius:6px;overflow:hidden"><i style="display:block;height:100%;background:var(--accent);width:${p.fitness}%"></i></div><div style="height:6px"></div><div class="small">Form: ${p.form} • Morale: ${p.morale}</div><div style="height:6px"></div><div class="small">Matches:${p.matches} Tries:${p.tries} Caps:${p.caps}</div>`; }

  function trainAction(){ const p=G.player; if(p.injury.status){ pushMsg('Injured — cannot train'); return; } const style = p.playStyle; let attr='decision'; if(style==='Run') attr = Math.random()<0.6 ? 'speed' : 'agility'; if(style==='Pass') attr='passing'; if(style==='Kick') attr='kicking'; const gain = Math.floor(Math.random()*4)+1 + Math.floor(p.experience/60); p.attributes[attr] = Math.min(99, p.attributes[attr]+gain); p.fitness = Math.max(0, p.fitness - (Math.floor(Math.random()*7)+4)); p.experience += 2; p.morale = Math.min(100, p.morale+1); pushMsg('Training: +' + gain + ' ' + attr); if(Math.random() < 0.06 + p.reputation/500){ p.reputation = Math.min(999, p.reputation + Math.floor(Math.random()*3)+1); pushMsg('Scouts impressed'); AudioSys.beep(880,0.06); } save(G); refresh(); }

  function restAction(){ const p=G.player; p.fitness = Math.min(100, p.fitness + (Math.floor(Math.random()*11)+8)); p.morale = Math.min(100, p.morale + (Math.floor(Math.random()*5)+2)); pushMsg('Rest: fitness & morale recovered'); save(G); refresh(); }

  function generateOffers(){ const p=G.player; const base=15000 + Math.round(p.reputation*200); const roll=Math.random() + p.reputation/120; const offers=[{team:'Local RFC',level:'Junior',salary:Math.round(base*0.8)}]; if(roll>0.6) offers.push({team:'State Club',level:'Semi-Pro',salary:Math.round(base*1.6)}); if(roll>1.0) offers.push({team:'Super Club',level:'Super',salary:Math.round(base*5)}); if(roll>1.6) offers.push({team:'Australia',level:'National',salary:Math.round(base*10)}); G.offers = offers; }

  let match = {mode:'idle', attacker:null, defenders:[], target:null, timing:null, kick:null, result:null, started:false};

  function startMatch(){ const style = G.player.playStyle; if(style==='Run') startAttack(); else if(style==='Pass') startDefense(); else startKick(); }

  function startAttack(){ match.mode='attack'; match.result=null; match.attacker={x:canvas.width*0.12,y:canvas.height*0.5}; match.target={x:canvas.width*0.9,y:Math.random()*(canvas.height*0.5)+canvas.height*0.25}; match.defenders=[]; const n=Math.floor(Math.random()*3)+2; for(let i=0;i<n;i++) match.defenders.push({x:canvas.width*(0.3 + i*0.14), y:Math.random()*(canvas.height*0.5)+canvas.height*0.25, speed:(Math.random()*1.0)+0.6}); match.started=true; pushMsg('Match: Attack — drag to dodge defenders'); UI.setSummary(renderSummary()); drawMatch(); }

  function startDefense(){ match.mode='defense'; match.timing={cursor:0,speed:(Math.random()*0.012)+0.008, winStart:0.35 + Math.random()*0.05, winEnd:0.55 + Math.random()*0.08}; match.result=null; match.started=true; pushMsg('Match: Defense — tap when the cursor is in the green zone'); drawMatch(); }

  function startKick(){ match.mode='kick'; match.kick={power:0,charging:false}; match.result=null; match.started=true; pushMsg('Match: Kick — hold to charge, release to kick'); drawMatch(); }

  let input={down:false,x:0,y:0,prevDown:false};
  canvas.addEventListener('touchstart', e=>{ e.preventDefault(); const t=e.touches[0]; const r=canvas.getBoundingClientRect(); input.down=true; input.x=(t.clientX - r.left)*(canvas.width/r.width); input.y=(t.clientY - r.top)*(canvas.height/r.height); });
  canvas.addEventListener('touchmove', e=>{ e.preventDefault(); const t=e.touches[0]; const r=canvas.getBoundingClientRect(); input.x=(t.clientX - r.left)*(canvas.width/r.width); input.y=(t.clientY - r.top)*(canvas.height/r.height); });
  canvas.addEventListener('touchend', e=>{ e.preventDefault(); input.down=false; });
  canvas.addEventListener('mousedown', e=>{ const r=canvas.getBoundingClientRect(); input.down=true; input.x=(e.clientX - r.left)*(canvas.width/r.width); input.y=(e.clientY - r.top)*(canvas.height/r.height); });
  canvas.addEventListener('mousemove', e=>{ const r=canvas.getBoundingClientRect(); input.x=(e.clientX - r.left)*(canvas.width/r.width); input.y=(e.clientY - r.top)*(canvas.height/r.height); });
  canvas.addEventListener('mouseup', e=>{ input.down=false; });

  function drawField(){ const g=ctx.createLinearGradient(0,0,0,canvas.height); g.addColorStop(0,'#0b6543'); g.addColorStop(1,'#054a33'); ctx.fillStyle=g; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.lineWidth=2; ctx.strokeRect(canvas.width*0.05,30,canvas.width*0.9,canvas.height-60); ctx.beginPath(); ctx.moveTo(canvas.width*0.5,30); ctx.lineTo(canvas.width*0.5,canvas.height-30); ctx.stroke(); }

  function drawIdle(){ clear(); drawField(); ctx.fillStyle='#ffd88a'; ctx.font='22px Inter, Arial'; ctx.textAlign='left'; ctx.fillText('Career Mode — use the left menu to Train, Play Matches and manage your career.',20,60); UI.setSummary(renderSummary()); }

  function drawHowTo(){ clear(); drawField(); ctx.fillStyle='#ffd88a'; ctx.font='20px Inter, Arial'; ctx.fillText('How to Play',20,60); ctx.font='14px Inter, Arial'; ctx.fillStyle='#fff2d9'; const lines=['• Goal: progress from age 15 → 35; train, play matches, improve stats.','• Train: improves attributes but uses fitness. Rest to recover.','• Match mini-games: Attack (drag), Defense (timing tap), Kick (hold & release).','• Controls: tap left menu, drag/tap canvas during matches.']; let y=100; for(const l of lines){ ctx.fillText(l,20,y); y+=24; } }

  function drawStats(){ clear(); drawField(); ctx.fillStyle='#ffd88a'; ctx.font='20px Inter, Arial'; ctx.fillText('Career Stats',20,60); ctx.font='14px Inter, Arial'; ctx.fillStyle='#fff2d9'; const p=G.player; let y=100; ctx.fillText(`Name: ${p.name} Age: ${p.age} Team: ${p.contract.team}`,20,y); y+=26; ctx.fillText(`Seasons: ${p.season} Matches: ${p.matches} Tries: ${p.tries} Points: ${p.points}`,20,y); y+=26; ctx.fillText(`International Caps: ${p.caps}`,20,y); y+=28; ctx.fillText('Achievements:',20,y); y+=22; if(p.achievements.length==0) ctx.fillText('- None yet',40,y); else for(const a of p.achievements.slice(-10).reverse()){ ctx.fillText('• ' + a,40,y); y+=20; if(y>canvas.height-40) break; } }

  function drawMatch(){ clear(); drawField(); ctx.fillStyle='#ffd88a'; ctx.font='16px Inter, Arial'; ctx.fillText(`Season ${G.season} • ${G.player.contract.team} vs Opponent`,18,42); if(match.mode==='attack'){ ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(match.target.x, match.target.y, 14,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#fffbcc'; ctx.fillText('Try line', match.target.x-30, match.target.y-20); match.defenders.forEach(d=>{ if(d.y < match.attacker.y) d.y += d.speed; else d.y -= d.speed; ctx.fillStyle='#ff7b6b'; ctx.beginPath(); ctx.arc(d.x,d.y,14,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#fff'; ctx.font='11px Inter, Arial'; ctx.fillText('DEF', d.x-12, d.y+26); }); if(input.down){ match.attacker.x += (input.x - match.attacker.x)*0.28; match.attacker.y += (input.y - match.attacker.y)*0.28; } ctx.fillStyle='#ffffff'; ctx.beginPath(); ctx.arc(match.attacker.x, match.attacker.y, 12, 0, Math.PI*2); ctx.fill(); for(const d of match.defenders){ if(Math.hypot(d.x-match.attacker.x,d.y-match.attacker.y) < 26){ match.result = {success:false, reason:'tackled'}; } } if(Math.hypot(match.target.x-match.attacker.x, match.target.y-match.attacker.y) < 22){ const p=G.player; const power=(p.attributes.speed*0.5 + p.attributes.agility*0.4 + p.form*0.5)/3; const chance = Math.min(0.95, Math.max(0.05, 0.3 + (power-40)/200)); match.result = {success: Math.random() < chance, margin: Math.round((power-60)/10)}; } } else if(match.mode==='defense'){ const bx=canvas.width*0.15, bw=canvas.width*0.7, by=canvas.height*0.55, bh=24; ctx.fillStyle='rgba(0,0,0,0.32)'; ctx.fillRect(bx,by,bw,bh); match.timing.cursor += match.timing.speed; if(match.timing.cursor>1) match.timing.cursor=0; ctx.fillStyle='#2d9d3b'; ctx.fillRect(bx + match.timing.winStart*bw, by, (match.timing.winEnd-match.timing.winStart)*bw, bh); const cx = bx + match.timing.cursor*bw; ctx.fillStyle='#ffd14d'; ctx.fillRect(cx-4, by-4, 8, bh+8); ctx.fillStyle='#fff2d9'; ctx.fillText('Tap when cursor is in green to tackle', bx, by-10); if(input.down && !input.prevDown){ const inside = match.timing.cursor >= match.timing.winStart && match.timing.cursor <= match.timing.winEnd; match.result = {success: inside}; if(inside) pushMsg('Perfect tackle'); else pushMsg('Missed timing'); } } else if(match.mode==='kick'){ const bx=canvas.width*0.15, bw=canvas.width*0.7; ctx.fillStyle='rgba(0,0,0,0.2)'; ctx.fillRect(bx, canvas.height-90, bw, 18); ctx.fillStyle='#2aa6ff'; ctx.fillRect(bx, canvas.height-90, bw * match.kick.power, 18); ctx.fillStyle='#fff'; ctx.fillText('Hold to charge power, slide to aim, release to kick', bx, canvas.height-110); const aimX = Math.min(Math.max(input.x||canvas.width*0.5, canvas.width*0.1), canvas.width*0.9); ctx.fillStyle='#fff2b8'; ctx.beginPath(); ctx.arc(aimX, canvas.height*0.4, 8,0,Math.PI*2); ctx.fill(); if(input.down){ match.kick.charging=true; match.kick.power = Math.min(1, match.kick.power+0.02); } else { if(match.kick.charging){ const p=G.player; const power = match.kick.power * (p.attributes.kicking/100) * (1 + p.form/200); const aimOffset = ((input.x || canvas.width*0.5) - canvas.width*0.5) / (canvas.width*0.5); const success = (power * (1 - Math.abs(aimOffset)*0.9)) > 0.35; match.result = {success, power: Math.round(power*100), aim: Math.round(aimOffset*100)}; pushMsg('Kick executed — ' + (success ? 'Good' : 'Poor')); match.kick.power=0; match.kick.charging=false; } } } if(match.result){ if(match.result.success) AudioSys.crowd(); else AudioSys.beep(220,0.06); finalizeMatch(!!match.result.success, match.result); match.mode='idle'; setTimeout(()=>{ drawIdle(); }, 900); match.result=null; } }

  function finalizeMatch(success, detail){ const p=G.player; p.matches +=1; if(success){ const tries = Math.floor(Math.random()*3) + Math.max(0, Math.round(detail.margin||0)); p.tries += tries; p.points += tries*5; p.form = Math.min(100, p.form + Math.floor(Math.random()*7)+3); p.reputation = Math.min(999, p.reputation + Math.floor(Math.random()*4)+1); pushMsg('Great match performance'); } else { p.form = Math.max(0, p.form - (Math.floor(Math.random()*6)+3)); p.morale = Math.max(0, p.morale - (Math.floor(Math.random()*5)+2)); p.reputation = Math.max(0, p.reputation - Math.floor(Math.random()*3)); pushMsg('Tough match — recover and train'); } p.fitness = Math.max(0, p.fitness - (Math.floor(Math.random()*13)+8)); if(Math.random() < 0.03 + (100 - p.fitness)/200){ p.injury.status=true; p.injury.days = Math.floor(Math.random()*16)+5; p.injury.severity = Math.floor(Math.random()*3)+1; pushMsg('Injury sustained — out for ' + p.injury.days + ' days'); } p.experience += Math.floor(Math.random()*7)+3; generateOffers(); save(G); refresh(); }

  function clear(){ ctx.clearRect(0,0,canvas.width,canvas.height); }

  function drawIdle(){ clear(); drawField(); ctx.fillStyle='#ffd88a'; ctx.font='22px Inter, Arial'; ctx.textAlign='left'; ctx.fillText('Career Mode — use the left menu to Train, Play Matches and manage your career.',20,60); UI.setSummary(renderSummary()); }

  function drawHowTo(){ clear(); drawField(); ctx.fillStyle='#ffd88a'; ctx.font='20px Inter, Arial'; ctx.fillText('How to Play',20,60); ctx.font='14px Inter, Arial'; ctx.fillStyle='#fff2d9'; const lines=['• Goal: progress from age 15 → 35; train, play matches, improve stats.','• Train: improves attributes but uses fitness. Rest to recover.','• Match mini-games: Attack (drag), Defense (timing tap), Kick (hold & release).','• Controls: tap left menu, drag/tap canvas during matches.']; let y=100; for(const l of lines){ ctx.fillText(l,20,y); y+=24; } }

  function drawStats(){ clear(); drawField(); ctx.fillStyle='#ffd88a'; ctx.font='20px Inter, Arial'; ctx.fillText('Career Stats',20,60); ctx.font='14px Inter, Arial'; ctx.fillStyle='#fff2d9'; const p=G.player; let y=100; ctx.fillText(`Name: ${p.name} Age: ${p.age} Team: ${p.contract.team}`,20,y); y+=26; ctx.fillText(`Seasons: ${p.season} Matches: ${p.matches} Tries: ${p.tries} Points: ${p.points}`,20,y); y+=26; ctx.fillText(`International Caps: ${p.caps}`,20,y); y+=28; ctx.fillText('Achievements:',20,y); y+=22; if(p.achievements.length==0) ctx.fillText('- None yet',40,y); else for(const a of p.achievements.slice(-10).reverse()){ ctx.fillText('• ' + a,40,y); y+=20; if(y>canvas.height-40) break; } }

  function loop(){ if(G.screen==='howto') drawHowTo(); else if(G.screen==='stats') drawStats(); else if(match.mode!=='idle') drawMatch(); else drawIdle(); input.prevDown = input.down; requestAnimationFrame(loop); }
  loop();

