// NPC 个性与话题回归：只用合成局，不读取玩家存档、不调用模型。
const assert=require('node:assert/strict');
const {env,BASE}=require('./xjv2-env.cjs');
let passed=0;
const test=(name,fn)=>{fn();passed++;console.log('✓ '+name);};
const J={fate:10,months:1/30,check:null};
function setup(){
  const e=env(undefined,137);e.run(BASE);
  e.run(`var wife=findNpc('沈清');wife.personality=['寡言','嘴硬心软'];wife.age=30;wife.realm=parseRealm('筑基初期');wife.location=S.scene.location;wife.secret='年轻时曾替师门保管一枚无人知晓的旧印';wife.secretKnown=false;wife.notes='早年相识，已有夫妻关系';wife['谈吐']=50;wife['爱恋值']=85;S.player.age=30;S.player.realm=parseRealm('筑基中期');S.player.fert=.5;wife.fert=.5;S.scene.present=[wife.name];
    wife.memory=['甲子年正月上旬：药篮绳已经补好。','甲子年二月下旬：药篮绳已经补好。','甲子年三月上旬：山寺旧约定在秋末重逢。','甲子年四月上旬：一起选了窗边的位置。'];
    wife.life=[{day:0,text:'修补了药篮绳'}];S.scene.unresolved=['药篮绳已经补好'];
    S.history=[{turn:1,action:'修补药篮绳',summary:'药篮绳已经补好',narr:'沈清把药篮绳补好了。',led:[]}];S.recent=[{action:'修补药篮绳',narrative:'沈清把药篮绳补好了。'}];
    S.ledger=['甲子年正月上旬：药篮绳已经补好'];S.volumes=[{from:1,to:1,text:'药篮绳已经补好，随后二人闲坐。'}];
    convo={npc:wife,msgs:[],gains:[],favorTotal:0};worldState();`);
  return e;
}
function recall(e,line){return e.val(`npcMemoryContext(wife,${JSON.stringify(line)})`);}
function prompt(e,line,roll=null){return e.run(`convoPrompt(wife,${JSON.stringify(line)},${JSON.stringify(roll)})`);}
function focusTail(p){return p.slice(p.lastIndexOf('【当前回应重点】'));}

