/* 電鍋拆解實驗室：主程式（ES Module） */
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EquirectangularReflectionMapping,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OrbitControls,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer
} from './vendor/three.min.js';

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const parts = [
  ['鍋蓋','罩住外鍋上方，讓蒸氣包圍內鍋。蒸煮或剛跳起時要留意熱蒸氣。'],
  ['內鍋','盛裝食材。煮白飯時，米和讓米吸收的水都加在內鍋。'],
  ['蒸盤','蒸包子等食物時可依說明書使用，架高食物並讓蒸氣通過孔洞。模型的拆解視圖同時展示配件，白飯模擬會收起蒸盤。'],
  ['外鍋','裝蒸炊用水。底部受熱後，水沸騰產生蒸氣。'],
  ['加熱器','安裝在鍋底附近。通電後將電能轉為熱，再由鍋底傳給外鍋水。'],
  ['溫控開關','外鍋水接近用盡時，鍋底溫度上升，機械溫控使煮飯開關跳起，切斷主加熱。'],
  ['外殼與底座','支撐鍋體，固定提把、煮飯開關和指示燈。煮飯與保溫燈顯示目前的運作狀態。']
];
const steps = [
  ['內鍋放米與水','將洗好的米放進內鍋，按機型刻度加水。','先加哪一處的水，米飯才能吸水？'],
  ['外鍋量水','用量杯把蒸炊用水倒入外鍋。','外鍋的水受熱後會變成蒸氣。'],
  ['放入內鍋並蓋上鍋蓋','內鍋放在外鍋中央，再蓋上外鍋蓋。','先放穩內鍋，蒸氣才能包圍它。'],
  ['插電並按下開關','確認鍋具放妥後插電，按下開關，觀察煮飯燈。','看正面的紅色煮飯燈。'],
  ['跳起後燜飯與取用','開關跳起後，依說明書稍等，再戴隔熱手套開蓋。','模型把燜飯時間壓縮了。實際使用請依說明書。']
];
const quiz = [
  ['內鍋加的水主要有什麼用途？',['讓米粒吸水煮熟','產生包圍內鍋的蒸氣','降低加熱器電阻'],0,'內鍋的水供米粒吸收。外鍋的水負責產生蒸氣。'],
  ['開關跳起前，外鍋底部通常發生什麼變化？',['水量變多，鍋底升溫','外鍋水快用完，鍋底溫度上升','內外鍋同時降到室溫'],1,'水接近用盡後，鍋底少了沸水帶走熱量，溫度開始上升，觸發溫控機構。'],
  ['開關剛跳起，下一步怎麼做較合適？',['立刻再按開關','立刻把臉靠近觀察','依說明書稍等，再戴隔熱手套開蓋'],2,'鍋蓋附近仍可能有熱蒸氣。依說明書燜飯後，再防燙開蓋。']
];
const hints = {parts:'試著先點內鍋，再開啟剖面。內鍋與外鍋各放什麼？',science:'先試 0.5 杯，再試 1.5 杯。蒸氣維持時間有什麼變化？',practice:'依正確順序操作。選錯時會出現提示，可以直接重試。',quiz:'想起外鍋的水去哪裡、鍋底何時升溫，再選答案。'};
const saveKey='cooker-lab-v1';
let record={seen:[], practice:false, best:null};
try {const saved=JSON.parse(localStorage.getItem(saveKey)); if(saved && Array.isArray(saved.seen)) record=saved;} catch {}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(record));}catch{}}
let mode='parts', selected=0, exploded=1, cut=false, zoomPart=false, startWater=1, runtime=0, running=false, stageIndex=0, stageStamp=0, pouring=0, filled=false, innerReady=false, cookFinished=false, assembled=false, open=false, selectedQuiz=[], playSound=false;
let scene,camera,renderer,controls,root,groups=[], skins=[], pins=[], steam=[], waterMesh, flow, lamp, amber, heater, lever, rice, cup, teacher, arm, innerWater;
const target = new Vector3(), overview = new Vector3(), cameraHome = new Vector3(), eyeShift = new Vector3();
let aim=false, webgl=false, pointer=null, clock=0, drawUntil=2;
const stageLabels=['升溫','沸騰蒸炊','鍋底升溫','開關跳起'];
const getRun=()=>9+startWater*14;
let audioCtx;
function beep(note=515){
  if(!playSound)return;
  try{
    audioCtx||=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume().catch(()=>{});
    const osc=audioCtx.createOscillator(), volume=audioCtx.createGain(), t=audioCtx.currentTime;
    osc.type='sine';osc.frequency.setValueAtTime(note,t);volume.gain.setValueAtTime(.09,t);
    volume.gain.exponentialRampToValueAtTime(.001,t+.15);osc.connect(volume).connect(audioCtx.destination);osc.start();osc.stop(t+.16);
  }catch{}
}
function showParts(){
  $('lesson').innerHTML='<h2>電鍋裡有什麼？</h2><p class="mini">點選模型或零件名稱，即可高亮並拉近觀察。</p><div class="parts">'+parts.map(([name],i)=>'<button class="part" data-part="'+i+'"><b>'+String(i+1).padStart(2,'0')+'</b>'+name+'</button>').join('')+'</div><div class="detail" id="detail" aria-live="polite"></div>';
  updatePart();
}
function updatePart(){
  const [name,desc]=parts[selected];
  $('detail').innerHTML='<h3>'+name+'</h3><p>'+desc+'</p>';
  document.querySelectorAll('[data-part]').forEach(el=>{const active=Number(el.dataset.part)===selected;el.classList.toggle('active',active);el.setAttribute('aria-pressed',active);});
}
function selectPart(i){
  if(mode!=='parts')return;
  selected=i;if(!record.seen.includes(i)){record.seen.push(i);save();}
  if(!exploded && i!==0 && i!==6){
    if(i===1||i===2||i===4||i===5) exploded=1;
    else cut=true;
  }
  updatePart();viewState();zoomPart=true;aim=true;beep(600+i*34);
}
function showScience(){
  $('lesson').innerHTML=`<h2>蒸氣怎麼煮熟米飯？</h2><p>加熱器先加熱外鍋水。蒸氣接觸較冷的內鍋外壁時凝結並放熱，熱再透過鍋壁傳入米和水。</p>
  <label for="waterAmount"><b>外鍋起始水量</b> <output id="waterValue">${startWater.toFixed(1)} 杯</output></label><input class="slider" type="range" id="waterAmount" min="0.5" max="1.5" step="0.5" value="${startWater}">
  <p class="mini" id="trialTime">本次模擬約 ${getRun()} 秒</p><div class="process" id="process">${stageLabels.map(x=>'<span>'+x+'</span>').join('')}</div><div class="row"><button class="button primary" id="play">開始蒸煮</button><button class="button" id="restart">重設模擬</button></div><div class="feedback" id="scienceText" aria-live="polite">設定外鍋水量，按下開始蒸煮。試著比較不同水量的蒸炊時間。</div>`;
  $('waterAmount').oninput=e=>{startWater=+e.target.value;$('waterValue').textContent=startWater.toFixed(1)+' 杯';filled=true;$('trialTime').textContent='本次模擬約 '+getRun()+' 秒';updateMeters();};
  $('play').onclick=()=>{if(cookFinished)resetRun();running=!running;filled=true;assembled=true;innerReady=true;beep();scienceUI();updateMeters();};
  $('restart').onclick=()=>{resetRun();filled=true;innerReady=true;assembled=true;scienceUI();};
  scienceUI();
}
function resetRun(){runtime=0;running=false;cookFinished=false;filled=false;innerReady=false;open=false;assembled=false;pouring=0;}
function scienceUI(){
  const pct=runtime/getRun();
  const idx=cookFinished?3:pct>=.87?2:pct>=.23?1:0;
  $('waterAmount').disabled=runtime>0 || running;
  $('play').textContent=running?'暫停':cookFinished?'重新蒸煮':runtime>0?'繼續蒸煮':'開始蒸煮';
  [...$('process').children].forEach((el,i)=>el.classList.toggle('active',i===idx));
  $('scienceText').textContent = runtime===0&&!running ? '設定外鍋水量，按下開始蒸煮。試著比較不同水量的蒸炊時間。' : [
    '加熱器將電能轉為熱，外鍋水還在升溫。','外鍋水沸騰，蒸氣沿內鍋外側上升，熱傳入食材。','外鍋水接近用盡，鍋底溫度開始高於沸點。','溫控開關跳起，主加熱停止。模型為有保溫功能的機型，橙色燈表示切換到保溫。'
  ][idx];
}
function showPractice(message=''){
  $('lesson').innerHTML=`<h2>模擬煮一鍋白飯</h2><p class="mini">依序點選操作。觀察量杯、鍋蓋、開關和指示燈。</p><ol class="steps">${steps.map(([name,desc],i)=>`<li><button class="button ${i===stageIndex?'active':i<stageIndex?'done':''}" data-step="${i}" ${i<stageIndex?'disabled':''}>${i+1}. ${name}</button></li>`).join('')}</ol><div class="feedback" id="practiceText" role="status">${message || (stageIndex<steps.length?steps[stageIndex][1]:'已完成白飯操作練習。')}</div><div class="row" style="margin-top:10px"><button class="button" id="redo">重新練習</button></div>`;
  $('redo').onclick=()=>{stageIndex=0;resetRun();showPractice();};
}
function practice(i){
  if(i!==stageIndex){$('practiceText').textContent='先完成第 '+(stageIndex+1)+' 步。'+(steps[stageIndex]?.[2]||'');return;}
  if(i===4 && (!cookFinished || clock-stageStamp < 2.2)){
    $('practiceText').textContent=cookFinished?'再稍等一下，讓模型示範燜飯。':'請等待開關跳起，再進行燜飯與取用。';return;
  }
  if(i===0)innerReady=true;
  if(i===1){filled=true;pouring=.001;}
  if(i===2){assembled=true;exploded=0;viewState();aim=true;}
  if(i===3){running=true;startWater=1;}
  if(i===4){open=true;record.practice=true;save();}
  beep(520+i*55);stageIndex++;
  showPractice(i===3?'煮飯燈亮起。觀察儀表和蒸氣，等開關跳起。':'');
}
function showQuiz(){
  const i=selectedQuiz.length,q=quiz[i];
  if(!q){
    const score=selectedQuiz.filter((a,j)=>a===quiz[j][2]).length;
    record.best=Math.max(record.best??0,score);save();
    $('lesson').innerHTML='<h2>作答結果</h2><p><strong>'+score+' / '+quiz.length+'</strong></p>'+quiz.map((v,j)=>'<div class="detail"><b>'+(selectedQuiz[j]===v[2]?'答對':'答錯')+' · '+v[0]+'</b><p>'+v[4]+'</p></div>').join('')+'<button class="button primary" id="retry" style="margin-top:10px">再挑戰一次</button>'+progressHTML();
    $('retry').onclick=()=>{selectedQuiz=[];showQuiz();};return;
  }
  $('lesson').innerHTML='<h2>自我檢測</h2><p class="mini">第 '+(i+1)+' 題，共 '+quiz.length+' 題</p><p><b>'+q[0]+'</b></p><div class="check">'+q[1].map((a,j)=>'<button class="choice" data-answer="'+j+'">'+a+'</button>').join('')+'</div><div class="feedback" id="answerFeedback" role="status"></div><button class="button primary" id="nextQuiz" hidden style="margin-top:10px">'+(i===2?'看結果':'下一題')+'</button>'+progressHTML();
}
function progressHTML(){return '<p class="mini" style="margin-top:14px">學習紀錄 · 零件 '+record.seen.length+'/7 · 操作 '+(record.practice?'完成':'待完成')+' · 測驗最佳 '+(record.best===null?'尚無紀錄':record.best+'/3')+'</p>';}
function answer(i){
  const q=quiz[selectedQuiz.length];selectedQuiz.push(i);
  document.querySelectorAll('[data-answer]').forEach(btn=>{const k=+btn.dataset.answer;btn.disabled=true;if(k===q[2])btn.dataset.mark='right';else if(k===i)btn.dataset.mark='wrong';});
  $('answerFeedback').textContent=(i===q[2]?'答對了。':'再想想。')+q[4];
  $('nextQuiz').hidden=false;$('nextQuiz').onclick=showQuiz;beep(i===q[2]?780:330);
}
function switchMode(next){
  if(mode===next)return;
  mode=next;resetRun();stageIndex=0;selectedQuiz=[];startWater=1;zoomPart=false;aim=true;
  exploded=next==='parts'?1:0;cut=next==='science';if(cut){filled=true;innerReady=true;assembled=true;}
  document.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.mode===mode));
  $('coachText').textContent='';$('coach').setAttribute('aria-expanded','false');
  ({parts:showParts,science:showScience,practice:showPractice,quiz:showQuiz})[mode]();
  viewState();
}
function coachHint(){
  drawUntil=clock+1.8;
  $('coachText').textContent=hints[mode];$('coach').setAttribute('aria-expanded','true');if(teacher)teacher.userData.wave=clock+1.7;
  beep(720);
}
function viewState(){
  $('explode').textContent=exploded?'組裝模型':'展開零件';
  $('explode').setAttribute('aria-pressed',Boolean(exploded));
  $('section').setAttribute('aria-pressed',cut);
  $('viewchip').textContent=exploded?'3D 拆解視圖':cut?'3D 剖面視圖':'3D 組裝視圖';
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  drawUntil=clock+1.1;
  if(b.dataset.mode)switchMode(b.dataset.mode);
  if(b.dataset.part!==undefined)selectPart(+b.dataset.part);
  if(b.dataset.step!==undefined)practice(+b.dataset.step);
  if(b.dataset.answer!==undefined)answer(+b.dataset.answer);
  if(b.dataset.camera&&webgl){
    aim=false;const distance=camera.position.clone().sub(controls.target);
    if(b.dataset.camera==='left')distance.applyAxisAngle(new Vector3(0,1,0),.32);
    else distance.setLength(MathUtils.clamp(distance.length()*(b.dataset.camera==='closer'?.83:1.2),controls.minDistance,controls.maxDistance));
    camera.position.copy(controls.target).add(distance);controls.update();
  }
});
$('sound').onclick=()=>{playSound=!playSound;$('sound').textContent=playSound?'音效開啟':'音效關閉';$('sound').setAttribute('aria-pressed',playSound);beep();};
$('explode').onclick=()=>{exploded=1-exploded;zoomPart=false;aim=true;viewState();beep();};
$('section').onclick=()=>{cut=!cut;viewState();};
$('resetView').onclick=()=>{zoomPart=false;resetCamera();};
$('coach').onclick=()=>{
  if($('coachText').textContent){$('coachText').textContent='';$('coach').setAttribute('aria-expanded','false');}
  else coachHint();
};
showParts();viewState();
const groupY=[2.94,1.54,.86,.66,.35,-.02,0];
const explodeY=[5.76,5.49,5.70,3.31,3.12,2.89,0];
const explodeX=[0,0,0,0,-.45,.60,0];
const explodeZ=[0,0,0,0,-.12,.64,0];
function material(color,metalness=0,roughness=.43){
  return new MeshStandardMaterial({color,metalness,roughness,side:DoubleSide});
}
function mesh(g,geometry,m,x=0,y=0,z=0){
  const v=new Mesh(geometry,m);v.position.set(x,y,z);g.add(v);return v;
}
function ring(g,r,t,m,x,y,z){
  const v=mesh(g,new TorusGeometry(r,t,12,72),m,x,y,z);v.rotation.x=Math.PI/2;return v;
}
function cylinder(g,top,bottom,h,m,x,y,z){
  return mesh(g,new CylinderGeometry(top,bottom,h,64),m,x,y,z);
}
function box(g,w,h,d,m,x,y,z){return mesh(g,new BoxGeometry(w,h,d),m,x,y,z);}
function sphere(g,r,m,x,y,z,sx=1,sy=1,sz=1){
  const v=mesh(g,new SphereGeometry(r,20,14),m,x,y,z);v.scale.set(sx,sy,sz);return v;
}
function pipe(g,coords,r,m){
  const c=new CatmullRomCurve3(coords.map(v=>new Vector3(...v)));
  return mesh(g,new TubeGeometry(c,40,r,10,false),m);
}
function surface(g,coords,m,canCut=false){
  const points=coords.map(v=>new Vector2(...v));
  const full=new LatheGeometry(points,84);
  const v=mesh(g,full,m);
  if(canCut){
    const sec=new LatheGeometry(points,56,1.04,Math.PI*2-2.08);
    const ends=new Shape(points);const shapeGeometry=new ShapeGeometry(ends);
    const a=mesh(g,shapeGeometry,m), b=mesh(g,shapeGeometry,m);
    a.rotation.y=Math.PI/2-1.04;b.rotation.y=Math.PI/2+1.04;
    a.visible=b.visible=false;
    skins.push({v,full,sec,a,b});
  }
  return v;
}
function caps(g, label, fg, bg, x,y,z,w,h){
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const cx=c.getContext('2d');cx.fillStyle=bg;cx.fillRect(0,0,512,128);
  cx.fillStyle=fg;cx.textAlign='center';cx.textBaseline='middle';cx.font='700 58px sans-serif';cx.fillText(label,256,64,480);
  const tx=new CanvasTexture(c);tx.colorSpace=SRGBColorSpace;tx.anisotropy=4;
  return mesh(g,new PlaneGeometry(w,h),new MeshBasicMaterial({map:tx}),x,y,z);
}
function envTexture(){
  const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');
  const grad=x.createLinearGradient(0,0,0,256);
  grad.addColorStop(0,'#f4f9fb');grad.addColorStop(.43,'#b4c9cb');grad.addColorStop(.66,'#677877');grad.addColorStop(1,'#374846');
  x.fillStyle=grad;x.fillRect(0,0,512,256);
  x.fillStyle='#eefbff';x.fillRect(24,28,80,150);x.fillRect(260,23,34,130);
  x.fillStyle='#fff1d6';x.fillRect(363,60,109,83);
  const t=new CanvasTexture(c);t.mapping=EquirectangularReflectionMapping;t.colorSpace=SRGBColorSpace;return t;
}
function buildScene(){
  renderer=new WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
  renderer.domElement.setAttribute('aria-label','可旋轉的電鍋 3D 模型');$('stage').prepend(renderer.domElement);
  scene=new Scene();scene.environment=envTexture();
  camera=new PerspectiveCamera(37,1,.07,145);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.dampingFactor=.08;controls.enablePan=false;controls.minDistance=3.0;controls.maxDistance=23;controls.maxPolarAngle=Math.PI*.51;controls.minPolarAngle=.38;
  controls.addEventListener('start',()=>{aim=false;drawUntil=clock+1;});
  controls.addEventListener('change',()=>{drawUntil=Math.max(drawUntil,clock+.32);});
  const light=new HemisphereLight(0xf2fff5,0x7c8d85,2.2);scene.add(light);
  const key=new DirectionalLight(0xffeed6,2.35);key.position.set(-5,9,7);scene.add(key);
  const rim=new DirectionalLight(0xc1e5fb,1.5);rim.position.set(4,6,-6);scene.add(rim);
  root=new Group();scene.add(root);
  groups=parts.map((p,i)=>{const g=new Group();g.userData.part=i;root.add(g);return g;});
  const [lid,inner,rack,outer,heating,thermo,shell]=groups;
  const silver=material(0xc1d3d6,.87,.29), steel=material(0x9daeb1,.8,.41), bright=material(0xe7eef0,.9,.22);
  const enamel=material(0xcd543a,.22,.32), trim=material(0x233532,.02,.47), dark=material(0x272d2a,.1,.52);
  const knob=material(0x203f37,.04,.38), cream=material(0xffe8bf,.06,.54), brass=material(0xb57c40,.72,.35);
  const cookWater=new MeshStandardMaterial({color:0x49aebc,metalness:.15,roughness:.22,transparent:true,opacity:.66,depthWrite:false});
  surface(lid,[[.02,.49],[.45,.47],[.94,.39],[1.38,.23],[1.67,.06],[1.72,-.02],[1.70,-.085],[1.62,-.093],[1.58,.02],[1.32,.16],[.8,.32],[.01,.39],[.02,.49]],bright,true);
  cylinder(lid,.30,.32,.08,trim,0,.52,0);
  cylinder(lid,.27,.19,.14,knob,0,.62,0);
  sphere(lid,.28,knob,0,.70,0,1,.26,1);
  cylinder(lid,.065,.065,.021,dark,.66,.42,.19);
  surface(inner,[[.01,-.07],[1.03,-.07],[1.16,.00],[1.21,.14],[1.35,1.19],[1.36,1.24],[1.40,1.25],[1.40,1.18],[1.31,1.16],[1.16,.14],[1.03,.02],[.01,.02],[.01,-.07]],silver,true);
  for(let i=0;i<5;i++){const n=box(inner,.14+(i%2)*.11,.025,.013,trim,-1.11,.38+i*.16,.22);n.rotation.y=-1.41;}
  rice=cylinder(inner,1.13,1.04,.12,cream,0,.15,0);
  innerWater=cylinder(inner,1.17,1.14,.035,cookWater,0,.23,0);
  const grainGeo=new CapsuleGeometry(.023,.095,3,5);
  const grains=new InstancedMesh(grainGeo,material(0xfff4d7),122);
  const grain=new Object3D();
  for(let i=0;i<grains.count;i++){
    const a=i*2.399963, r=Math.sqrt((i+.5)/grains.count)*1.08;
    grain.position.set(r*Math.cos(a),.222+(i%3)*.009,r*Math.sin(a));grain.rotation.set(1.58,a*.38,a);
    grain.updateMatrix();grains.setMatrixAt(i,grain.matrix);
  }
  inner.add(grains);rice.userData.grains=grains;
  ring(rack,1.33,.065,silver,0,0,0);
  for(let i=-7;i<=7;i++){
    const x=i*.175,l=2*Math.sqrt(1.32**2-x*x);
    const bar=cylinder(rack,.032,.032,l,silver,x,0,0);bar.rotation.x=Math.PI/2;
  }
  for(const a of [0,2.094,4.188]){
    const x=Math.sin(a)*.96,z=Math.cos(a)*.96;
    pipe(rack,[[x,.00,z],[x,-.11,z],[x*1.11,-.15,z*1.11]],.045,steel);
  }
  surface(outer,[[.01,-.035],[1.49,-.035],[1.56,.07],[1.62,.27],[1.67,1.97],[1.72,2.03],[1.73,2.13],[1.61,2.13],[1.60,1.97],[1.55,.27],[1.48,.13],[.01,.13],[.01,-.035]],steel,true);
  waterMesh=cylinder(root,1.49,1.48,.08,cookWater,0,.79,0);
  heater=cylinder(heating,1.47,1.42,.14,material(0x61584e,.61,.39),0,.015,0);
  const heatingMetal=material(0xb48967,.72,.32);
  [.48,.78,1.08,1.33].forEach(r=>ring(heating,r,.027,heatingMetal,0,.10,0));
  cylinder(thermo,.34,.38,.20,brass,0,.125,.36);
  cylinder(thermo,.21,.24,.15,bright,0,.28,.36);
  pipe(thermo,[[0,.08,.43],[.27,.14,.84],[.55,.20,1.64]],.07,steel);
  cylinder(shell,1.67,1.51,.25,trim,0,.12,0);
  surface(shell,[[1.55,.12],[1.69,.18],[1.80,.38],[1.83,.62],[1.83,2.53],[1.80,2.71],[1.73,2.78],[1.65,2.78],[1.64,2.68],[1.73,2.55],[1.74,.53],[1.68,.42],[1.60,.38],[1.55,.12]],enamel,true);
  for(const sign of [-1,1]){
    pipe(shell,[[sign*1.72,2.38,-.37],[sign*2.16,2.36,-.4],[sign*2.25,2.26,0],[sign*2.16,2.36,.4],[sign*1.72,2.38,.37]],.10,knob);
    for(const z of [-.87,.87])cylinder(shell,.22,.20,.20,dark,sign*1.00,.015,z);
  }
  const panelGroup=new Group();panelGroup.position.set(0,.91,1.79);shell.add(panelGroup);
  box(panelGroup,1.02,.60,.15,trim,0,0,0);
  box(panelGroup,.93,.51,.07,material(0xd9dacc,.25,.35),0,0,.10);
  caps(panelGroup,'煮 飯　保 溫','#2e3d33','#d9dacc',0,.145,.138,.76,.19);
  lamp=sphere(panelGroup,.063,material(0x8f3529),-.235,.035,.142,1,1,.36);
  amber=sphere(panelGroup,.063,material(0x8c591f),.233,.035,.142,1,1,.36);
  lever=new Group();lever.position.set(0,-.14,.153);panelGroup.add(lever);
  box(lever,.44,.115,.26,knob,0,0,.09);
  pipe(shell,[[1.44,.21,-.51],[1.95,.13,-1.2],[2.55,.05,-.99],[2.8,.055,-1.40]],.047,dark);
  box(shell,.26,.12,.12,dark,2.89,.06,-1.44);
  cup=new Group();scene.add(cup);const clear=material(0xa6d0c5,.02,.34);clear.transparent=true;clear.opacity=.73;
  surface(cup,[[.01,0],[.31,0],[.34,.03],[.39,.57],[.37,.57],[.31,.04],[.01,.025],[.01,0]],clear);
  ring(cup,.381,.02,bright,0,.56,0);
  for(let i=0;i<4;i++)box(cup,.082+i%2*.09,.015,.012,trim,.09,.11+i*.106,.33+i*.014);
  flow=new Group();scene.add(flow);
  for(let i=0;i<17;i++)sphere(flow,.037,material(0x41a9c3,.08,.22),0,0,0);
  const mistM=new MeshBasicMaterial({color:0xe6fbff,transparent:true,opacity:.24,depthWrite:false});
  for(let i=0;i<49;i++)steam.push(sphere(root,.09,mistM.clone(),0,0,0));
  buildKitchen(cream,knob);
  pins=parts.map(([name],i)=>{
    const b=document.createElement('button');b.className='pin';b.dataset.part=i;b.textContent=name;b.title='觀察'+name;$('pins').append(b);return b;
  });
  const cast=new Raycaster(),mouse=new Vector2();
  renderer.domElement.addEventListener('pointerdown',e=>{if(e.isPrimary)pointer=[e.clientX,e.clientY];else pointer=null;});
  renderer.domElement.addEventListener('pointercancel',()=>{pointer=null;});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!e.isPrimary||!pointer)return;
    const moved=Math.hypot(e.clientX-pointer[0],e.clientY-pointer[1]);pointer=null;
    if(moved>8)return;
    const b=renderer.domElement.getBoundingClientRect();
    mouse.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);cast.setFromCamera(mouse,camera);
    const candidates=mode==='parts'?groups:mode==='practice'? [groups[6]]:[];
    const result=cast.intersectObjects([...candidates,teacher],true).find(h=>h.object.visible);
    let found=result?.object;
    while(found && found.userData.part===undefined && found!==teacher && found!==panelGroup)found=found.parent;
    if(found===teacher)coachHint();
    if(mode==='practice'&&found===panelGroup&&stageIndex===3)practice(3);
    if(mode==='parts'&&found&&found!==teacher&&found!==panelGroup)selectPart(found.userData.part);
    if(mode==='parts'&&found===panelGroup)selectPart(6);
  });
  const resize=()=>{
    const {clientWidth:w,clientHeight:h}=$('stage');
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);drawUntil=clock+1;
  };
  new ResizeObserver(resize).observe($('stage'));resize();resetCamera();
}
function buildKitchen(cream,knob){
  const set=new Group();scene.add(set);
  const stone=material(0xaebcb0,.06,.82), wood=material(0x947052,.04,.66), tile=material(0xa6c0b5,.06,.62), grout=material(0x87a29b,.01,.88);
  box(set,24,.30,13,stone,0,-.31,0);
  box(set,24,1.45,.18,wood,0,-1.1,6.40);
  box(set,24,9,.20,grout,0,4.3,-5.3);
  for(let row=0;row<6;row++)for(let col=-6;col<=6;col++)
    box(set,1.52,1.26,.05,tile,col*1.56+(row%2?.78:0),.52+row*1.30,-5.17);
  box(set,8,.12,.78,wood,-4.8,4.05,-4.76);
  for(let i=0;i<4;i++) cylinder(set,.31,.28,.63+i%2*.32,i%2?cream:knob,-6.8+i*.87,4.46+i%2*.16,-4.65);
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=128;shadowCanvas.height=128;
  const sx=shadowCanvas.getContext('2d');const fade=sx.createRadialGradient(64,64,9,64,64,63);
  fade.addColorStop(0,'rgba(26,38,33,.58)');fade.addColorStop(.48,'rgba(26,38,33,.28)');fade.addColorStop(1,'rgba(26,38,33,0)');
  sx.fillStyle=fade;sx.fillRect(0,0,128,128);
  const shadowMaterial=new MeshBasicMaterial({map:new CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const baseShadow=mesh(set,new PlaneGeometry(7,5),shadowMaterial,0,-.151,.1);baseShadow.rotation.x=-Math.PI/2;
  const board=box(set,1.55,.09,1.19,wood,-3.05,-.094,.57);board.rotation.y=.29;
  const bowl=material(0xf2d5a9,.10,.4);
  surface(set,[[.02,.01],[.30,.01],[.43,.14],[.52,.31],[.49,.32],[.39,.14],[.28,.04],[.02,.04],[.02,.01]],bowl).position.set(-3.05,-.05,.58);
  teacher=new Group();teacher.position.set(3.05,-.14,-.73);teacher.rotation.y=-.25;teacher.userData.wave=0;scene.add(teacher);
  const skin=material(0xce9369,.02,.62), apron=material(0x286959,.05,.59), shirt=material(0xf5d0a2,.02,.64), hair=material(0x282f2b,.03,.77);
  function limb(host,x,y,z,length,r,m,angle){
    const v=mesh(host,new CapsuleGeometry(r,length,5,10),m,x,y,z);v.rotation.z=angle;return v;
  }
  for(const s of [-1,1]){
    limb(teacher,s*.14,.48,0,.68,.118,knob,s*.06);
    sphere(teacher,.139,hair,s*.145,.075,.08,1,.62,1.55);
    if(s===1)limb(teacher,.34,1.17,0,.52,.097,shirt,.24);
  }
  sphere(teacher,.38,shirt,0,1.18,0,.96,1.12,.64);
  sphere(teacher,.37,apron,0,1.08,.12,.90,1.08,.48);
  box(teacher,.32,.21,.035,material(0x458779),0,1.03,.304);
  sphere(teacher,.11,skin,0,1.56,0,1,1.2,1);
  sphere(teacher,.277,skin,0,1.79,0,.88,1.12,.91);
  sphere(teacher,.242,hair,0,1.914,-.052,1,1,.94);
  sphere(teacher,.14,hair,.16,1.98,-.13,1.1,1,1);
  for(const x of [-.075,.075])sphere(teacher,.02,hair,x,1.81,.222);
  pipe(teacher,[[-.047,1.735,.229],[0,1.715,.24],[.046,1.735,.229]],.008,hair);
  arm=new Group();teacher.add(arm);arm.position.set(-.31,1.40,0);
  limb(arm,-.04,-.23,0,.40,.095,shirt,-.16);sphere(arm,.099,skin,-.08,-.51,.024);
}
function resetCamera(){
  if(!webgl&&!controls)return;
  const aspect=camera.aspect;
  overview.set(.13,exploded?4.55:1.25,0);
  const dist=exploded?Math.max(15.5,10.1/aspect):Math.max(8.3,6.8/aspect);
  cameraHome.set(.35,.20,1).normalize().multiplyScalar(dist);
  camera.position.copy(overview).add(cameraHome);controls.target.copy(overview);controls.update();aim=false;
}
function updateMeters(){
  const t=Math.min(1,runtime/getRun());
  const temperature=t<.23?24+76*(t/.23):t<.87?100:t<1?100+8*((t-.87)/.13):Math.max(68,108-(clock-stageStamp)*4);
  const remaining=filled?(t<.23?1:t<.87?Math.max(.025,1-(t-.23)/.64):0):0;
  $('temp').textContent=Math.round(temperature)+' °C';$('water').textContent=Math.round(remaining*100)+'%';
  $('power').textContent=cookFinished?'已切斷':running?'加熱中':runtime?'暫停模擬':'待機';
  $('timing').textContent=Math.round(t*100)+'%';
  $('tempBar').style.width=temperature/1.14+'%';$('waterBar').style.width=remaining*100+'%';$('progressBar').style.width=t*100+'%';
  return {t,remaining};
}
let last=performance.now(), lastUI=-1, meter={t:0,remaining:0}, priorStage=-1;
function frame(ms){
  const dt=Math.min(.5,(ms-last)/1000);last=ms;clock+=dt;
  if(running){
    runtime+=dt*(mode==='practice'?2.1:1);
    if(runtime>=getRun()){
      runtime=getRun();running=false;cookFinished=true;stageStamp=clock;beep(850);
      if(mode==='practice')$('practiceText').textContent='開關已跳起，保溫燈亮。等候一下，再執行最後一步。';
      if(mode==='science')scienceUI();
    }
  }
  if(clock-lastUI>.075){meter=updateMeters();lastUI=clock;}
  const t=Math.min(runtime/getRun(),1);
  const stageNow=t>=1?3:t>=.87?2:t>=.23?1:0;
  if(stageNow!==priorStage){priorStage=stageNow;if(mode==='science')scienceUI();}
  const cameraMoved=webgl&&controls.update();
  if(webgl&&(cameraMoved||aim||running||pouring||clock<drawUntil||(cookFinished&&clock-stageStamp<6)))drawWorld(dt,t,meter.remaining);
  requestAnimationFrame(frame);
}
function drawWorld(dt,t,remaining){
  const blend=reduced?1:1-Math.exp(-dt*7);
  const isPractice=mode==='practice';
  const preAssembly=isPractice&&!assembled;
  groups.forEach((g,i)=>{
    let x=exploded*explodeX[i],y=groupY[i]+exploded*explodeY[i],z=exploded*explodeZ[i];
    if(i===0 && !exploded && (preAssembly||open)){x=-.5;y+=1.32;z=-.3;}
    if(i===1 && !exploded && preAssembly){x=-2.64;y=.01;z=.47;}
    g.position.lerp(target.set(x,y,z),blend);
    g.visible=i!==2||Boolean(exploded); 
    g.rotation.z=MathUtils.lerp(g.rotation.z,(i===0&&!exploded&&open)?-.30:0,blend);
  });
  const surfaceCut=cut && !exploded;
  const controlOn=t>0&&t<1;
  for(const {v,full,sec,a,b} of skins){
    v.geometry=surfaceCut?sec:full;
    a.visible=b.visible=surfaceCut;
  }
  for(let i=0;i<groups.length;i++){
    const chosen=mode==='parts'&&selected===i;
    for(const item of groups[i].children){
      if(!item.material?.emissive||item===heater||item===rice||item===innerWater||item===rice.userData.grains)continue;
      if(!item.userData.own){item.material=item.material.clone();item.userData.own=true;}
      item.material.emissive.setHex(chosen?0x91ab45:0);
      item.material.emissiveIntensity=chosen?.44:0;
    }
  }
  lever.rotation.x=MathUtils.lerp(lever.rotation.x,controlOn?.43:0,blend);
  lamp.material.emissive.setHex(controlOn?0xff2810:0);lamp.material.emissiveIntensity=controlOn?1.55:0;
  amber.material.emissive.setHex(cookFinished?0xff970d:0);amber.material.emissiveIntensity=cookFinished?1.28:0;
  heater.material.emissive.setHex(controlOn?0xdf400e:0);heater.material.emissiveIntensity=controlOn?.72:0;
  waterMesh.visible=remaining>0&&!exploded;waterMesh.scale.y=Math.max(.04,remaining*startWater);waterMesh.position.y=.80+.041*remaining*startWater;
  innerWater.visible=rice.visible=rice.userData.grains.visible=innerReady;
  innerWater.scale.y=Math.max(.08,1-t);
  if(pouring)pouring+=dt;
  const p=pouring?Math.min(1,pouring/1.7):0, pourBlend=Math.sin(Math.PI*p);
  cup.position.set(MathUtils.lerp(2.50,1.12,pourBlend),-.15+pourBlend*3.27,1.02-.95*pourBlend);
  cup.rotation.z=pourBlend*.96;flow.visible=p>.24&&p<.75;
  if(flow.visible)flow.children.forEach((drop,i)=>{
    const v=((clock*2+i/17)%1);drop.position.set(cup.position.x-.32-.34*v,cup.position.y+.18-2.63*v*v,cup.position.z+.07+.05*v);
  });
  if(p>=1)pouring=0;
  const evaporating=(t>.22&&t<.9)||cookFinished&&clock-stageStamp<2.6||open&&clock-stageStamp<5;
  const strength=t>.84?.35:1;
  steam.forEach((m,i)=>{
    const phase=((reduced?.55:runtime*.77)+i*.217)%1;
    const a=i*2.39996;const gapRadius=1.41+.11*Math.sin(i*1.44);
    const showingInside=surfaceCut||exploded||open;
    const radius=showingInside?gapRadius:1.43+.16*phase;
    m.visible=evaporating&&(!exploded||i<27)&&i<(showingInside?49:21);
    m.position.set(Math.sin(a)*radius+.24*phase*phase,(showingInside?.86:2.83)+phase*(showingInside?2.79:.87),Math.cos(a)*radius);
    m.material.opacity=Math.sin(phase*Math.PI)*strength*(showingInside?.43:.24);
    m.scale.setScalar(.62+phase*1.85);
  });
  arm.rotation.z=teacher.userData.wave>clock?(1.85+.41*Math.sin(clock*12)):-.12;
  if(aim){
    const aspect=camera.aspect;
    if(zoomPart){
      const g=groups[selected];overview.copy(g.position);
      overview.y+=selected===0?.34:selected===1?.53:selected===3?.78:selected===6?1.35:.13;
      const dist=(selected===6?7.0:6.2)*Math.max(1,.77/aspect);
      cameraHome.set(.36,.25,1).normalize().multiplyScalar(dist);
    }else{
      overview.set(.13,exploded?4.55:1.25,0);
      const dist=exploded?Math.max(15.5,10.1/aspect):Math.max(8.3,6.8/aspect);
      cameraHome.set(.35,.20,1).normalize().multiplyScalar(dist);
    }
    eyeShift.copy(cameraHome).add(overview);
    camera.position.lerp(eyeShift,blend);controls.target.lerp(overview,blend);
    if(camera.position.distanceTo(eyeShift)<.006)aim=false;
  }
  controls.update();
  renderer.render(scene,camera);
  const width=$('stage').clientWidth,height=$('stage').clientHeight;
  const labelOffsets=[.23,.65,.04,.93,.04,.12,1.18];
  const labelSides=[-1,1,-1,1,-1,1,-1];
  pins.forEach((b,i)=>{
    const side=labelSides[i];
    target.copy(groups[i].position).add(new Vector3(side*(i===5?1.06:1.65),labelOffsets[i],.28)).project(camera);
    const x=(.5+target.x*.5)*width,y=(.5-target.y*.5)*height;
    b.hidden=mode!=='parts'||!exploded||target.z>1||x<20||x>width-20||y<26||y>height-26;
    b.style.left=MathUtils.clamp(x,44,width-44)+'px';b.style.top=y+'px';
    b.classList.toggle('active',i===selected);
  });
}
try {buildScene();webgl=true;} catch(err){console.error(err);$('sceneError').hidden=false;document.querySelector('#stage canvas')?.remove();}
requestAnimationFrame(frame);
