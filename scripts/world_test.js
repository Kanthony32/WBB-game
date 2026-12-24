/* The world test: many seasons with nobody at the wheel, then a list of rules the
 * world must keep. Runs on index.html itself, so it tests what ships.
 *   node scripts/world_test.js [seasons] [--report docs/SIMULATION-REPORT.md] */
const fs=require('fs'),path=require('path');
const args=process.argv.slice(2),YEARS=+args.find(a=>/^\d+$/.test(a))||10,rep=args.includes('--report')?args[args.indexOf('--report')+1]:'';
global.localStorage={_d:{},getItem(k){return this._d[k]??null},setItem(k,v){this._d[k]=String(v)},removeItem(k){delete this._d[k]}};
const h=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const code=[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).filter(s=>!/document\.addEventListener\('change',onChange\)/.test(s)&&!/^\s*\/\* art\.js/.test(s)).join('\n;\n');
new Function('require','YEARS','rep','fs',code+`
const out=[],res=[],ok=(t,c,d)=>{res.push([!!c,t,d||'']);console.log((c?'ok   ':'FAIL ')+t+(d?'  ('+d+')':''));};
const mk=(s,seed,o={})=>{const g=Core.create(DATA.programs.findIndex(p=>p.school===s),'Coach T',o);g.simSeed=seed;g.worldSeed=seed;Coach.ensure(g);g.coach.seed=seed;Prog.ensure(g);Prog.create(g,'Coach T','tactician');return g;};
const week=g=>{if(Sim.pendingGame(g)){Sim.playNextGame(g);return;}Sim.nextWeek(g,{auto:false});};
const season=(g,each)=>{let n=0;while(g.week<28&&n++<170){if(each)each(g);week(g);}};
const roll=g=>{World.roll(g);Prog.seasonEnd(g);const o=Core.rollover(g);Coach.offseason(g);Prog.newSeason(g);return o;};
const avg=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length),r1=x=>Math.round(x*10)/10;
const print=g=>Kernel.hs(JSON.stringify([g.record,g.roster.map(p=>[p.id,p.ovr]),g.world,g.pg.lg&&g.pg.lg.t,g.k.arc.map(a=>a.h)]));

/* 1. seasons on their own */
const runs=[],bad=[];
for(const [s,seed] of [['Kansas',11],['Mercer',12],['Georgia Tech',13],['South Carolina',14]]){
  const g=mk(s,seed),t0=Date.now(),rows=[];
  for(let y=0;y<YEARS;y++){
    season(g);World.apply(g);const st=DATA.programs.filter(p=>p.school!==s).map(p=>p.strength).sort((a,b)=>b-a),ch=(g.tournaments.ncaa||{}).champion;
    const pres0=Object.fromEntries(DATA.programs.map(p=>[p.school,p.prestige]));
    const o=roll(g);World.apply(g);bad.push(...Kernel.check(g).map(x=>s+' year '+(y+1)+': '+x));
    const sizes=DATA.programs.filter(p=>p.school!==s).map(p=>p.roster.length),a=g.k.arc[g.k.arc.length-1];
    if(Math.max(...sizes)>15||Math.min(...sizes)<12)bad.push(s+' year '+(y+1)+': roster of '+Math.min(...sizes)+' to '+Math.max(...sizes));
    rows.push({ch,rec:a.rec,st:[st[0],st[25],st[63],st[124]],mine:Core.strengthOf(g),coach:a.count['coach-out']||0,tr:a.count['transfer-in']||0,up:DATA.programs.filter(p=>p.prestige>pres0[p.school]).length,down:DATA.programs.filter(p=>p.prestige<pres0[p.school]).length,fic:0});
  }
  runs.push({s,g,rows,ms:Date.now()-t0,size:JSON.stringify(g).length});
}
ok('Rules of the world hold in every season',!bad.length,bad.slice(0,3).join('; ')||runs.length*YEARS+' seasons');
const champs={};for(const r of runs)for(const y of r.rows)champs[y.ch]=(champs[y.ch]||0)+1;
const topc=Object.entries(champs).sort((a,b)=>b[1]-a[1]),tot=runs.length*YEARS;
ok('No program owns the title',topc[0][1]/tot<=.25,topc[0][0]+' '+topc[0][1]+' of '+tot);
const first=runs.map(r=>r.rows[0].st),lastS=runs.map(r=>r.rows[YEARS-1].st),mv=i=>r1(avg(lastS.map(x=>x[i]))-avg(first.map(x=>x[i])));
ok('Talent does not run away',Math.abs(mv(0))<=7&&Math.abs(mv(2))<=7&&avg(lastS.map(x=>x[0]))<98,'best '+mv(0)+', 64th '+mv(2)+', last '+mv(3)+' after '+YEARS+' years');
const co=avg(runs.flatMap(r=>r.rows.map(y=>y.coach))),tr=avg(runs.flatMap(r=>r.rows.slice(1).map(y=>y.tr)));
ok('Coaches move every year',co>=5&&co<=35,r1(co)+' of 126 a year');
ok('Players move every year',tr>=40&&tr<=260,r1(tr)+' transfers a year');
const pd=runs.map(r=>DATA.programs.length&&(World.apply(r.g),DATA.programs.map(p=>p.prestige))),five=avg(pd.map(l=>l.filter(x=>x===5).length)),one=avg(pd.map(l=>l.filter(x=>x===1).length));
ok('Programs rise and fall',avg(runs.map(r=>r.rows.reduce((a,y)=>a+y.up+y.down,0)))>=2&&five>=3&&five<=16,r1(five)+' five-star programs, '+r1(one)+' one-star, at the end');
ok('Everybody can pay their bills',runs.every(r=>Object.values(r.g.k.prog).every(e=>e.bud>=0&&e.bud<=1500)&&r.g.budget>=0),runs.map(r=>r.s+' '+Core.money(r.g.budget)).join(', '));
ok('Saves stay small enough',Math.max(...runs.map(r=>r.size))<1700000,Math.max(...runs.map(r=>Math.round(r.size/1024)))+' KB after '+YEARS+' seasons');

/* 2. the same save makes the same world */
{const a=mk('Kansas',77);season(a);roll(a);const b=JSON.parse(JSON.stringify(a)),c=JSON.parse(JSON.stringify(a));season(b);roll(b);season(c);roll(c);ok('The same save plays out the same way twice',print(b)===print(c),String(print(b)));}
/* 3. history cannot be edited */
{const g=JSON.parse(JSON.stringify(runs[0].g));ok('Every sealed season matches its seal',runs.every(r=>Kernel.verify(r.g)===null));g.k.arc[1].champion='Nobody';ok('An edited season is caught',Kernel.verify(g)===g.k.arc[1].y);}
/* 4. recovery */
{const g=mk('Mercer',5),id=Careers.create(localStorage,g);for(let i=0;i<6;i++)week(g);Careers.save(localStorage,id,g);Careers.spare(localStorage,id,g);localStorage.setItem(Careers.KEY(id),localStorage.getItem(Careers.KEY(id)).slice(0,90000));const r=Careers.load(localStorage,id);ok('A damaged save opens from the spare copy',!!r&&r.recovered&&r.week===g.week);}
/* 5. one event, many effects */
{const g=mk('Mercer',6);for(let i=0;i<12;i++)week(g);const s=(g.prospects.find(p=>p.rp&&!p.signedElsewhere&&!p.committed&&p.rp.rivals.some(r=>r.school==='Duke'))?'Duke':g.prospects.find(p=>p.rp&&!p.signedElsewhere&&!p.committed).rp.rivals[0].school);
 const who=g.prospects.filter(p=>p.rp&&!p.committed&&!p.signedElsewhere&&p.rp.rivals.some(r=>r.school===s)),b=avg(who.map(p=>p.rp.rivals.find(r=>r.school===s).rel));
 const i=Front.vacate(g,s,'fired').ev,af=avg(who.map(p=>p.rp.rivals.find(r=>r.school===s).rel));
 for(let k=0;k<12&&g.week<27;k++)week(g);season(g);roll(g);const l=[...g.k.ev,...g.k.arc.flatMap(a=>a.tx.map(t=>({i:t[0],t:t[1]})))];const ch=Kernel.chain(g,i);
 ok('One firing reaches recruits, players and the plan',af<b-5&&ch.length>=2,who.length+' recruits cooled from '+r1(b)+' to '+r1(af)+', '+(ch.length-1)+' later events trace back to it');}
/* 6. a recruit from first look to enrollment, with the people around her */
{const g=mk('Mercer',21),need=Coach.needs(g).find(n=>n.short),pool=g.prospects.filter(p=>p.rp&&p.fic&&!p.committed&&!p.signedElsewhere&&p.cls===String(Core.yb()+1)&&p.ovr<=72&&p.ovr>=62).sort((a,b)=>b.ovr-a.ovr).slice(0,7),stages=new Set(),seen=new Set();
 const st=()=>{for(const p of pool)stages.add(Coach.stageOf(g,p));};st();for(const p of pool)Coach.setTier(g,p.id,'active');st();Rec.autoAssign(g);
 const talk=()=>{let n=0;Talk.view(g);const c=g.recruitConversation;if(c.menu)Talk.say(g,c.party?c.menu[n].k:'ask:'+['minutes','growth','family','status'][g.week%4]);while(!c.answered&&n++<9)Talk.say(g,c.opts[0].k);g.recruitConversation=undefined;};
 const T=f=>{try{f();return true;}catch(e){g.recruitConversation=g.recruitConversation&&g.recruitConversation.answered?undefined:g.recruitConversation;return false;}};
 while(g.week<28){for(const p of pool){if(p.committed||p.signedElsewhere)continue;g.ap=9;if(T(()=>Core.conversation(g,p.id)))talk();st();
   const k=Rec.partKeys(p)[g.week%3];if(T(()=>Rec.reach(g,p.id,k))){seen.add(k);talk();}
   if(g.week>=3&&!p.offered)T(()=>Coach.offer(g,p.id));st();if(g.week>=5&&p.offered&&!p.rp.home)T(()=>Coach.homeVisit(g,p.id,p.rp.priorities.concat(['cult','fac','dev']).filter((x,i,a)=>a.indexOf(x)===i).slice(0,3)));if(g.week>=6&&p.offered&&!p.rp.visited)T(()=>Coach.visit(g,p.id,Coach.archOf(p).stops));st();}
  for(const k of ['recruit','practice','game'])if(!Meet.blocked(g,k))Meet.hold(g,k);week(g);st();}
 const mine=pool.filter(p=>p.committed),ids=mine.map(p=>p.id),recs=Rec.recs(g).length,mins=Meet.minutes(g).length;roll(g);
 ok('Recruits go from first look to enrollment',mine.length>=2&&ids.every(id=>g.roster.some(p=>p.id===id)),mine.length+' of 7 signed and enrolled, '+[...stages].length+' stages seen');
 ok('Family, high school and club coaches all have conversations',seen.size===3);
 ok('Assistants recommend, meetings are recorded',recs>0&&mins>30,recs+' recommendations, '+mins+' meetings kept');
 out.push(['class',mine.map(p=>p.name+' '+p.ovr)]);}
/* 7. does it matter whether you do the work? */
{const go=(work,seed)=>{const g=mk('Mercer',seed);while(g.week<28){if(work){const reach=62+g.prestige*5,l=g.prospects.filter(p=>p.rp&&!p.committed&&!p.signedElsewhere&&p.cls===String(Core.yb()+1)&&p.ovr<=reach+9).sort((a,b)=>b.ovr-a.ovr).slice(0,7);for(const p of l){try{if(p.rp.tier==='watch')Coach.setTier(g,p.id,'active');}catch(e){}for(const f of [()=>!p.offered&&Coach.offer(g,p.id),()=>Coach.act(g,p.id,'call'),()=>!p.rp.visited&&p.offered&&Coach.visit(g,p.id,Coach.archOf(p).stops)])try{if(g.ap>0)f();}catch(e){}}
   for(const k of ['recruit','practice','game'])if(!Meet.blocked(g,k))Meet.hold(g,k);}week(g);}return [g.prospects.filter(p=>p.committed&&p.cls===String(Core.yb()+1)).map(p=>p.ovr),g.record.w];};
 const A=[1,2,3,4,5].map(i=>go(1,900+i)),B=[1,2,3,4,5].map(i=>go(0,900+i)),n=x=>r1(avg(x.map(z=>z[0].length))),w=x=>r1(avg(x.map(z=>z[1])));
 ok('Recruiting is won by doing it',avg(A.map(z=>z[0].length))>avg(B.map(z=>z[0].length))+1,'worked: '+n(A)+' signees, '+w(A)+' wins; left alone: '+n(B)+' signees, '+w(B)+' wins');out.push(['work',n(A),w(A),n(B),w(B)]);}
const cal=(()=>{const g=mk('Kansas',31);return Leg.calibrate(g);})();ok('Title odds in range',cal.share<=25&&cal.upsets>=5&&cal.upsets<=25,cal.top+' '+cal.share+'%, upsets '+cal.upsets+'%');
const fails=res.filter(x=>!x[0]).length;
if(rep){
  const L=[];L.push('# Multi-season simulation report','',\`Made by \\\`node scripts/world_test.js \${YEARS} --report\\\` from the \\\`index.html\\\` in this repo. \${runs.length} careers, \${YEARS} seasons each, nobody playing the user's side. Ratings are invented game numbers.\`,'','## Checks','','| Result | Check | Detail |','|---|---|---|',...res.map(x=>\`| \${x[0]?'pass':'**FAIL**'} | \${x[1]} | \${x[2]} |\`));
  L.push('','## Champions','',topc.map(([s,n])=>\`\${s} \${n}\`).join(', '),'','## Year by year','','Strength is the best, 26th, 64th and last opponent.','');
  for(const r of runs){L.push(\`### \${r.s}\`,'','| Season | Record | Champion | Strength | Coaches out | Transfers in | Up / down a star |','|---|---|---|---|---|---|---|',...r.rows.map((y,i)=>\`| \${i+1} | \${y.rec.join('-')} | \${y.ch} | \${y.st.map(Math.round).join(' / ')} | \${y.coach} | \${y.tr||'0'} | \${y.up} / \${y.down} |\`),'');}
  fs.writeFileSync(rep.replace(/^~/,''),L.join('\\n')+'\\n');
}
console.log(fails?fails+' FAILED':'ALL PASSED');process.exitCode=fails?1:0;
`)(require,YEARS,rep,fs);