test('寡言嘴硬和活泼温柔有不同的接话与动作倾向，复合性格仍并存',()=>{
  const e=setup(),one=e.run('npcVoiceGuide(wife)');
  const two=e.run(`npcVoiceGuide(Object.assign({},wife,{personality:['活泼','温柔']}))`);
  assert(one.includes('话少而有实意'));assert(one.includes('嘴上保留一点倔意'));
  assert(two.includes('轻巧的打趣'));assert(two.includes('细小行动回应'));assert.notEqual(one,two);
});
test('旧档字符串性格、缺失性格和谈吐都可读取，不凭身份新造人格',()=>{
  const e=setup();
  assert(e.run(`npcVoiceGuide({personality:'害羞、温柔'})`).includes('表达有所停顿'));
  assert(e.run(`npcVoiceGuide({identity:'长老'})`).includes('性格尚未明确'));
  assert(!e.run(`npcVoiceGuide({谈吐:''})`).includes('措辞朴实'));
  assert.doesNotThrow(()=>e.run('npcVoiceGuide(null)'));
});
test('否定的性格不误作正向证据，肯定短语不善言辞与不拘小节仍识别',()=>{
  const e=setup();
  for(const personality of ['不冷淡','不再冷淡','不是很冷淡','并非寡言','从未冷淡']){
    const guide=e.run(`npcVoiceGuide({personality:[${JSON.stringify(personality)}]})`);
    assert(!guide.includes('语气收敛'),personality);assert(!guide.includes('话少而有实意'),personality);
  }
  assert(e.run(`npcVoiceGuide({personality:['不善言辞']})`).includes('话少而有实意'));
  assert(e.run(`npcVoiceGuide({personality:['不拘小节']})`).includes('回应利落直白'));
});
test('人物提示只读且稳定，姓名之外不因性别年龄改变声音',()=>{
  const e=setup(),control=setup(),before=e.run('JSON.stringify(S)');
  const one=e.run('npcVoiceGuide(wife)');assert.equal(one,e.run('npcVoiceGuide(wife)'));
  assert.equal(one,e.run(`npcVoiceGuide(Object.assign({},wife,{age:2000,gender:'男'}))`));
  assert.equal(e.run('JSON.stringify(S)'),before);assert.equal(e.run('Math.random()'),control.run('Math.random()'));
});
test('完全相同记录仅在投影中去重，跨日记录与不同结果保留，原始记忆不裁剪',()=>{
  const e=setup();e.run(`wife.memory.push(wife.memory[0],'  '+wife.memory[0]+'  ','甲子年五月上旬：药篮绳尚未补好。','',null,{text:'旧格式原记录'});`);
  const before=e.run('JSON.stringify(wife.memory)'),result=recall(e,'');
  assert.equal(result.background.filter(t=>t.includes('药篮绳已经补好')).length,2);
  assert(result.background.includes('甲子年正月上旬：药篮绳已经补好。'));
  assert(result.background.includes('甲子年二月下旬：药篮绳已经补好。'));
  assert(result.background.includes('甲子年五月上旬：药篮绳尚未补好。'));
  assert.deepEqual(result.recalled,[]);assert.equal(e.run('JSON.stringify(wife.memory)'),before);
});
test('跨日两次相同赠丹都保留各自日期，召回时最新一笔在前',()=>{
  const e=setup();e.run(`wife.memory=['甲子年正月上旬：赠给韩七一枚回春丹。','甲子年二月下旬：赠给韩七一枚回春丹。'];`);
  const original=e.val('wife.memory'),r=recall(e,'回春丹是何时赠给我的？');
  assert.deepEqual(r.background,original);assert.deepEqual(r.recalled,[original[1],original[0]]);
  assert.deepEqual(e.val('wife.memory'),original);
});
test('抱抱你只回应当前亲近，不召回药篮琐事；背景事实仍存在',()=>{
  const e=setup(),r=recall(e,'抱抱你');
  assert.deepEqual(r.recalled,[]);assert(r.background.some(t=>t.includes('药篮绳')));
  const p=prompt(e,'抱抱你');assert(p.includes('药篮绳已经补好'));assert(!focusTail(p).includes('药篮绳'));
});
test('主动问药篮绳时召回对应原文，不把无关旧约都推荐进对白',()=>{
  const e=setup(),r=recall(e,'药篮绳修好了吗？');
  assert.equal(r.recalled.length,2);assert(r.recalled.every(t=>t.includes('药篮绳已经补好')));
  assert(!r.recalled.some(t=>t.includes('山寺旧约')));
  assert(focusTail(prompt(e,'药篮绳修好了吗？')).includes('药篮绳已经补好'));
});
test('明确转话题或拒绝旧事不召回，被拒绝的药篮话题仍留档',()=>{
  const e=setup();
  for(const line of ['别提药篮绳，抱抱我','不要再说药篮绳了。抱抱你','先不谈药篮绳，陪我坐一会']){
    assert.deepEqual(recall(e,line).recalled,[],line);
    assert(!focusTail(prompt(e,line)).includes('药篮绳已经补好'),line);
  }
  assert(recall(e,'药篮绳修好了吗').recalled.length>0);
});
test('我想和你说等通用表达不把无关药篮往事带回亲近或赏月话题',()=>{
  const e=setup();e.run(`wife.memory=['甲子年正月：药篮少了一根绳，我想明日再补。','甲子年二月：药篮绳已经补好，你说知道了。'];`);
  for(const line of ['我想抱抱你','你说今晚我们赏月好不好']){
    assert.deepEqual(recall(e,line).recalled,[],line);
    assert(!focusTail(prompt(e,line)).includes('药篮'),line);
  }
});
test('指定回忆桃花但无对应记录时不拿药篮旧事充数',()=>{
  const e=setup();
  assert.deepEqual(recall(e,'还记得我们初见时的桃花吗').recalled,[]);
  assert(!focusTail(prompt(e,'还记得我们初见时的桃花吗')).includes('药篮'));
});
test('特别想聊聊是肯定意图，不被别字误判为拒绝旧话题',()=>{
  const e=setup(),r=recall(e,'特别想聊聊药篮绳');
  assert(r.recalled.length>0);assert(r.recalled.every(t=>t.includes('药篮绳')));
});
test('NPC 先前不断复述也不成为新的召回查询，玩家回忆时仍查得到',()=>{
  const e=setup();e.run(`convo.msgs=Array.from({length:18},(_,i)=>({role:i%2?'npc':'me',text:i%2?'「药篮绳已经补好，你可别忘了。」':'陪我坐一会。'}));`);
  assert.deepEqual(recall(e,'抱抱你').recalled,[]);
  assert(!focusTail(prompt(e,'抱抱你')).includes('药篮绳'));
  assert(recall(e,'还记得山寺旧约吗').recalled.some(t=>t.includes('山寺旧约')));
});
test('无具体关键词的主动追忆仍可查旧事，空记忆正常返回空数组',()=>{
  const e=setup();assert(recall(e,'还记得以前的往事吗').recalled.length>0);
  assert.deepEqual(e.val(`npcMemoryContext({name:'无旧事'},'回忆往事')`),{background:[],recalled:[]});
});
test('记忆检索不改完整状态或随机序列，反复调用结果一致',()=>{
  const e=setup(),control=setup(),before=e.run('JSON.stringify(S)');
  const expected=recall(e,'药篮绳修好了吗');
  for(let i=0;i<4;i++){assert.deepEqual(recall(e,'药篮绳修好了吗'),expected);recall(e,'抱抱你');recall(e,'别提药篮绳，抱抱我');}
  assert.equal(e.run('JSON.stringify(S)'),before);assert.equal(e.run('Math.random()'),control.run('Math.random()'));
});
test('长短记忆和三种自由度均使用当前话题与个性，不因设置恢复复读',()=>{
  for(const long of [true,false])for(const freedom of ['free','mid','strict']){
    const e=setup();e.run(`S.memLong=${long};S.freedom='${freedom}';`);
    const p=prompt(e,'抱抱你');
    assert(p.includes(e.run('NPC_DIALOGUE_RULES')),freedom+'/'+long);
    assert(e.run('styleSystem()').includes(e.run('NPC_DIALOGUE_RULES')));
    assert(focusTail(p).includes('话少而有实意'));assert(!focusTail(p).includes('药篮绳'));
    assert(recall(e,'药篮绳修好了吗').recalled.some(t=>t.includes('已经补好')));
  }
});
test('同房提示优先当前相处，保留原人物声音、受孕结果与一天时长',()=>{
  const e=setup();
  const p=e.run(`turnPrompt('今夜与沈清同房，相伴一夜，次晨再续眼前生活',${JSON.stringify({...J,intimacy:'沈清',intimacyResult:{with:'沈清',conceived:false}})})`);
  assert(focusTail(p).includes('本回与沈清相伴'));assert(focusTail(p).includes('次晨也不自动重提旧差事'));
  assert(p.includes('话少而有实意'));assert(p.includes('全回只过一天'));assert(p.includes('本次未受孕'));
  assert(p.includes('没有变化就不重复播报'));assert(p.includes('已经发生的危险或改变引擎判定'));
});
test('各类提示投影后全档内容原样，序列化与恢复仍保留旧关系及秘密',()=>{
  const e=setup(),control=setup();
  // 原有头像/人物谱/连续性初始化先完成；再检查本次新增提示读取完全只读。
  for(const x of [e,control]){x.run(`stateBlocks('与沈清闲坐');`);prompt(x,'抱抱你');}
  const before=e.run('JSON.stringify(S)');
  e.run(`stateBlocks('与沈清闲坐');turnPrompt('与沈清闲坐',${JSON.stringify(J)});`);
  prompt(e,'药篮绳修好了吗');prompt(e,'别提药篮绳，抱抱我');
  assert.equal(e.run('JSON.stringify(S)'),before);assert.equal(e.run('Math.random()'),control.run('Math.random()'));
  e.run('S=JSON.parse(JSON.stringify(S));wife=findNpc("沈清");convo.npc=wife;');
  assert.equal(e.run('JSON.stringify(S)'),before);assert.equal(e.run('wife.secretKnown'),false);
  assert.equal(e.run(`relOf(S.player.name,wife.name).type`),'夫妻');
  assert.equal(e.run('wife.memory.length'),4);assert(recall(e,'药篮绳修好了吗').recalled.length>0);
});
test('亲近提示保留未公开秘密状态和旧关系，隐私协议仍在',()=>{
  const e=setup(),before=e.run('JSON.stringify([wife.secret,wife.secretKnown,S.rels])');
  const p=prompt(e,'抱抱你');assert(p.includes('主角不知道'));assert(p.includes('且被直接问及，绝不透露'));
  assert(e.run(`stateBlocks('与沈清闲坐')`).includes('secretKnown为false的秘密主角尚不知道'));
  assert.equal(e.run('JSON.stringify([wife.secret,wife.secretKnown,S.rels])'),before);
});
test('失败判定仍驳回成功回复，失败谈话不能因新个性提示获得钱款',()=>{
  const e=setup(),roll={type:'讨要',success:false,engine:true};
  assert(prompt(e,'借我五块灵石',roll).includes('照失败写'));
  assert.throws(()=>e.run(`validateConvo({reply:'「我答应了。」',attempt:{type:'讨要',success:true},effects:{}},wife,${JSON.stringify(roll)},{},{line:'借我五块灵石'})`),/成败与引擎矛盾/);
  e.run(`var cash=S.player.money;var rejected=validateConvo({reply:'「这回不能借给你。」',attempt:{type:'讨要',success:false},effects:{money:5},favor:0},wife,${JSON.stringify(roll)},{},{line:'借我五块灵石'});commitConvoOnce(S,wife.name,rejected,null,'借我五块灵石','npc-dialogue-failed');wife=findNpc('沈清');`);
  assert.equal(e.run('S.player.money'),e.run('cash'));
});
test('当前话题检索不绕过已结算保护，感谢不能再次领物且重试不重复领钱',()=>{
  const e=setup();prompt(e,'药篮绳修好了吗');
  assert.throws(()=>e.run(`validateConvo({reply:'「再给你五块灵石。」',effects:{money:5}},wife,null,{},{line:'多谢'})`),/确认旧事/);
  e.run(`var cash=S.player.money;var giftReply={reply:'「给你五块灵石。」',effects:{money:5},favor:0};commitConvoOnce(S,wife.name,giftReply,null,'借我五块灵石','npc-dialogue-money');wife=findNpc('沈清');convo.npc=wife;`);
  prompt(e,'抱抱你');e.run(`var again=commitConvoOnce(S,wife.name,giftReply,null,'借我五块灵石','npc-dialogue-money');`);
  assert.equal(e.run('S.player.money'),e.run('cash')+5);assert.equal(e.run('again.replayed'),true);
});
console.log(passed+' npc dialogue regressions passed');
