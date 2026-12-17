
/* global THREE, p5, HospitalScene */

const SERVER_URL = 'https://cfchen58.synology.me:3443';
new p5(p => {

  let world, camera, renderer, canvas;
  let player, flashlight, dangerLight;
  let arrow, marker, exitPortal;

  let azimuth = Math.PI / 4;
  let pitch = 45;
  let viewSize = 20;

  let dragging = false;
  let mouseX = 0;
  let follow = true;

  let time = 0;
  let last = 0;

  let level = 0;
  let power = 60;
  let collected = 0;

  let quizOpen = false;
  let finished = false;
  let flashlightOn = true;
  let effect = null;
  let cinema, started=false, online=false, campaign='puzzle', cinematic=false;
  let firstCorrect=0, attempts=0, answering=false, endingAt=null, movingNow=false, escapeStart=null;
  let nickname='', character=0, selfId=null, handlersBound=false, lastMove=-10, latestPlayers=null, finalRank='';
  let lastPath=-10, routePoint=null;
  const remote=new Map();
  const $=id=>document.getElementById(id);
  const total=()=>questions.length;
  const puzzle=()=>campaign==='puzzle';
  const network={connect:(name,role)=>MP.connect(SERVER_URL,name,role),move:(x,z,facing)=>MP.move(x,z,facing),chat:message=>MP.chat(message),progress:(correct,first)=>MP.progress(correct,first),send:(type,data)=>MP.send(type,data)};
  const clues=['病歷顯示：午夜後，所有時鐘都停在同一刻。','三間病房的紀錄被人刻意抹去。','小布留下了唯一能打開出口的紙條。','古井的封印消失，病棟開始恢復電力。','醫療紀錄揭開最後的秘密。','黎明將至，出口已經開啟。'];

  let retryUntil = 0;
  let noticeUntil = 0;

  let hud, quiz, prompt, notice, overlay;
  let questions = [];
  let lights = [];
  let barriers = [];
  let particles = [];
  let toys = [];
  let memoryTiles = [];

  const keys = {};
  const inventory = [];

  const target = new THREE.Vector3(-10, 1, 2);

  const fixedPositions = [
    [0, 0.05, 2.5],
    [-10, 0.05, 3.4],
    [11.4, 0.05, 3.4]
  ];

  function addChat(name,message){const row=document.createElement('div');row.textContent=String(name)+'：'+String(message);$('chatLog').append(row);while($('chatLog').children.length>100)$('chatLog').firstElementChild.remove();$('chatLog').scrollTop=$('chatLog').scrollHeight;}
  function updateRank(payload){const list=payload?.rank??payload;if(!Array.isArray(list))return;$('rank').replaceChildren();for(const d of list){if(!d)continue;const name=d.nickname??d.name??'玩家',order=d.order??d.rank,correct=d.correct??0,first=d.first??0;const row=document.createElement('li');row.textContent=(order?'第'+order+'名 ':'')+name+'｜答對 '+correct+'｜首次 '+first+(Number.isFinite(d.elapsedMs)?'｜'+(d.elapsedMs/1000).toFixed(1)+'秒':'');$('rank').append(row);if((selfId!=null?String(d.id)===String(selfId):name===nickname)&&order&&correct===total()){finalRank='完成名次：第'+order+'名';if($('finalRank'))$('finalRank').textContent=finalRank;}}}
  function syncPlayers(payload){
    const raw=payload?.players??payload;if(!raw||typeof raw!=='object')return;latestPlayers=payload;
    const list=Array.isArray(raw)?raw:Object.entries(raw).map(([id,d])=>({id,...d}));$('connection').textContent='● 已收到多人資料';$('players').replaceChildren();
    selfId=selfId??(typeof MP!=='undefined'?MP.id:null)??null;const ids=new Set();
    for(const d of list){if(!d||typeof d!=='object')continue;const id=d.id??d.socketId,name=String(d.nickname??d.name??'玩家');const row=document.createElement('div');row.textContent=name;$('players').append(row);if(!started||!online||id==null||(selfId!=null?String(id)===String(selfId):name===nickname)||!Number.isFinite(d.x)||!Number.isFinite(d.z))continue;
      const key=String(id);ids.add(key);if(!remote.has(key)){const actor=world.createCharacter('player',name,d.x,d.z,.85,Number(d.character??d.role??0));remote.set(key,{actor,x:d.x,z:d.z,facing:0});}
      Object.assign(remote.get(key),{x:d.x,z:d.z,facing:Number.isFinite(d.facing)?d.facing:0});}
    for(const [id,o] of remote)if(!ids.has(id)){world.scene.remove(o.actor.root);o.actor.root.traverse(m=>{m.geometry?.dispose();if(m.isSprite){m.material.map?.dispose();m.material.dispose();}});o.actor.uniform.dispose();remote.delete(id);}
  }
  function receiveMessage(type,payload){const msg=payload===undefined?type:payload,kind=payload!==undefined&&typeof type==='string'?type:msg?.type??msg?.event,d=msg?.data??msg;if(kind==='players')syncPlayers(d);else if(kind==='rank')updateRank(d);else if(kind==='reset'){alert('老師已開啟新一局');location.reload();}else if(kind==='chat'||typeof d?.message==='string'||typeof d?.text==='string')addChat(d?.nickname??d?.name??d?.from??'系統',d?.message??d?.text??d);}
  function updateNetwork(dt){if(!started||!online)return;if(time-lastMove>=.1){lastMove=time;const r=player.root;try{Promise.resolve(network.move(r.position.x,r.position.z,Math.atan2(Math.sin(r.rotation.y),Math.cos(r.rotation.y)))).then(v=>{if(v===false||v?.ok===false)$('connection').textContent='位置同步未被接受';}).catch(()=>{$('connection').textContent='位置同步失敗';});}catch(e){$('connection').textContent='位置同步失敗';}}
    for(const o of remote.values()){const r=o.actor.root,dist=Math.hypot(o.x-r.position.x,o.z-r.position.z),k=Math.min(1,dt*9);r.position.x+=(o.x-r.position.x)*k;r.position.z+=(o.z-r.position.z)*k;const diff=Math.atan2(Math.sin(o.facing-r.rotation.y),Math.cos(o.facing-r.rotation.y));r.rotation.y+=diff*k;world.walk(o.actor,dist>.04,dt);}}
  async function startGame(wantsOnline){if(started||answering)return;nickname=$('nickname').value.trim();character=Number($('character').value);if(!nickname||Array.from(nickname).length>12){$('status').textContent='請輸入 1–12 字暱稱';return;}
    cinema.settings.motion=Number($('startMotion').value);cinema.settings.scare=$('startScare').checked;cinema.setSound($('startSound').checked);cinema.initAudio();
    if(wantsOnline){const required=['connect','on','move','chat','progress','send','onMessage'];if(typeof MP==='undefined'||required.some(k=>typeof MP[k]!=='function')){$('status').textContent='老師的 mp.js 尚未載入或介面不符；可稍後重試或單人試玩。';return;}
      answering=true;$('startButton').disabled=$('soloButton').disabled=true;$('status').textContent='正在加入老師的伺服器……';try{if(!handlersBound){MP.on('players',syncPlayers);MP.onMessage(receiveMessage);try{MP.on('rank',updateRank);}catch(e){console.warn(e);}handlersBound=true;}const result=await network.connect(nickname,character);if(result===false||result?.ok===false)throw Error('伺服器拒絕加入');selfId=result?.id??MP.id??null;online=true;}catch(e){$('status').textContent='加入失敗：'+e.message;$('startButton').disabled=$('soloButton').disabled=false;answering=false;return;}answering=false;}
    campaign=$('campaign').value;createQuestions();world.setIdentity(player,nickname,character);started=true;retryUntil=time+2.5;setCameraMode(true);hud.hidden=false;$('cover').hidden=true;$('controlsHelp').hidden=false;$('cinemaSettings').hidden=false;$('online').hidden=!online;$('touchControls').hidden=!matchMedia('(pointer:coarse)').matches;
    if(online){if(latestPlayers)syncPlayers(latestPlayers);addChat('系統','已送出加入要求；等待多人資料。');}updateHUD();refreshSettings();cinema.sound('start');message('凌晨三點。沿發光箭頭尋找午夜護士。',5);
  }
  function refreshSettings(){$('motionToggle').textContent='震動：'+['關閉','電影','強烈'][cinema.settings.motion];$('scareToggle').textContent='突襲：'+(cinema.settings.scare?'開':'關');$('mute').textContent='音效：'+(cinema.settings.sound?'開':'關');$('postToggle').textContent='後製：'+(cinema.settings.post?'開':'關');}
  function bindCinemaUI(){
    $('startMotion').value=String(cinema.settings.motion);$('startButton').disabled=$('soloButton').disabled=false;$('status').textContent='3D 場景已就緒；多人模式需要老師伺服器。';
    $('startForm').onsubmit=e=>{e.preventDefault();startGame(true);};$('soloButton').onclick=()=>startGame(false);
    $('cameraMode').onclick=()=>{if(endingAt===null&&!finished)setCameraMode(!cinematic);};$('motionToggle').onclick=()=>{cinema.settings.motion=(cinema.settings.motion+1)%3;refreshSettings();};$('scareToggle').onclick=()=>{cinema.settings.scare=!cinema.settings.scare;refreshSettings();};$('mute').onclick=()=>{cinema.setSound(!cinema.settings.sound);refreshSettings();};$('postToggle').onclick=()=>{cinema.settings.post=!cinema.settings.post;refreshSettings();};
    $('chatForm').onsubmit=async e=>{e.preventDefault();if(!online)return;const msg=$('chatInput').value.trim();if(!msg||Array.from(msg).length>200)return;try{const r=await network.chat(msg);if(r===false||r?.ok===false)throw Error('伺服器拒絕訊息');$('chatInput').value='';}catch(e){addChat('系統','傳送失敗：'+e.message);}};
    $('touchE').onclick=()=>openQuiz();$('touchF').onclick=()=>{flashlightOn=!flashlightOn;};document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[k]=true;};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{keys[k]=false;};});document.addEventListener('focusin',()=>Object.keys(keys).forEach(k=>keys[k]=false));
  }

  // ===================================
  // 01. 五個關卡資料
  // ===================================

  function createQuestions() {

    questions = [

      {
        name: "午夜護士",
        title: "第一關｜消失的時間",
        question:
          "午夜十二點距離凌晨三點還有多少分鐘？",
        options: [
          "120 分鐘",
          "180 分鐘",
          "240 分鐘",
          "360 分鐘"
        ],
        answer: 1,
        reward: "醫院通行證",
        target: world.actors[1].root,
        color: 0xffd27a,
        position: [-10, 3, 0]
      },

      {
        name: "狗屁",
        title: "第二關｜被遺忘的病房",
        question:
          "仔細觀察走廊，這裡一共有幾扇病房門？",
        options: [
          "兩扇",
          "四扇",
          "三扇",
          "五扇"
        ],
        answer: 2,
        reward: "病房鑰匙",
        target: world.actors[0].root,
        color: 0x91ffb3,
        position: [0, 3, 0]
      },

      {
        name: "小布",
        title: "第三關｜消失的玩偶",
        question:
          "幫小布找回三隻失蹤的玩偶。",
        reward: "密碼紙條：3 → 6 → 9",
        target: world.actors[2].root,
        color: 0x79c8ff,
        position: [10, 3, 0]
      },

      {
        name: "古井",
        title: "第四關｜古井封印",
        question:
          "記住四個符號的順序，解除古井的詛咒。",
        reward: "逃生鑰匙",
        target: world.well,
        color: 0x5dffb1,
        position: [7.2, 2, 2.7]
      },

      {
        name: "逃生出口",
        title: "第五關｜黎明前的逃亡",
        question:
          "使用小布給你的密碼紙條，輸入三位數密碼。",
        reward: "自由",
        target: world.exit,
        color: 0xffe4a0,
        position: [11.3, 3, -3.3]
      }
    ];

    if(!puzzle()){
      const medical=[
        ['午夜護士','簡單','突發嚴重胸痛及呼吸困難，應優先由哪個單位評估？',['皮膚科','急診部','復健科','掛號櫃檯'],1,'嚴重胸痛及呼吸困難可能是急症，應立即尋求緊急醫療協助。'],
        ['狗屁','簡單','探視病人前後，如何降低病菌傳播？',['戴帽子','喝水','正確清潔雙手','關閉病房門'],2,'正確清潔雙手可以降低病菌傳播風險。'],
        ['小布','中等','血氧機主要用來估測什麼？',['血糖','血氧飽和度','體溫','血型'],1,'血氧機可以非侵入式估測血氧飽和度。'],
        ['古井','中等','使用過的針頭應放入哪種容器？',['一般垃圾桶','紙類回收桶','普通塑膠袋','防穿刺的尖銳物專用容器'],3,'尖銳物專用容器可以降低針扎及感染風險。'],
        ['醫療紀錄站','困難','醫護人員給藥前，應如何確認病人身分？',['核對姓名及出生日期等兩項辨識資料','只確認床號','只確認病房號','只看病人外貌'],0,'至少使用兩項病人身分辨識資料，可以降低給藥錯誤。'],
        ['逃生出口','困難','病人有已知藥物過敏史，給藥前應如何處理？',['忽略過敏紀錄','先給藥再確認','核對過敏資訊並由醫療專業人員評估','詢問隔壁床病人'],2,'核對過敏資訊可以降低用藥安全風險。']
      ];
      const targets=[world.actors[1].root,world.actors[0].root,world.actors[2].root,world.well,world.record,world.exit];
      questions=medical.map(([name,difficulty,question,options,answer,explanation],i)=>({name,title:`第${i+1}關｜${difficulty}｜${name}`,question,options,answer,explanation,reward:'病歷碎片 '+(i+1),target:targets[i],color:0xffd48a,position:targets[i].getWorldPosition(new THREE.Vector3()).toArray().map((v,k)=>k===1?2.5:v)}));
    }
    lights.forEach(l=>world.scene.remove(l));
    lights = questions.map(q => {

      const light = new THREE.PointLight(
        q.color, 0, 13, 1.5
      );

      light.position.set(...q.position);

      world.scene.add(light);

      return light;
    });
  }

  // ===================================
  // 02. 玩家手電筒
  // ===================================

  function createFlashlight() {

    const arm = player.arms[1];

    const torch = world.cyl(
      arm, 0, -0.51, 0.12,
      0.09, 0.07, 0.3,
      world.mat(0x11151a)
    );

    torch.rotation.x = Math.PI / 2;

    flashlight = new THREE.SpotLight(
      0xffefbf,
      32,
      16,
      Math.PI / 6,
      0.65,
      1.4
    );

    flashlight.position.set(
      0.32, 1.1, 0.55
    );

    flashlight.castShadow=true;
    flashlight.shadow.mapSize.set(512,512);
    flashlight.shadow.bias=-.0005;
    flashlight.shadow.normalBias=.025;
    player.root.add(flashlight);

    flashlight.target = world.group(
      player.root, 0, 0.2, 8
    );

    dangerLight = new THREE.PointLight(
      0xff2028, 0, 12, 1.5
    );

    dangerLight.position.set(0, 2.5, 0);

    player.root.add(dangerLight);
  }

  // ===================================
  // 03. 橋梁封印
  // ===================================

  function createBarriers() {

    for (const x of [-5, 5]) {

      const g = world.group(
        world.scene, x, 0, 0
      );

      world.box(
        g, 0, 1.25, 0,
        0.08, 2.5, 2,

        new THREE.MeshBasicMaterial({
          color: 0xff303b,
          transparent: true,
          opacity: 0.28,
          depthWrite: false
        })
      );

      for (let i = 0; i < 8; i++) {

        world.box(
          g, 0,
          0.25 + i * 0.29,
          0,
          0.1, 0.025, 2,

          new THREE.MeshBasicMaterial({
            color: 0xff4550
          })
        );
      }

      barriers.push(g);
    }
  }

  // ===================================
  // 04. 發光任務箭頭
  // ===================================

  function createNavigation() {

    arrow = new THREE.Group();

    const material =
      new THREE.MeshBasicMaterial({
        color: 0xe8ff96,
        transparent: true,
        opacity: 0.85
      });

    // 箭頭尾部

    world.box(
      arrow, 0, 0, -0.25,
      0.18, 0.045, 0.7,
      material
    );

    // 箭頭前端

    const shape = new THREE.Shape();

    shape.moveTo(-0.4, 0);
    shape.lineTo(0.4, 0);
    shape.lineTo(0, 0.7);
    shape.closePath();

    const tip = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshBasicMaterial({
        color: 0xe8ff96,
        side: THREE.DoubleSide
      })
    );

    tip.rotation.x = Math.PI / 2;

    // 將箭頭指向正 Z 軸
    tip.scale.y = -1;

    tip.position.y = 0.03;

    arrow.add(tip);

    world.scene.add(arrow);

    // 任務目標光圈

    marker = new THREE.Mesh(
      new THREE.RingGeometry(
        0.85, 1.0, 40
      ),

      new THREE.MeshBasicMaterial({
        color: 0xf7de80,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );

    marker.rotation.x = -Math.PI / 2;

    world.scene.add(marker);
  }

  // ===================================
  // 05. 第三關：三隻隱藏玩偶
  // ===================================

  function createToys() {

    const positions = [
      [6.2, 0, 1.4],
      [9.5, 0, 3.7],
      [12.0, 0, -0.5]
    ];

    positions.forEach((pos, i) => {

      const g = world.group(
        world.scene, ...pos
      );

      const brown = world.mat(
        0xa77945
      );

      const black = world.mat(
        0x15191c
      );

      // 玩偶身體

      world.ball(
        g, 0, 0.25, 0,
        0.19, brown
      );

      // 玩偶頭部

      world.ball(
        g, 0, 0.55, 0,
        0.17, brown
      );

      // 耳朵及手腳

      for (const s of [-1, 1]) {

        world.ball(
          g, s * 0.13, 0.68, 0,
          0.075, brown
        );

        world.ball(
          g, s * 0.2, 0.29, 0,
          0.08, brown
        );

        world.ball(
          g, s * 0.1, 0.09, 0,
          0.08, brown
        );

        world.ball(
          g, s * 0.06, 0.57, 0.15,
          0.025, black
        );
      }

      const ring = new THREE.Mesh(

        new THREE.RingGeometry(
          0.36, 0.46, 24
        ),

        new THREE.MeshBasicMaterial({
          color: 0xffd46b,
          side: THREE.DoubleSide
        })
      );

      ring.rotation.x = -Math.PI / 2;

      ring.position.y = 0.08;

      g.add(ring);

      const glow = new THREE.PointLight(
        0xffc65d, 5, 3, 2
      );

      glow.position.set(0, 0.6, 0);

      g.add(glow);

      g.visible = false;

      toys.push({
        root: g,
        found: false,
        id: i
      });
    });
  }

  // ===================================
  // 06. 第四關：古井封印符號
  // ===================================

  function createMemoryTiles() {

    const colors = [
      0xe77878,
      0x80bbff,
      0x90ed9c,
      0xf5ce75
    ];

    const positions = [
      [6.0, 0.12, 2.0],
      [8.4, 0.12, 2.0],
      [6.0, 0.12, 3.7],
      [8.4, 0.12, 3.7]
    ];

    positions.forEach((pos, i) => {

      const tile = world.box(

        world.scene,

        ...pos,

        0.65, 0.08, 0.65,

        new THREE.MeshBasicMaterial({
          color: colors[i],
          transparent: true,
          opacity: 0.7
        })
      );

      tile.visible = false;

      memoryTiles.push(tile);
    });
  }

  // ===================================
  // 07. 最後的逃生光門
  // ===================================

  function createExitPortal() {

    exitPortal = world.group(
      world.scene, 11.3, 0, -3.45
    );

    const gold = new THREE.MeshBasicMaterial({
      color: 0xffe8ac,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide
    });

    world.box(
      exitPortal, 0, 1.25, 0,
      1.25, 2.5, 0.08, gold
    );

    const light = new THREE.PointLight(
      0xffddb0, 45, 10, 1.5
    );

    light.position.set(0, 1.5, 0.5);

    exitPortal.add(light);

    exitPortal.visible = false;
  }

  // ===================================
  // 08. 遊戲介面
  // ===================================

  function element(id) {

    const div =
      document.createElement("div");

    div.id = id;

    document.body.appendChild(div);

    return div;
  }

  function createUI() {

    hud = element("gameHUD");
    quiz = element("quizPanel");
    prompt = element("interactionPrompt");
    notice = element("gameNotice");
    overlay = element("horrorOverlay");

    const style =
      document.createElement("style");

    style.textContent = `

      #gameHUD {
        position: fixed;
        right: 16px;
        top: 16px;
        width: min(260px, 38vw);
        z-index: 5;
        padding: 18px;
        background: rgba(9,16,20,.88);
        color: #e0e9df;
        border-top: 2px solid #95b69c;
        pointer-events: none;
      }

      .stage-list {
        display: grid;
        gap: 5px;
        margin: 12px 0;
        font-size: 12px;
      }

      .stage-row {
        padding: 7px 8px;
        background: #263237;
        border-left: 3px solid #52615b;
      }

      .stage-row.done {
        color: #a8deb1;
        border-color: #8ddba2;
      }

      .stage-row.active {
        color: #ffe5a3;
        border-color: #e1c06d;
      }

      #quizPanel,
      #endingPanel {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 30;
        align-items: center;
        justify-content: center;
        background: rgba(0,0,0,.55);
      }

      .quiz-card,
      .ending-card {
        width: min(540px, 90vw);
        max-height: 85vh;
        overflow-y: auto;
        padding: 25px;
        background: #172326;
        border-top: 3px solid #a6bd91;
        color: #edf0e9;
      }

      .quiz-option {
        display: block;
        width: 100%;
        padding: 13px;
        margin: 8px 0;
        background: #293b3e;
        color: white;
        border: 1px solid #637d73;
        cursor: pointer;
        font-size: 16px;
      }

      .quiz-option:hover {
        background: #476255;
      }

      .memory-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin: 20px 0;
      }

      .memory-button {
        height: 85px;
        font-size: 38px;
        background: #283638;
        border: 1px solid #657973;
        border-radius: 8px;
        cursor: pointer;
      }

      .memory-sequence {
        font-size: 36px;
        letter-spacing: 10px;
        text-align: center;
        margin: 18px 0;
      }

      .code-input {
        display: block;
        width: 100%;
        padding: 15px;
        margin: 18px 0;
        font-size: 32px;
        letter-spacing: 15px;
        text-align: center;
        color: #e1edb0;
        background: #10191b;
        border: 1px solid #839b85;
      }

      #interactionPrompt {
        display: none;
        position: fixed;
        bottom: 8%;
        left: 50%;
        transform: translateX(-50%);
        padding: 12px 22px;
        background: #0e191de8;
        color: #fff;
        border: 1px solid #a9be8d;
        z-index: 8;
        pointer-events: none;
      }

      #gameNotice {
        display: none;
        position: fixed;
        top: 8%;
        left: 50%;
        transform: translateX(-50%);
        max-width: 65vw;
        padding: 15px 22px;
        background: #152422ee;
        color: #e1eecb;
        z-index: 15;
        text-align: center;
        pointer-events: none;
      }

      #horrorOverlay {
        position: fixed;
        inset: 0;
        z-index: 10;
        opacity: 0;
        pointer-events: none;
      }

      .power-track {
        height: 9px;
        background: #344044;
      }

      #powerBar {
        height: 100%;
      }

      .mission {
        font-size: 13px;
        color: #ffe1a0;
        line-height: 1.7;
      }
    `;

    document.head.appendChild(style);

    updateHUD();
  }

  function updateHUD() {

    const names = !puzzle()?questions.map(q=>q.name):[
      "午夜護士",
      "狗屁",
      "尋找小布的玩偶",
      "古井封印",
      "逃生出口"
    ];

    const mission = !puzzle()?questions.map(q=>"尋找："+q.name+"，按 E 回答醫院知識題。"):[

      "前往接待大廳，尋找午夜護士。",

      "第一座橋已開啟！沿箭頭前往狗屁所在的走廊。",

      collected < 3
        ? "尋找發光玩偶：" + collected + " / 3"
        : "已找到所有玩偶，現在去找小布。",

      "靠近古井，完成符號記憶挑戰。",

      "前往逃生出口，輸入密碼。"
    ];

    hud.innerHTML = `

      <div style="
        font-size:11px;
        letter-spacing:3px;
        color:#a5b8af;
      ">
        MIDNIGHT WARD / CINEMA
      </div>

      <h3>關卡進度 ${level} / ${total()}</h3>

      <div class="stage-list">

        ${names.map((name, i) => `

          <div class="stage-row
            ${
              i < level ? "done" :
              i === level ? "active" : ""
            }">

            ${
              i < level ? "✓" :
              i === level ? "▶" : "🔒"
            }

            ${i + 1}．${name}

          </div>

        `).join("")}

      </div>

      <div>
        剩餘電力：${power}% · 首次答對：${firstCorrect}/${total()}
      </div>

      <div class="power-track">

        <div id="powerBar"
          style="
            width:${power}%;
            background:${
              power <= 20
                ? "#c44747"
                : "#9acbab"
            };
          ">
        </div>

      </div>

      <p class="mission">

        ${
          level < total()
            ? mission[level]
            : "所有封印全部解除！"
        }

      </p>

      <small>
        道具：${
          inventory.length
            ? inventory.join("、")
            : "尚未取得"
        }
      </small>
    `;
  }

  function message(text, duration = 4) {

    notice.textContent = text;

    notice.style.display = "block";

    noticeUntil = time + duration;
  }

  // ===================================
  // 09. 防止角色掉進水中
  // ===================================

  const obstacles = [

    // 第一平台

    [-10.6, -2.6, 1.65, 0.51],
    [-12.3, 2.3, 1.05, 0.35],
    [-8.2, 1.7, 0.65, 0.65],
    [-13.45, -1.3, 0.25, 0.25],
    [-6.55, 2.9, 0.2, 0.2],

    // 第二平台

    [-3.9, -2.7, 0.11, 1.1],

    // 第三平台

    [7.6, -1.3, 0.56, 1.05],
    [10.1, -1.3, 0.56, 1.05],
    [9.1, 0.15, 0.35, 0.35],
    [13.2, -2.8, 0.55, 0.3],
    [12.7, 1.65, 0.7, 0.38],
    [7.2, 2.7, 0.9, 0.9]
  ];

  function canWalk(x, z) {

    const onPlatform =
      [-10, 0, 10].some(cx =>

        Math.abs(x - cx) <= 4.38 &&
        z >= -3.5 &&
        z <= 4.38
      );

    // 放寬兩座橋梁的可移動範圍

    const onBridge = (

      (
        x >= -5.7 &&
        x <= -4.3
      ) ||

      (
        x >= 4.3 &&
        x <= 5.7
      )

    ) && Math.abs(z) <= 0.94;

    if (!onPlatform && !onBridge) {

      return false;
    }

    // 第一關答對才能過第一座橋

    if (level < 1 && x > -5.25) {

      return false;
    }

    // 第二關答對才能過第二座橋

    if (level < 2 && x > 4.75) {

      return false;
    }

    for (const [ox, oz, w, d] of obstacles) {

      if (
        Math.abs(x - ox) < w + 0.18 &&
        Math.abs(z - oz) < d + 0.18
      ) {

        return false;
      }
    }

    return true;
  }

  // ===================================
  // 10. 鍵盤操作及走路動畫
  // ===================================

  function updatePlayer(dt) {

    let x = 0;
    let z = 0;

    if (
      !quizOpen &&
      !finished &&
      endingAt===null &&
      !effect
    ) {

      if (keys.arrowleft || keys.a) x--;

      if (keys.arrowright || keys.d) x++;

      if (keys.arrowup || keys.w) z--;

      if (keys.arrowdown || keys.s) z++;
    }

    const forward =
      new THREE.Vector3();

    camera.getWorldDirection(forward);

    forward.y = 0;

    forward.normalize();

    const right = new THREE.Vector3(
      -forward.z, 0, forward.x
    );

    const direction = right
      .multiplyScalar(x)
      .add(
        forward.multiplyScalar(-z)
      );

    const root = player.root;

    let moving = false;

    if (direction.lengthSq() > 0) {

      direction.normalize();

      const speed = keys.shift ? 4.2 : 2.8;

      const oldX = root.position.x;
      const oldZ = root.position.z;

      const nx =
        oldX + direction.x * speed * dt;

      const nz =
        oldZ + direction.z * speed * dt;

      // 分別檢查 X、Z 軸
      // 避免撞到家具就完全卡住

      if (canWalk(nx, oldZ)) {

        root.position.x = nx;
      }

      if (canWalk(root.position.x, nz)) {

        root.position.z = nz;
      }

      moving =

        Math.abs(root.position.x - oldX) +

        Math.abs(root.position.z - oldZ)

        > 0.00001;

      world.face(
        player,
        root.position.x + direction.x,
        root.position.z + direction.z,
        dt
      );
    }

    player.frequency =
      keys.shift ? 14 : 8;

    world.walk(player, moving, dt);
    movingNow=moving;

    player.arms[1].rotation.x = -0.75;

    const xx = root.position.x;

    root.position.y = (

      (
        xx > -5.5 &&
        xx < -4.5
      ) ||

      (
        xx > 4.5 &&
        xx < 5.5
      )

    ) ? 0.02 : 0.05;

    flashlight.visible =

      flashlightOn &&
      power > 0 &&

      !(
        effect &&
        !effect.correct &&
        effect.stage === 3
      );

    flashlight.intensity =
      15 + power * 0.2;
  }

  // ===================================
  // 11. 固定目前任務角色的位置
  // ===================================

  function stabilizeActors(dt) {

    world.actors.forEach((a, i) => {

      const isCurrent =

        level < total() &&

        questions[level].target === a.root;

      // 等待挑戰的角色停止巡邏

      if (isCurrent) {

        a.root.position.set(
          ...fixedPositions[i]
        );

        world.walk(a, false, dt);

        world.face(
          a,
          player.root.position.x,
          player.root.position.z,
          dt
        );
      }

      // 尚未完成的角色保持可見

      if (!effect) {

        a.root.visible = true;
      }
    });
  }

  // ===================================
  // 12. 尋找下一個任務目標
  // ===================================

  function getMissionTarget() {

    if (level >= total() || finished || !started) {

      return null;
    }

    // 第三關優先尋找未取得的玩偶

    if (puzzle() && level === 2 && collected < 3) {

      let nearest = null;
      let best = Infinity;

      for (const toy of toys) {

        if (toy.found) continue;

        const d =
          toy.root.position.distanceTo(
            player.root.position
          );

        if (d < best) {

          best = d;
          nearest = toy.root;
        }
      }

      return nearest;
    }

    return questions[level].target;
  }

  function missionPosition() {

    const object = getMissionTarget();

    if (!object) return null;

    const pos = new THREE.Vector3();

    object.getWorldPosition(pos);

    return pos;
  }

  // ===================================
  // 13. 跨橋方向導航
  // ===================================

  function navigationWaypoint(destination) {
    const root=player.root.position;
    if(time-lastPath<.35 && routePoint)return routePoint;
    lastPath=time;
    const step=.25, minX=-14.25,minZ=-3.5,nx=115,nz=32;
    const ix=x=>Math.max(0,Math.min(nx-1,Math.round((x-minX)/step)));
    const iz=z=>Math.max(0,Math.min(nz-1,Math.round((z-minZ)/step)));
    const coord=i=>[minX+(i%nx)*step,minZ+Math.floor(i/nx)*step];
    const start=iz(root.z)*nx+ix(root.x), prev=new Int32Array(nx*nz).fill(-2), queue=[start];prev[start]=-1;
    let goal=-1;const radius=puzzle()&&level===2&&collected<3?.85:1.65;
    for(let head=0;head<queue.length;head++){
      const i=queue[head], [x,z]=coord(i);
      if(Math.hypot(x-destination.x,z-destination.z)<radius){goal=i;break;}
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const a=i%nx+dx,b=Math.floor(i/nx)+dz;if(a<0||a>=nx||b<0||b>=nz)continue;
        const j=b*nx+a;if(prev[j]!==-2||!canWalk(minX+a*step,minZ+b*step))continue;prev[j]=i;queue.push(j);
      }
    }
    if(goal<0){routePoint=destination;return destination;}
    const path=[];for(let i=goal;i!==-1;i=prev[i])path.push(i);path.reverse();
    let n=Math.min(1,path.length-1);if(path.length>1){const delta=path[1]-path[0];while(n<3&&n+1<path.length&&path[n+1]-path[n]===delta)n++;}const [x,z]=coord(path[n]);routePoint=new THREE.Vector3(x,0,z);return routePoint;
  }

  function updateNavigation() {

    const destination = missionPosition();

    if (!destination || quizOpen || effect || endingAt!==null) {

      arrow.visible = false;
      marker.visible = false;

      return;
    }

    arrow.visible = true;
    marker.visible = true;

    const root = player.root.position;

    const waypoint =
      navigationWaypoint(destination);

    const dx = waypoint.x - root.x;
    const dz = waypoint.z - root.z;

    arrow.rotation.y =
      Math.atan2(dx, dz);

    arrow.position.set(

      root.x,

      0.15 + Math.sin(time * 3) * 0.035,

      root.z
    );

    marker.position.set(

      destination.x,

      0.09,

      destination.z
    );

    marker.material.opacity =

      0.55 + Math.sin(time * 2) * 0.2;
  }

  // ===================================
  // 14. 蒐集玩偶
  // ===================================

  function updateToys() {

    toys.forEach(toy => {

      toy.root.visible =
        puzzle() && level === 2 && !toy.found;

      if (
        !toy.root.visible ||
        quizOpen ||
        effect ||
        finished
      ) return;

      toy.root.rotation.y =
        time * 1.5;

      toy.root.position.y =
        0.05 +
        Math.sin(time * 2 + toy.id) * 0.04;

      const d = Math.hypot(

        player.root.position.x -
          toy.root.position.x,

        player.root.position.z -
          toy.root.position.z
      );

      // 靠近玩偶自動取得

      if (d < 1.05) {

        toy.found = true;

        toy.root.visible = false;

        collected++;

        spawnParticles(
          toy.root.position,
          0xffd777,
          25
        );

        updateHUD();

        if (collected === 3) {

          message(
            "三隻玩偶全部找到了！現在去找小布。"
          );

        } else {

          message(
            "找到失蹤玩偶！" +
            collected + " / 3"
          );
        }
      }
    });
  }

  // ===================================
  // 15. 自動觸發下一關
  // ===================================

  function nearQuestion() {

    if (

      level >= total() ||
      finished ||
      !started || endingAt!==null ||
      quizOpen ||
      effect ||
      time < retryUntil

    ) {

      return false;
    }

    // 玩偶尚未找完，不能提前通關

    if (puzzle() && level === 2 && collected < 3) {

      return false;
    }

    const pos = missionPosition();

    if (!pos) return false;

    return Math.hypot(

      player.root.position.x - pos.x,

      player.root.position.z - pos.z

    ) < 2.0;
  }

  function updateInteraction() {

    if (quizOpen || finished || effect || endingAt!==null) {

      prompt.style.display = "none";

      return;
    }

    if (nearQuestion()) {
      if(puzzle()){openQuiz();return;}
      prompt.style.display='block';prompt.textContent='按 E 開始答題';return;
    }

    const pos = missionPosition();

    if (!pos) {

      prompt.style.display = "none";

      return;
    }

    const distance = Math.hypot(

      player.root.position.x - pos.x,

      player.root.position.z - pos.z
    );

    prompt.style.display = "block";

    prompt.textContent =

      "沿發光箭頭前進｜距離任務 " +

      distance.toFixed(1);
  }

  // ===================================
  // 16. 建立考題視窗
  // ===================================

  function openQuiz() {

    if (!started || answering || !nearQuestion()) return;

    quizOpen = true;

    Object.keys(keys).forEach(k => {

      keys[k] = false;
    });

    const q = questions[level];

    quiz.innerHTML = `

      <div class="quiz-card">

        <div class="quiz-chapter">

          CHAPTER ${level + 1} / ${total()}

        </div>

        <h2>${q.title}</h2>

        <p class="quiz-speaker">

          ${q.name}：
          「完成我的考驗，才能繼續……」

        </p>

        <p class="quiz-question">

          ${q.question}

        </p>

        <div id="quizContent"></div>

        <button id="closeQuiz"
          class="quiz-option">

          暫時離開

        </button>

      </div>
    `;

    quiz.style.display = "flex";

    prompt.style.display = "none";

    document.getElementById("closeQuiz")
      .onclick = () => {

        closeQuiz();

        retryUntil = time + 4;
      };

    // 第一、二關：四選一

    if (!puzzle() || level === 0 || level === 1) {

      createChoiceQuiz(q);
    }

    // 第三關：交還玩偶

    if (puzzle() && level === 2) {

      createToyQuiz();
    }

    // 第四關：記憶遊戲

    if (puzzle() && level === 3) {

      createMemoryQuiz();
    }

    // 第五關：輸入密碼

    if (puzzle() && level === 4) {

      createPasswordQuiz();
    }
  }

  function closeQuiz() {

    if(answering)return;
    quizOpen = false;

    quiz.style.display = "none";

    Object.keys(keys).forEach(k => {

      keys[k] = false;
    });
  }

  // ===================================
  // 17. 四選一考題
  // ===================================

  function createChoiceQuiz(q) {

    const content =
      document.getElementById("quizContent");

    q.options.forEach((option, i) => {

      const btn =
        document.createElement("button");

      btn.className = "quiz-option";

      btn.textContent =

        ["A", "B", "C", "D"][i] +

        "．" + option;

      btn.onclick = () => {

        if (!quizOpen) return;

        finishQuestion(i === q.answer);
      };

      content.appendChild(btn);
    });
  }

  // ===================================
  // 18. 第三關：小布的玩偶
  // ===================================

  function createToyQuiz() {

    const content =
      document.getElementById("quizContent");

    content.innerHTML = `

      <p style="
        font-size:32px;
        text-align:center;
      ">

        🧸 🧸 🧸

      </p>

      <p>
        小布：「謝謝你幫我找回玩偶。
        我有一個秘密要告訴你……」
      </p>

      <p>
        如果三隻玩偶各有兩隻耳朵，
        一共有幾隻耳朵？
      </p>
    `;

    ["4 隻", "5 隻", "6 隻", "8 隻"]
      .forEach((option, i) => {

        const btn =
          document.createElement("button");

        btn.className = "quiz-option";

        btn.textContent = option;

        btn.onclick = () => {

          finishQuestion(i === 2);
        };

        content.appendChild(btn);
      });
  }

  // ===================================
  // 19. 第四關：古井記憶遊戲
  // ===================================

  function createMemoryQuiz() {

    const content =
      document.getElementById("quizContent");

    const symbols = [
      "◆", "●", "▲", "✦"
    ];

    const colors = [
      "#e77878",
      "#80bbff",
      "#90ed9c",
      "#f5ce75"
    ];

    // 每次挑戰隨機排序

    const sequence = [0, 1, 2, 3];

    for (
      let i = sequence.length - 1;
      i > 0;
      i--
    ) {

      const j =
        Math.floor(Math.random() * (i + 1));

      [sequence[i], sequence[j]] =

        [sequence[j], sequence[i]];
    }

    let progress = 0;

    content.innerHTML = `

      <p>
        記住下方四個符號的順序。
      </p>

      <div class="memory-sequence">

        ${sequence.map(n => `

          <span style="color:${colors[n]}">

            ${symbols[n]}

          </span>

        `).join("")}

      </div>

      <button id="memoryStart"
        class="quiz-option">

        記住了，開始挑戰

      </button>
    `;

    document.getElementById("memoryStart")
      .onclick = () => {

        content.innerHTML = `

          <p id="memoryProgress">

            已輸入：0 / 4

          </p>

          <div class="memory-grid">

            ${symbols.map((symbol, i) => `

              <button

                class="memory-button"

                data-symbol="${i}"

                style="color:${colors[i]}">

                ${symbol}

              </button>

            `).join("")}

          </div>
        `;

        content.querySelectorAll(
          ".memory-button"
        ).forEach(btn => {

          btn.onclick = () => {

            if (!quizOpen) return;

            const value = Number(
              btn.dataset.symbol
            );

            // 順序錯誤

            if (value !== sequence[progress]) {

              finishQuestion(false);

              return;
            }

            progress++;

            btn.style.background =
              "#55766b";

            document.getElementById(
              "memoryProgress"
            ).textContent =

              "已輸入：" +
              progress +
              " / 4";

            if (progress === 4) {

              finishQuestion(true);
            }
          };
        });
      };
  }

  // ===================================
  // 20. 第五關：密碼鎖
  // ===================================

  function createPasswordQuiz() {

    const content =
      document.getElementById("quizContent");

    content.innerHTML = `

      <p>
        小布留下的紙條寫著：
      </p>

      <p>
        第一個數字是 3，
        第二個是第一個的兩倍，
        第三個是前兩個的總和。
      </p>

      <input

        id="exitPassword"

        class="code-input"

        type="text"

        inputmode="numeric"

        maxlength="3"

        placeholder="---"

        autocomplete="off"

      >

      <button
        id="submitPassword"
        class="quiz-option">

        解鎖逃生出口

      </button>
    `;

    const input =
      document.getElementById("exitPassword");

    function submit() {

      if (!quizOpen) return;

      const value = input.value.trim();

      if (!/^\d{3}$/.test(value)) {

        message("請輸入三位數字。");

        return;
      }

      finishQuestion(value === "369");
    }

    document.getElementById(
      "submitPassword"
    ).onclick = submit;

    input.addEventListener(
      "keydown", e => {

        e.stopPropagation();

        if (e.key === "Enter") {

          submit();
        }

        if (e.key === "Escape") {

          closeQuiz();

          retryUntil = time + 4;
        }
      }
    );

    input.focus();
  }

  // ===================================
  // 21. 發光粒子特效
  // ===================================

  function spawnParticles(
    position, color, count = 70
  ) {

    for (let i = 0; i < count; i++) {

      const obj = new THREE.Mesh(

        new THREE.IcosahedronGeometry(
          0.065, 0
        ),

        new THREE.MeshBasicMaterial({
          color,
          transparent: true
        })
      );

      obj.position.copy(position);

      obj.position.y += 0.6;

      world.scene.add(obj);

      const a = Math.random() * Math.PI * 2;

      particles.push({

        obj,

        vx: Math.cos(a) *
          Math.random() * 1.5,

        vz: Math.sin(a) *
          Math.random() * 1.5,

        vy: 0.7 + Math.random() * 2,

        life: 3
      });
    }
  }

  function updateParticles(dt) {

    for (
      let i = particles.length - 1;
      i >= 0;
      i--
    ) {

      const a = particles[i];

      a.life -= dt;

      a.obj.position.x += a.vx * dt;

      a.obj.position.y += a.vy * dt;
      a.vy -= dt * 1.8;

      a.obj.position.z += a.vz * dt;

      a.obj.material.opacity =
        Math.max(0, a.life / 3);
      a.obj.scale.setScalar(Math.max(.08,a.life/3));

      if (a.life <= 0) {

        world.scene.remove(a.obj);

        a.obj.geometry.dispose();

        a.obj.material.dispose();

        particles.splice(i, 1);
      }
    }
  }

  // ===================================
  // 22. 答題及關卡解鎖
  // ===================================

  async function finishQuestion(correct) {
    if(!quizOpen||answering||level>=total())return;
    if(!correct&&$('retryProgress'))return;
    const stage=level,q=questions[stage];
    if(correct&&online){
      answering=true;quiz.querySelectorAll('button,input').forEach(x=>x.disabled=true);
      try{const result=await network.progress(level+1,firstCorrect+(attempts===0?1:0));if(result===false||result?.ok===false)throw Error('伺服器拒絕進度');}
      catch(e){answering=false;message('進度同步失敗，請重送。',5);$('closeQuiz').disabled=false;let retry=$('retryProgress');if(!retry){retry=document.createElement('button');retry.id='retryProgress';retry.className='quiz-option';retry.textContent='進度同步失敗｜重送已答對的答案';quiz.querySelector('.quiz-card').appendChild(retry);retry.onclick=()=>finishQuestion(true);}retry.disabled=false;return;}
      answering=false;
    }
    closeQuiz();effect={correct,stage,start:time,end:time+3};cinema.startEffect(correct,time,stage);
    if(correct){
      if(attempts===0)firstCorrect++;attempts=0;power=Math.min(100,power+20);inventory.push(q.reward);
      const pos=q.target.getWorldPosition(new THREE.Vector3());spawnParticles(pos,0xffd777,55);spawnParticles(player.root.position,0xffe5a0,35);level++;
      barriers[0].visible=level<1;barriers[1].visible=level<2;
      lastPath=-10;routePoint=null;
      const story=puzzle()?['第一座橋開啟。'+clues[0],'第二座橋開啟。'+clues[1],'取得密碼紙條 369。'+clues[2],clues[3],clues[5]][stage]:q.explanation+' '+clues[stage];
      message('第 '+(stage+1)+' 關完成！ '+story,6);
      if(puzzle()&&stage===2&&world.actors[2].toy)world.actors[2].toy.visible=false;
    }else{
      attempts++;if(puzzle())power=Math.max(0,power-20);
      message('封印反擊！ '+(puzzle()?'電力 -20%｜':'')+'特效結束後可重新作答。',4);
    }
    retryUntil=time+3.3;updateHUD();
  }

  function updateEffects(dt){
    lights.forEach((l,i)=>l.intensity=i<level?24:0);dangerLight.intensity=0;overlay.style.opacity='0';
    memoryTiles.forEach((tile,i)=>{tile.visible=puzzle()&&level===3;tile.material.opacity=.5+Math.sin(time*2+i)*.2;});
    if(effect){const e=time-effect.start,fade=Math.max(0,1-e/3);
      if(effect.correct){lights[effect.stage].intensity=25+fade*32;overlay.style.background='radial-gradient(transparent,#d7b66d)';overlay.style.opacity=String(fade*.13);
        if(effect.stage===1)world.actors[0].root.visible=false;
        if(effect.stage===3&&Math.random()<dt*10)spawnParticles(world.well.getWorldPosition(new THREE.Vector3()),0xffdf9d,3);
        if(level===total())exitPortal.visible=true;
      }else{dangerLight.intensity=cinema.settings.scare?12*fade:0;overlay.style.background='radial-gradient(transparent,#9b2833)';overlay.style.opacity=String(fade*.12);
        if(cinema.settings.scare){if(effect.stage===0)world.actors[1].arms.forEach(a=>a.rotation.x=-1.3);if(effect.stage===1)world.actors[0].head.rotation.z=Math.sin(e*2)*.35;if(effect.stage===2)world.actors[2].root.visible=false;}}
      if(time>=effect.end){world.actors.forEach(a=>{a.root.visible=true;a.head.rotation.z=0;});effect=null;cinema.endEffect();if(level===total()){endingAt=time;escapeStart=player.root.position.clone();cinema.startEnding(time);exitPortal.visible=true;prompt.style.display='none';}else if(power<=0)showEnding(false);}
    }
    if(endingAt!==null){const e=time-endingAt;world.scene.background.lerp(new THREE.Color(0xb69c7a),Math.min(1,dt*.65));world.scene.fog.color.copy(world.scene.background);world.scene.fog.density=THREE.MathUtils.lerp(world.scene.fog.density,.012,dt*.6);world.exitGlow.intensity=Math.min(65,e*18);lights.forEach(l=>l.intensity=40);if(!finished&&cinema.settings.motion!==0&&escapeStart){const r=player.root, goal=new THREE.Vector3(11.3,.05,-3.42);const f=THREE.MathUtils.smoothstep(e,1.0,4.1);const next=escapeStart.clone().lerp(goal,f);if(canWalk(next.x,next.z)||e>3.8){world.face(player,goal.x,goal.z,dt);r.position.copy(next);}world.walk(player,e>1&&e<4.1,dt);if(e>4.1)r.visible=false;}if(e>5&&!finished)showEnding(true);}
  }

  function showEnding(win){
    if(finished)return;finished=true;const ending=element('endingPanel');
    ending.innerHTML=`<div class="ending-card"><small>MIDNIGHT WARD / ${win?'GAME CLEAR':'CHECKPOINT'}</small><h1>${win?'黎明終於來了':'你被困在午夜病棟'}</h1><p>${win?'所有封印已解除，醫院重新亮起。':'手電筒電力耗盡，你可以從目前關卡繼續。'}</p><p>完成關卡：${level} / ${total()}｜首次答對：${firstCorrect} / ${total()}</p><p>剩餘電力：${power}%</p><p id="finalRank"></p>${win?'':'<button id="continueGame" class="quiz-option">恢復電力，重試本關</button>'}<button id="restartGame" class="quiz-option">返回開始畫面</button></div>`;
    $('finalRank').textContent=online?(finalRank||'等待老師伺服器提供名次'):'';
    ending.style.display='flex';$('restartGame').onclick=()=>location.reload();
    if(!win)$('continueGame').onclick=()=>{ending.remove();finished=false;power=40;retryUntil=time+1;updateHUD();};
  }

  // ===================================
  // 25. 透視攝影機
  // ===================================

  function updateCamera() {
    const a=THREE.MathUtils.degToRad(pitch);
    camera.position.set(viewSize*Math.cos(a)*Math.sin(azimuth),viewSize*Math.sin(a),viewSize*Math.cos(a)*Math.cos(azimuth)).add(target);
    if(cinematic&&follow&&camera.position.z<-3.35){camera.position.z=-3.35;camera.position.y=Math.max(camera.position.y,2.1);}
    camera.up.set(0,1,0);camera.lookAt(target);
    if(endingAt!==null&&cinema.settings.motion!==0){const e=THREE.MathUtils.clamp((time-endingAt)/5,0,1),f=THREE.MathUtils.smoothstep(e,0,1);camera.position.lerp(new THREE.Vector3(11.3,2.4,1.2),f);camera.lookAt(target.clone().lerp(new THREE.Vector3(11.3,1.3,-3.5),f));}
    cinema?.applyCamera(time);
  }
  function setCameraMode(on){cinematic=on;follow=true;pitch=on?20:45;viewSize=on?6.5:20;azimuth=Math.PI/4;target.set(player.root.position.x,on?1.15:1,player.root.position.z);$('cameraMode').textContent=on?'原始視角 C':'電影視角 C';}

  // ===================================
  // 26. 初始化
  // ===================================

  p.setup = () => {

    p.noCanvas();

    renderer = new THREE.WebGLRenderer({

      antialias: true
    });

    renderer.setPixelRatio(

      Math.min(devicePixelRatio, 1.25)
    );

    renderer.setSize(

      innerWidth, innerHeight
    );

    renderer.shadowMap.enabled = true;

    renderer.shadowMap.type =
      THREE.PCFSoftShadowMap;

    renderer.outputColorSpace =
      THREE.SRGBColorSpace;

    renderer.toneMapping =
      THREE.ACESFilmicToneMapping;

    renderer.toneMappingExposure = 1.25;

    canvas = renderer.domElement;

    document.body.appendChild(canvas);

    camera = new THREE.PerspectiveCamera(

      46,

      innerWidth / innerHeight,

      0.1,

      180
    );

    // 使用上一版已完成的醫院

    world = HospitalScene();

    player = world.player;
    cinema=WardCinema(renderer,world,camera);

    // 建立所有遊戲功能

    createQuestions();

    createFlashlight();

    createBarriers();

    createNavigation();

    createToys();

    createMemoryTiles();

    createExitPortal();

    createUI();
    hud.hidden=true;
    bindCinemaUI();
    updateCamera();



    // =================================
    // 滑鼠旋轉
    // =================================

    canvas.addEventListener(
      "pointerdown", e => {

        if (!started || e.button !== 0) return;

        dragging = true;

        mouseX = e.clientX;

        canvas.setPointerCapture(
          e.pointerId
        );
      }
    );

    canvas.addEventListener(
      "pointermove", e => {

        if(!started)return;
        pitch =

          (cinematic?32:50) - (cinematic?22:30) *

          THREE.MathUtils.clamp(

            e.clientY / innerHeight,

            0,

            1
          );

        if (dragging) {

          azimuth -=

            (e.clientX - mouseX) * 0.009;

          mouseX = e.clientX;
        }

        updateCamera();
      }
    );

    const stop = () => {

      dragging = false;
    };

    canvas.addEventListener(
      "pointerup", stop
    );

    canvas.addEventListener(
      "pointercancel", stop
    );

    canvas.addEventListener(
      "lostpointercapture", stop
    );

    // 滾輪縮放

    canvas.addEventListener(

      "wheel",

      e => {

        e.preventDefault();

        viewSize = THREE.MathUtils.clamp(

          viewSize *
            Math.exp(e.deltaY * 0.001),

          cinematic?4:8,

          cinematic?14:75
        );

        updateCamera();
      },

      { passive: false }
    );

    // =================================
    // 鍵盤操作
    // =================================

    window.addEventListener(
      "keydown", e => {

        if(!started || endingAt!==null || answering)return;
        const key = e.key.toLowerCase();
        if(["INPUT","TEXTAREA","SELECT"].includes(e.target.tagName))return;
        if(e.target.tagName==="BUTTON" && !quizOpen && ['enter',' '].includes(key))return;

        if (key.startsWith("arrow")) {

          e.preventDefault();
        }

        if (finished) return;

        // 答題期間停止移動

        if (quizOpen) {

          if (key === "escape") {

            closeQuiz();

            retryUntil = time + 4;
          }

          // 第一、二關可用 ABCD 作答

          if (
            !e.repeat &&
            (!puzzle() || level < 2) &&
            ["a", "b", "c", "d"].includes(key)
          ) {

            const choice =

              ["a", "b", "c", "d"]
                .indexOf(key);

            finishQuestion(

              choice === questions[level].answer
            );
          }

          return;
        }

        keys[key] = true;

        if (e.repeat) return;

        // E：手動觸發目前考題

        if (key === "e") {

          openQuiz();
        }

        // F：手電筒

        if (key === "f") {

          flashlightOn = !flashlightOn;
        }

        // R：回到玩家視角

        if (key === "c") setCameraMode(!cinematic);
        if (key === "r") {
          setCameraMode(false);

          follow = true;

          azimuth = Math.PI / 4;

          pitch = 45;

          viewSize = 20;
        }

        // V：醫院全景

        if (key === "v") {
          if(cinematic){cinematic=false;$("cameraMode").textContent="電影視角 C";}
          follow = !follow;

          if (!follow) {

            target.set(0, 0, 0);

            viewSize = 48;

          } else {

            viewSize = 20;
          }
        }

        // 1、2、3：查看各平台

        if (["1", "2", "3"].includes(key)) {

          follow = false;cinematic=false;$("cameraMode").textContent="電影視角 C";

          target.set(

            (Number(key) - 2) * 10,

            1,

            0
          );

          viewSize = 17;
        }

        updateCamera();
      }
    );

    window.addEventListener(
      "keyup", e => {

        keys[e.key.toLowerCase()] = false;
      }
    );

    window.addEventListener(
      "blur", () => {

        Object.keys(keys).forEach(k => {

          keys[k] = false;
        });
      }
    );

    console.log(
      "午夜病棟 2.0 初始化成功"
    );

    console.log(
      "預設五個關卡已建立",
      questions
    );

    console.log(
      "三隻隱藏玩偶已建立",
      toys
    );
  };

  // ===================================
  // 27. 每一幀動畫更新
  // ===================================

  p.draw = () => {

    if (!world || !player) return;

    const now = p.millis() / 1000;

    const dt = Math.min(

      Math.max(now - last, 0),

      0.05
    );

    time += Math.min(Math.max(now-last,0),.25);
    last = now;

    // 原本的醫院場景動畫

    if (!quizOpen && !finished) {

      world.update(time, dt);
    }

    // 遊戲角色及玩家

    if (started && !finished && endingAt===null) {

      stabilizeActors(dt);

      updatePlayer(dt);

      updateToys();

      updateInteraction();
    }

    if(started)updateNavigation();else{arrow.visible=false;marker.visible=false;}
    updateNetwork(dt);
    updateEffects(dt);

    updateParticles(dt);

    // 攝影機跟隨玩家

    if (follow) {

      const desired =
        new THREE.Vector3(

          player.root.position.x,

          cinematic?1.15:1,

          player.root.position.z
        );

      target.lerp(

        desired,

        Math.min(1, dt * 5)
      );
    }

    updateCamera();

    if (time > noticeUntil) {

      notice.style.display = "none";
    }

    cinema.update(time,dt,level,movingNow&&!quizOpen&&!effect&&!finished,!!keys.shift,cinematic,started&&!finished);
    cinema.render();
  };

  // ===================================
  // 28. 視窗大小調整
  // ===================================

  p.windowResized = () => {

    if (!renderer) return;

    renderer.setSize(

      innerWidth,

      innerHeight
    );

    camera.aspect =

      innerWidth / innerHeight;

    camera.updateProjectionMatrix();
    cinema?.resize();
  };

});
