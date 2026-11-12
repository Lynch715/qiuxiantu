// Local browser fixture only: synthetic adults, in-memory storage and localhost SSE.
// Mock wording is prescribed and is NOT evidence of live-model writing quality.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const env=require('./power-scale-env.cjs'),{sse}=require('./xian-mock');
const root=path.resolve(__dirname,'..'),port=8974,origin=`http://127.0.0.1:${port}`;
const e=env();
e.run(`
  S.runId='npc-dialogue-synthetic-qa';S.freedom='mid';S.memLong=true;
  S.player.name='陆行';S.player.gender='男';S.player.age=30;S.player.realm=parseRealm('筑基初期');
  S.player.faction='散修';S.player.money=10000;S.player.hp=100;S.player.attributes.谈吐=65;
  S.player.backstory='成年后在溪山镇定居，与沈清结为夫妻。';S.player.personality=['平和'];
  S.npcs=[normNpc({name:'沈清',gender:'女',age:30,realm:'筑基初期',identity:'丹师',faction:'散修',
    relation:'妻子',personality:['直爽','爱开玩笑'],好感度:90,爱恋值:90,mood:'轻松',
    appearance:'青衣束发',secret:'正在为伴侣准备一件小礼物',alive:true,location:'溪山镇·听雨居'}),
    normNpc({name:'柳峻',gender:'男',age:35,realm:'筑基初期',identity:'制符师',faction:'散修',
    relation:'朋友',personality:['寡言','谨慎'],好感度:60,mood:'平静',alive:true,
    appearance:'灰衣',secret:'留着故乡亲人的旧信',location:'溪山镇·听雨居'})];
  S.rels=[];S.origRel={沈清:'妻子',柳峻:'朋友'};relSet('陆行','沈清','夫妻','合成夹具既有关系');
  S.sect=null;S.quests=[];S.vendettas=[];S.scars=[];S.ailments=[];S.debts=[];
  S.turn=8;S.elapsedDays=30;S.months=1;S.date=dateStr();S.pending=null;S.over=false;
  S.scene={location:'溪山镇·听雨居',present:['沈清','柳峻'],unresolved:['修补药篮的一根细绳'],uAge:{'修补药篮的一根细绳':7}};
  S.npcs[0].notes='药篮少了一根细绳，已说好有空再补';
  S.npcs[0].memory=['昨日：药篮少了一根细绳，已说好有空再补','今日：药篮少了一根细绳，已说好有空再补','成婚时相约彼此照顾'];
  S.history=[1,2,3].map(i=>({turn:i+4,action:'与沈清闲聊',summary:'药篮少了一根细绳，已说好有空再补',narr:'沈清又提起药篮少了一根细绳，已说好有空再补。',led:[]}));
  S.recent=S.history.map(h=>({turn:h.turn,action:h.action,narrative:h.narr}));
  S.ledger=['第7回：药篮少了一根细绳，已说好有空再补'];S.ledgerPending=[];S.ledgerOld=[];S.volumes=[];
  S.world.events=[];S.world.threads=[];S.world.tianjiao=[];S.engineNews=[];S.consequences=[];S.knowledge=[];
  S.intimacyLog=[];S.chapters=[];S.lastTurn=null;S.convoState=null;
  S.lastOptions=[{text:'与沈清面谈',type:'talk',target:'沈清'},{text:'与柳峻面谈',type:'talk',target:'柳峻'},
    {text:'在听雨居歇息',type:'normal',days:1}];
`);
const fixture=e.val('S');
const status={fixture:true,liveModel:false,requests:0,byKind:{},lastRequests:[],browser:null,errors:0};
function kindOf(prompt){
  if(prompt.includes('你现在扮演修真界中的人物'))return 'talk';
  if(prompt.includes('你是修仙文字游戏的判定员'))return 'classify';
  if(prompt.includes('请把它压成一段'))return 'summary';
  if(/【玩家本回合行动】与[^\n]+谈过之后/.test(prompt))return 'aftermath';
  if(/【玩家本回合行动】[^\n]*(同房|共度良宵)/.test(prompt))return 'intimacy';
  return 'turn';
}
function observe(prompt,kind){
  const rules=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/const NPC_DIALOGUE_RULES\s*=\s*`([\s\S]*?)`;/);
  const row={number:++status.requests,kind,chars:prompt.length,
    personalityRules:!!(rules&&prompt.includes(rules[1])),
    voiceGuide:/已有性格：[^\n]+；身份：/.test(prompt),
    currentTopic:prompt.includes('【当前回应重点】')&&prompt.includes('玩家最新一句或行动决定当前回应'),
    antiRepeat:prompt.includes('同一提醒、担忧、解释或结论说过便停')&&prompt.includes('不在结尾顺带再提醒一次'),
    recallSection:prompt.includes('【按本句可查阅的往事】'),
    minorMatterMentions:(prompt.match(/药篮少了一根细绳/g)||[]).length,
    adultPartner:prompt.includes('沈清')&&prompt.includes('30'),
    factContract:prompt.includes('【事实与结算约束】')};
  status.byKind[kind]=(status.byKind[kind]||0)+1;status.lastRequests.push(row);
  status.lastRequests=status.lastRequests.slice(-16);
}
function responseFor(prompt,kind){
  if(kind==='classify')return {risky:false,kind:'日常',attr:'',level:'',days:1};
  if(kind==='summary')return {text:'本地夹具记录：在听雨居与友人、伴侣交谈。'};
  if(kind==='talk'){
    const name=(prompt.match(/你现在扮演修真界中的人物「([^」]+)」/)||[])[1]||'沈清';
    const count=status.byKind.talk||1;
    return {reply:`（本地夹具第${count}句。${name}将手里的茶杯放回桌上，转身听完你的话。）「听见了，今日就陪你坐一会儿。窗边暖和，靠这边些。方才的话已经说清，不必着急，我们慢慢聊眼前想聊的。」`,
      innerThought:'这是固定的本地验收回复，仅验证请求与界面流程。',mood:'轻松',favor:0,
      attempt:null,revealSecret:false,endTalk:false,effects:null,summary:'在听雨居交谈陪伴'};
  }
  const intimacy=kind==='intimacy';
  const narrative=intimacy?
    '【本地夹具固定正文】沈清收好茶具，在陆行身边坐下。两人说起眼前的心情，她认真听完，轻轻抱了抱他，又笑着回应他的关心。窗外的雨停了，他们靠在一处，说了些彼此喜欢的日常小事。夜渐深，屋里终于安静下来。次晨，两人起身开窗，约好今日一起吃早饭，再商量如何安排这一天。这里没有新的差事，也没有追加任何财物或关系结算；这段预设文字仅用于检查一夜相伴的真实页面流程和请求策略。':
    '【本地夹具固定正文】谈话告一段落，沈清把茶杯收回桌上。陆行看了看窗外，院里的雨已经停了。他们相互点头，各自整理手边的东西。柳峻仍在一旁安静坐着，没有人催促谁立刻出门，也没有添出新的差事。陆行可以继续与沈清相伴，也可以找柳峻说说话，或者在家中歇息片刻。说过的话留在记录里，此刻只是顺着当下的生活自然收束。这段预设文字仅用于检查页面上的完整请求与结算流程。';
  return {narrative,summary:intimacy?'相伴一夜，次晨起居':'交谈后在听雨居休息',
    scene:{location:'溪山镇·听雨居',present:['沈清','柳峻'],unresolved:['修补药篮的一根细绳']},
    check:null,playerChanges:{},npcUpdates:[],newNpcs:[],npcEvents:[],rumors:[],questUpdates:[],newQuests:[],
    worldUpdates:[],newWorldEvents:[],duel:null,gameOver:false,
    options:[{text:'与沈清面谈',type:'talk',target:'沈清'},{text:'与柳峻面谈',type:'talk',target:'柳峻'},
      {text:'在听雨居歇息',type:'normal',days:1}]};
}
function page(){
  let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  // Every application localStorage access resolves to this ephemeral Map; boot never reads IndexedDB.
  html=html.replace(/\blocalStorage\b/g,'qaStorage');
  const memoryScript=`<script>const qaMemory=new Map();const qaStorage={getItem:k=>qaMemory.has(k)?qaMemory.get(k):null,setItem:(k,v)=>qaMemory.set(k,String(v)),removeItem:k=>qaMemory.delete(k),key:i=>[...qaMemory.keys()][i]||null,get length(){return qaMemory.size;}};</script>`;
  html=html.replace('<script>',memoryScript+'<script>');
  const boot='async function boot(){';if(!html.includes(boot))throw Error('Fixture boot marker missing');
  const inject=`
    cfg={base:'${origin}/__qa/llm',key:'synthetic-fixture-only',model:'fixture-no-live-model',think:false};
    const qaNativeFetch=window.fetch.bind(window);
    window.fetch=(input,options)=>{const u=new URL(typeof input==='string'?input:input.url,location.href);if(u.origin!==location.origin)return Promise.reject(new Error('Local fixture blocks external requests'));return qaNativeFetch(input,options);};
    bookPut=async()=>{};bookAll=async()=>[];bookLost=async()=>{};bookClear=async()=>{};
    kvGet=async()=>null;kvPut=async()=>{};kvDel=async()=>{};slotsLoad=async()=>{};
    saveGame=()=>{qaReport();return true;};
    S=migrate(${JSON.stringify(fixture)});storageProtected=false;showGame();
    function qaReport(){if(!S)return;const wife=findNpc('沈清');
      qaNativeFetch('/__qa/telemetry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        ready:true,turn:S.turn,days:S.elapsedDays,conversationMessages:convo?convo.msgs.length:0,
        intimacyCount:(S.intimacyLog||[]).length,pending:!!S.pending,
        originalMemoriesPreserved:!!wife&&${JSON.stringify(fixture.npcs[0].memory)}.every(x=>(wife.memory||[]).includes(x)),
        memoryCount:wife?(wife.memory||[]).length:0,configuredLocal:cfg.base==='${origin}/__qa/llm'
      })}).catch(()=>{});
    }
    const badge=document.createElement('div');badge.id='npcQaBanner';badge.style.cssText='position:fixed;left:8px;bottom:8px;z-index:9999;max-width:440px;padding:7px 12px;background:#fff8d8;border:1px solid #9c8749;font-size:12px;pointer-events:none';
    badge.textContent='NPC 本地验收夹具｜全为合成成年人物｜回复为固定 mock，不代表真实模型文风｜不读取或保存真实存档';document.body.appendChild(badge);
    qaReport();if(window.xianStartup)window.xianStartup.ready();return;
  `;
  return html.replace(boot,boot+inject);
}
function json(res,code,data){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function readBody(req,done){let body='';req.on('data',c=>{body+=c;if(body.length>3000000)req.destroy();});req.on('end',()=>{try{done(JSON.parse(body));}catch(_){status.errors++;done(null);}});}
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,origin);
  if(u.pathname==='/__qa/status')return json(res,200,status);
  if(u.pathname==='/__qa/telemetry'&&req.method==='POST')return readBody(req,data=>{
    if(!data||typeof data!=='object')return json(res,400,{error:'Invalid fixture telemetry'});
    status.browser=Object.fromEntries(['ready','turn','days','conversationMessages','intimacyCount','pending','originalMemoriesPreserved','memoryCount','configuredLocal']
      .filter(k=>typeof data[k]==='boolean'||typeof data[k]==='number').map(k=>[k,data[k]]));json(res,200,{ok:true});
  });
  if(u.pathname==='/__qa/llm/chat/completions'&&req.method==='POST')return readBody(req,data=>{
    if(!data||!Array.isArray(data.messages))return json(res,400,{error:'Invalid fixture request'});
    const prompt=data.messages.map(m=>typeof m.content==='string'?m.content:'').join('\n'),kind=kindOf(prompt);
    observe(prompt,kind);const body=responseFor(prompt,kind);
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});res.end(sse(body));
  });
  if(u.pathname==='/__qa'||u.pathname==='/__qa/'){
    try{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'"});res.end(page());}
    catch(_){status.errors++;res.end('Fixture page could not be prepared');}return;
  }
  const rel=u.pathname.replace(/^\/__qa\//,'/');
  if(!/^\/(?:avatars\/[^/]+\.(?:png|webp)|icon\/[^/]+\.png|scenes\/[^/]+\.(?:png|webp)|(?:cover|avatar-sheet|app_icon)\.png|favicon\.ico|site\.webmanifest)$/.test(rel))return json(res,404,{error:'Not a fixture asset'});
  const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep))return json(res,403,{error:'Invalid fixture asset'});
  fs.readFile(file,(err,data)=>{if(err)return json(res,404,{error:'Missing fixture asset'});
    res.writeHead(200,{'Content-Type':file.endsWith('.webmanifest')?'application/manifest+json':file.endsWith('.ico')?'image/x-icon':file.endsWith('.webp')?'image/webp':'image/png'});res.end(data);});
});
server.listen(port,'127.0.0.1',()=>console.log(`NPC dialogue fixture: ${origin}/__qa (mock only); status: ${origin}/__qa/status`));
