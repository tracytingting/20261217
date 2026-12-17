
/* global THREE */

function HospitalScene() {

  const scene = new THREE.Scene();

  scene.background = new THREE.Color(0x081116);
  scene.fog = new THREE.FogExp2(0x081116, 0.034);

  // ============================
  // 基本材質
  // ============================

  const mat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.85,
      flatShading: false,
      ...extra
    });

  const concrete = mat(0x414a49);
  const tile = mat(0x818b85);
  const rust = mat(0x693c29);
  const iron = mat(0x424b4e);
  const yellow = mat(0xb49a42);
  const dark = mat(0x171e20);
  const wood = mat(0x52443a);
  const white = mat(0xc5d0c8);
  const green = mat(0x52665a);
  const black = mat(0x080b10);
  const red = mat(0x782d32);
  const skin = mat(0xc7d5c9);
  const blue = mat(0x637e91);

  // ============================
  // 基本幾何物件
  // ============================

  function group(p, x=0, y=0, z=0) {
    const g = new THREE.Group();
    g.position.set(x,y,z);
    p.add(g);
    return g;
  }

  function mesh(p, geo, material, x,y,z) {
    const m = new THREE.Mesh(geo,material);
    m.position.set(x,y,z);
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
    return m;
  }

  function box(p,x,y,z,w,h,d,m) {
    return mesh(p,
      new THREE.BoxGeometry(w,h,d),
      m,x,y,z);
  }

  function ball(p,x,y,z,r,m) {
    return mesh(p,
      new THREE.SphereGeometry(r,12,8),
      m,x,y,z);
  }

  function cyl(p,x,y,z,r1,r2,h,m,n=8) {
    return mesh(p,
      new THREE.CylinderGeometry(r1,r2,h,n),
      m,x,y,z);
  }

  function rod(p,start,end,r,m) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const v = b.clone().sub(a);
    const c = a.clone().add(b).multiplyScalar(0.5);

    const obj = cyl(p,c.x,c.y,c.z,
      r,r,v.length(),m);

    obj.quaternion.setFromUnitVectors(
      new THREE.Vector3(0,1,0),
      v.normalize()
    );

    return obj;
  }

  // ============================
  // 自製材質
  // ============================

  function texture(w,h,draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;

    draw(c.getContext("2d"),w,h);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const stripe = texture(512,96,(c,w,h)=>{

    c.fillStyle = "#b29842";
    c.fillRect(0,0,w,h);
    c.fillStyle = "#252829";

    for(let i=-100;i<w;i+=64) {
      c.beginPath();
      c.moveTo(i,0);
      c.lineTo(i+30,0);
      c.lineTo(i+126,h);
      c.lineTo(i+96,h);
      c.fill();
    }

    for(let i=0;i<600;i++) {
      c.fillStyle = "rgba(65,70,45,0.3)";
      c.fillRect(
        Math.random()*w,
        Math.random()*h,
        Math.random()*15,
        Math.random()*5
      );
    }
  });

  const sides = mat(0xffffff,{map:stripe});

  const floor = mat(0xffffff,{

    map:texture(512,512,(c,w,h)=>{

      c.fillStyle="#485551";
      c.fillRect(0,0,w,h);

      for(let x=0;x<8;x++) {
        for(let z=0;z<8;z++) {
          const v=Math.floor(95+Math.random()*35);
          c.fillStyle=`rgb(${v},${v+7},${v+3})`;
          c.fillRect(x*64+2,z*64+2,60,60);
        }
      }

      for(let i=0;i<60;i++) {
        const x=Math.random()*w;
        const y=Math.random()*h;

        c.strokeStyle="#39433c";
        c.beginPath();
        c.moveTo(x,y);
        c.lineTo(x+15,y+8);
        c.lineTo(x+4,y+22);
        c.stroke();
      }
    })
  });

  function sign(p,x,y,z,w,h,text) {
    const tex=texture(512,128,(c,W,H)=>{
      c.fillStyle="#263632";
      c.fillRect(0,0,W,H);
      c.strokeStyle="#89938b";
      c.lineWidth=5;
      c.strokeRect(5,5,W-10,H-10);
      c.fillStyle="#e4ece2";
      c.font="bold 48px sans-serif";
      c.textAlign="center";
      c.textBaseline="middle";
      c.fillText(text,W/2,H/2,W-25);
    });

    return box(p,x,y,z,w,h,0.08,
      mat(0xffffff,{map:tex}));
  }

  // ============================
  // 燈光與柔和陰影
  // ============================

  const ambient = new THREE.HemisphereLight(
    0xb8d3e4,0x2e3932,0.75
  );

  scene.add(ambient);

  const moon = new THREE.DirectionalLight(
    0xc7dfff,1.35
  );

  moon.position.set(-10,24,12);
  moon.castShadow=true;
  moon.shadow.mapSize.set(2048,2048);

  Object.assign(moon.shadow.camera,{
    left:-24,right:24,
    top:20,bottom:-20,
    near:0.5,far:65
  });

  moon.shadow.bias=-0.0004;
  moon.shadow.normalBias=0.025;
  moon.shadow.radius=4;

  scene.add(moon);

  const lamps=[];

  function lamp(p,x,y,z,color,power) {
    const l=new THREE.PointLight(
      color,power,9,1.7
    );
    l.position.set(x,y,z);
    p.add(l);

    lamps.push({
      light:l,
      power,
      phase:Math.random()*10
    });

    return l;
  }

  // ============================
  // 三塊立體平台
  // ============================

  function platform(x) {

    const p=group(scene,x,0,0);

    box(p,0,-0.55,0,9,1.1,9,[
      sides,sides,floor,
      concrete,sides,sides
    ]);

    box(p,0,0.025,0,9,0.05,9,floor);

    // 排水管

    for(let i=0;i<3;i++) {
      const pipe=cyl(p,4.5,-0.45,-2+i*2,
        0.12,0.12,0.65,rust);
      pipe.rotation.z=Math.PI/2;
    }

    // 青苔

    for(let i=0;i<20;i++) {
      box(p,Math.random()*8-4,
        -0.7,4.51,0.2,0.15,0.025,green);
    }

    return p;
  }

  const A=platform(-10);
  const B=platform(0);
  const C=platform(10);

  // ============================
  // 黃色欄杆橋梁
  // ============================

  function bridge(x) {

    const p=group(scene,x,0.02,0);

    box(p,0,-0.17,0,1.12,0.34,2.15,iron);

    for(const z of [-1.03,1.03]) {

      for(const xx of [-0.48,0,0.48]) {
        cyl(p,xx,0.52,z,
          0.045,0.06,1.04,rust);
      }

      for(const y of [0.48,1.02]) {
        rod(p,[-0.55,y,z],
          [0.55,y,z],0.055,yellow);
      }
    }
  }

  bridge(-5);
  bridge(5);

  const stainedWall=mat(0xffffff,{map:texture(512,512,(c,w,h)=>{
    c.fillStyle='#65716b';c.fillRect(0,0,w,h);
    c.fillStyle='#465950';c.fillRect(0,h*.56,w,h*.44);
    c.fillStyle='#8a8c7c';c.fillRect(0,h*.55,w,6);
    for(let i=0;i<6000;i++){let x=Math.random()*w,y=Math.random()*h;c.fillStyle=`rgba(${i%2?'15,28,24':'150,148,122'},${Math.random()*.15})`;c.fillRect(x,y,Math.random()*14+1,Math.random()*9+1);}
    for(let i=0;i<45;i++){let x=Math.random()*w,y=Math.random()*h;c.strokeStyle='#27362e66';c.lineWidth=Math.random()*2+1;c.beginPath();c.moveTo(x,y);c.lineTo(x+8,y+22);c.lineTo(x-5,y+45);c.stroke();}
    for(let i=0;i<30;i++){let x=Math.random()*w;let g=c.createLinearGradient(x,0,x,150);g.addColorStop(0,'#142c2777');g.addColorStop(1,'#142c2700');c.fillStyle=g;c.fillRect(x,0,Math.random()*12+2,150);}
  })});
  function wall(p,x,z,w,h,d) {
    box(p,x,h/2,z,w,h,d,stainedWall);
    box(p,x,0.15,z,w,0.3,d+0.03,dark);
  }

  // ============================
  // 第一平台：接待大廳
  // ============================

  wall(A,0,-4,8.4,2.65,0.22);

  sign(A,0,2.1,-3.82,
    3.4,0.65,"旧 中央病院");

  // 接待櫃檯

  box(A,-0.6,0.55,-2.6,
    3.1,1.1,0.85,wood);

  box(A,-0.6,1.14,-2.6,
    3.3,0.13,1.02,concrete);

  // 長椅

  const bench=group(A,-2.3,0,2.3);

  box(bench,0,0.49,0,
    2.1,0.14,0.53,wood);

  box(bench,0,0.89,-0.27,
    2.1,0.45,0.11,wood);

  for(const x of [-0.83,0.83]) {
    for(const z of [-0.2,0.2]) {
      cyl(bench,x,0.25,z,
        0.06,0.06,0.5,iron);
    }
  }

  // 枯樹

  const tree=group(A,-3.45,0,-1.3);
  const branches=[];

  rod(tree,[0,0,0],
    [0.12,2.6,0.15],0.18,wood);

  for(let i=0;i<7;i++) {
    const a=i*2.4;
    const b=group(tree,
      0.08,1.15+i*0.19,0.1);

    const end=[
      Math.cos(a)*1.2,
      0.8,
      Math.sin(a)
    ];

    rod(b,[0,0,0],end,0.075,wood);

    rod(b,end,[
      end[0]*1.25,
      end[1]+0.4,
      end[2]*1.25
    ],0.035,wood);

    branches.push(b);
  }

  // 路燈

  cyl(A,3.45,1.65,2.9,
    0.07,0.11,3.3,iron);

  rod(A,[3.45,3.2,2.9],
    [3.95,3.2,2.9],0.055,rust);

  box(A,3.95,3.1,2.9,
    0.42,0.2,0.33,
    mat(0xffdd88,{emissive:0xffb94c}));

  lamp(A,3.95,2.95,2.9,0xffbd68,22);

  // 停擺時鐘

  const clock=cyl(A,2.8,2.02,-3.82,
    0.34,0.34,0.1,white,24);

  clock.rotation.x=Math.PI/2;

  rod(A,[2.8,2.02,-3.74],
    [2.8,2.25,-3.74],0.02,black);

  // 生鏽輪椅

  const wheelchair=group(A,1.8,0,1.7);

  box(wheelchair,0,0.65,0,
    0.62,0.09,0.63,dark);

  box(wheelchair,0,1,-0.31,
    0.62,0.65,0.08,iron);

  for(const s of [-1,1]) {

    const wheel=mesh(wheelchair,
      new THREE.TorusGeometry(
        0.36,0.065,6,16),
      rust,s*0.4,0.39,-0.12);

    wheel.rotation.y=Math.PI/2;

    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;

      rod(wheelchair,
        [s*0.4,0.39,-0.12],
        [s*0.4,
          0.39+Math.sin(a)*0.31,
          -0.12+Math.cos(a)*0.31
        ],0.014,iron);
    }
  }

  // ============================
  // 第二平台：恐怖走廊
  // ============================

  wall(B,0,-3.9,8.4,2.9,0.25);
  wall(B,-3.9,-2.7,0.22,2.6,2.2);

  for(let i=0;i<3;i++) {

    const x=-2.8+i*2.8;

    box(B,x,1.12,-3.73,
      1.45,2.24,0.14,iron);

    box(B,x,1.17,-3.63,
      1.22,2.05,0.09,wood);

    box(B,x,1.57,-3.57,
      0.52,0.48,0.04,dark);

    ball(B,x+0.46,1,-3.52,0.055,rust);

    sign(B,x,2.55,-3.7,
      0.8,0.24,"病室 "+(i+1));
  }

  for(const x of [-2.7,2.7]) {

    box(B,x,2.65,-1.85,
      1.7,0.17,0.34,
      mat(0x93c9ab,{
        emissive:0x8affb8,
        emissiveIntensity:1.3
      }));

    lamp(B,x,2.44,-1.85,0x91ffbb,24);
  }

  lamp(B,3.1,2.2,-3.35,0xff3039,28);

  // 散落醫療用品

  for(let i=0;i<12;i++) {
    box(B,
      Math.random()*7-3.5,
      0.08,
      Math.random()*4-1,
      0.2,0.12,0.2,
      i%2?white:iron
    );
  }

  // ============================
  // 第三平台：廢棄病房
  // ============================

  wall(C,0,-4,8.4,2.8,0.24);

  function bed(x,z) {

    const g=group(C,x,0,z);

    box(g,0,0.61,0,
      1.12,0.15,2.1,iron);

    box(g,0,0.76,0,
      1.04,0.24,1.92,white);

    box(g,0,0.91,-0.62,
      0.8,0.12,0.47,tile);

    for(const x of [-0.47,0.47]) {
      for(const z of [-0.9,0.9]) {
        cyl(g,x,0.31,z,
          0.055,0.055,0.62,rust);
      }
    }

    for(const z of [-1,1]) {

      rod(g,[-0.55,1.15,z],
        [0.55,1.15,z],0.05,rust);

      for(const x of [-0.55,0.55]) {

        rod(g,[x,0.3,z],
          [x,1.15,z],0.05,iron);
      }
    }
  }

  bed(-2.4,-1.3);
  bed(0.1,-1.3);

  // 點滴架

  cyl(C,-0.9,1,0.15,
    0.035,0.045,2,iron);

  rod(C,[-1.2,2,0.15],
    [-0.6,2,0.15],0.025,iron);

  box(C,-0.65,1.73,0.15,
    0.18,0.36,0.12,tile);

  // 醫療櫃

  box(C,3.2,0.9,-2.8,
    1.1,1.8,0.55,iron);

  for(let i=0;i<3;i++) {

    box(C,3.2,0.4+i*0.55,-2.48,
      0.95,0.48,0.08,green);

    box(C,3.2,0.4+i*0.55,-2.4,
      0.3,0.05,0.06,rust);
  }

  // 破碎玻璃窗

  box(C,-1.95,1.8,-3.8,
    1.5,1.1,0.08,dark);

  for(let i=0;i<6;i++) {

    const glass=box(C,-2.58+i*0.22,
      1.48,-3.7,0.17,0.4,0.035,
      mat(0x8aa5a4));

    glass.rotation.z=Math.random()-0.5;
  }

  // 電視機

  box(C,2.7,0.5,1.65,
    1.4,1,0.75,wood);

  box(C,2.7,1.25,1.65,
    1.2,0.8,0.7,dark);

  const tvCanvas=document.createElement("canvas");
  tvCanvas.width=96;
  tvCanvas.height=64;

  const tvContext=tvCanvas.getContext("2d");

  const tvTexture=new THREE.CanvasTexture(tvCanvas);

  box(C,2.7,1.25,2.015,
    0.95,0.59,0.035,
    new THREE.MeshBasicMaterial({
      map:tvTexture
    }));

  // 逃生出口

  const exit=group(C,1.3,0,-3.5);

  box(C,1.3,1.12,-3.82,
    1.3,2.24,0.18,dark);

  sign(C,1.3,2.52,-3.65,
    1.5,0.35,"非常口 EXIT");

  lamp(C,1.3,2,-3.25,0x31ff85,30);

  // ============================
  // 恐怖古井
  // ============================

  const well=group(C,-2.8,0,2.7);

  for(let j=0;j<3;j++) {
    for(let i=0;i<12;i++) {
      const a=(i+j*0.5)*Math.PI/6;

      const stone=box(well,
        Math.cos(a)*0.77,
        0.15+j*0.23,
        Math.sin(a)*0.77,
        0.42,0.22,0.27,
        j%2?concrete:green);

      stone.rotation.y=-a+Math.PI/2;
    }
  }

  cyl(well,0,0.065,0,
    0.65,0.65,0.07,black,24);

  const rim=mesh(well,
    new THREE.TorusGeometry(
      0.77,0.12,6,20),
    concrete,0,0.72,0);

  rim.rotation.x=Math.PI/2;

  lamp(well,0,0.35,0,0xc9e9ff,8);

  // 電影版建築細節：保留三平台與原有走道，不封住玩家路線。
  const beamMat=mat(0x313b3a,{metalness:.3});
  const lightMat=mat(0xb3d5d0,{emissive:0x8dbeb9,emissiveIntensity:.65});
  const tubeMat=mat(0x6d7164,{metalness:.45});
  for(const p of [A,B,C]){
    for(const x of [-3.9,3.9]){
      box(p,x,1.52,-3.75,.24,3.04,.35,beamMat);
      box(p,x,2.98,-2.55,.26,.22,2.55,beamMat);
    }
    box(p,0,3.03,-3.62,8.2,.22,.42,beamMat);
    for(const x of [-2.8,0,2.8]){
      box(p,x,2.96,-2.5,.18,.18,2.1,beamMat);
      box(p,x,2.82,-2.05,1.18,.09,.24,lightMat);
      for(const k of [-1,1])box(p,x+k*.56,2.82,-2.05,.06,.12,.29,iron);
    }
    for(const y of [2.65,2.83])rod(p,[-3.7,y,-3.65],[3.7,y,-3.65],.035,tubeMat);
    for(let i=0;i<18;i++){const x=Math.random()*7.8-3.9,z=Math.random()*7.5-3.5;const paper=box(p,x,.062,z,.13+Math.random()*.14,.007,.17,mat(i%2?0x77766a:0xaaa99a));paper.rotation.y=Math.random()*6;paper.castShadow=false;}
  }
  // 走廊扶手、門牌、通風口、病房簾架。
  for(const x of [-4,-1.4,1.4,4])box(B,x,1.0,-3.47,.85,.08,.12,iron);
  for(let i=0;i<6;i++)box(B,3.1,2.1+i*.07,-3.7,.65,.025,.06,iron);
  for(const x of [-3.1,.8]){rod(C,[x,2.5,-2.5],[x,2.5,-.45],.025,iron);for(let i=0;i<10;i++){const curtain=box(C,x,1.85,-2.4+i*.09,.035,.95,.11,mat(i%2?0x526761:0x43574f));curtain.castShadow=false;}}
  // 醫療紀錄站：可在六關課堂模式互動。
  const record=group(C,3.2,0,3.35);
  box(record,0,.48,.45,.8,.95,.45,iron);
  box(record,0,.98,.45,.9,.08,.52,wood);
  box(record,0,1.22,.45,.58,.4,.18,dark);
  box(record,0,1.22,.34,.48,.29,.025,mat(0x527f71,{emissive:0x41776a,emissiveIntensity:.8}));
  sign(record,0,1.68,.36,1.0,.22,'醫療紀錄站');
  const exitGlow=new THREE.PointLight(0xffc981,0,10,1.6);exitGlow.position.set(11.3,1.8,-3.3);scene.add(exitGlow);

  // ============================
  // 人物頭頂名稱
  // ============================

  function nameTag(parent,text,height) {

    const tex=texture(512,128,(c,w,h)=>{

      c.fillStyle="rgba(10,18,22,0.9)";

      c.beginPath();
      c.roundRect(4,4,504,120,60);
      c.fill();

      c.fillStyle="#ffffff";
      c.font="bold 48px sans-serif";
      c.textAlign="center";
      c.textBaseline="middle";
      c.fillText(text,w/2,h/2);
    });

    const sprite=new THREE.Sprite(
      new THREE.SpriteMaterial({
        map:tex,
        transparent:true,
        depthWrite:false
      })
    );

    sprite.position.set(0,height,0);
    sprite.scale.set(2.1,0.53,1);

    parent.add(sprite);
  }

  // ============================
  // 人物建立函式
  // ============================

  function createCharacter(type,name,x,z,scale,role=0) {

    const root=group(scene,x,0.05,z);
    root.scale.setScalar(scale);
    root.name=name;

    const body=group(root);
    const head=group(body,0,1.5,0);

    const uniform=
      type==="child"?blue:
      type==="player"?mat([0x486a83,0x80664c,0x526e59][Number(role)]||0x486a83):white;

    const faceMaterial=
      type==="player"?mat(0xd5bda5):skin;

    // 大頭比例

    ball(head,0,0.4,0,0.45,faceMaterial)
      .scale.set(0.9,1.15,0.85);

    ball(head,0,0.56,-0.09,0.45,black)
      .scale.set(1,0.8,0.9);

    for(const s of [-1,1]) {

      ball(head,s*0.15,0.43,0.34,
        type==="player"?0.04:0.09,
        black)
        .scale.set(1,0.65,0.4);
    }

    ball(head,0,0.18,0.32,0.075,black)
      .scale.set(1,0.22,0.35);

    cyl(body,0,1.14,0,
      0.25,0.28,0.65,uniform)
      .scale.z=0.7;

    const arms=[];
    const legs=[];
    const elbows=[];
    const hair=[];

    for(const s of [-1,1]) {

      // 肩膀 Pivot

      const arm=group(body,s*0.3,1.4,0);

      cyl(arm,0,-0.17,0,
        0.09,0.075,0.34,uniform);

      const elbow=group(arm,0,-0.34,0);

      cyl(elbow,0,-0.16,0,
        0.07,0.05,0.32,faceMaterial);

      ball(elbow,0,-0.35,0,
        0.075,faceMaterial);

      arms.push(arm);
      elbows.push(elbow);

      // 髖部 Pivot

      const hip=group(body,s*0.13,0.82,0);

      cyl(hip,0,-0.19,0,
        0.1,0.08,0.38,
        type==="player"?dark:uniform);

      cyl(hip,0,-0.55,0,
        0.08,0.06,0.34,
        type==="player"?dark:uniform);

      box(hip,0,-0.75,0.07,
        0.19,0.14,0.3,black);

      legs.push(hip);
    }

    let toy=null;
    const skirt=group(body,0,0.85,0);

    // 白衣女鬼：狗屁

    if(type==="ghost") {

      cyl(skirt,0,-0.36,0,
        0.25,0.4,0.72,white,12);

      for(let i=0;i<24;i++) {

        const a=i*Math.PI*2/24;
        const h=group(head,
          Math.sin(a)*0.36,
          0.65,
          Math.cos(a)*0.32);

        const length=Math.cos(a)>0?0.7:1.2;

        cyl(h,0,-length/2,0,
          0.055,0.018,length,black,5);

        hair.push(h);
      }
    }

    // 午夜護士

    if(type==="nurse") {

      box(head,0,0.87,0,
        0.65,0.22,0.45,white);

      // 護士帽紅十字

      box(head,0,0.87,0.23,
        0.07,0.17,0.02,red);

      box(head,0,0.87,0.24,
        0.17,0.06,0.02,red);

      cyl(skirt,0,-0.2,0,
        0.25,0.36,0.4,white);

      box(body,0,1.1,0.18,
        0.3,0.46,0.04,white);

      for(let i=0;i<3;i++) {
        ball(body,0,1.3-i*0.13,0.21,
          0.025,black);
      }

      const light=new THREE.PointLight(
        0xd8eee5,8,5,2);

      light.position.set(0,2,1);
      root.add(light);
    }

    // 小布與玩偶

    if(type==="child") {

      for(let i=0;i<9;i++) {

        const h=cyl(head,
          -0.29+i*0.07,
          0.67,0.28,
          0.065,0.008,0.3,black,5);

        h.rotation.z=Math.random()-0.5;
      }

      toy=group(body,0,1.05,0.37);

      ball(toy,0,0,0,0.18,wood);
      ball(toy,0,0.24,0,0.16,wood);

      for(const s of [-1,1]) {

        ball(toy,s*0.12,0.35,0,
          0.065,wood);

        ball(toy,s*0.17,0,0,
          0.075,wood);

        ball(toy,s*0.1,-0.17,0,
          0.075,wood);
      }

      ball(toy,-0.06,0.25,0.14,
        0.025,black);
    }

    // 玩家背包

    if(type==="player") {

      box(body,0,1.15,-0.3,
        0.47,0.55,0.28,
        mat(0x98744c));
    }

    nameTag(root,name,2.95);

    return {
      type,root,body,head,uniform,
      arms,legs,elbows,hair,skirt,toy,
      route:[],
      index:1,
      phase:0,
      speed:0.5,
      frequency:5,
      wait:0,
      amount:0
    };
  }

  // ============================
  // 三名鬼怪
  // ============================

  const ghost=createCharacter(
    "ghost","狗屁",0,2.5,0.95);

  ghost.speed=0.43;
  ghost.frequency=4.1;

  ghost.route=[
    [0,2.5],
    [-2.8,3.5],
    [2.8,3.5],
    [3.5,0],
    [0,0],
    [0,2.5]
  ];

  const nurse=createCharacter(
    "nurse","午夜護士",-10,3.4,1.2);

  nurse.speed=0.76;
  nurse.frequency=6.2;

  nurse.route=[
    [-10,3.4],
    [-10,0.2],
    [-7,0.2],
    [-6.3,0],
    [-7,0.2],
    [-10,0.2],
    [-10,3.4]
  ];

  const child=createCharacter(
    "child","小布",11.4,3.4,0.7);

  child.speed=1.05;
  child.frequency=10.5;

  child.route=[
    [11.4,3.4],
    [9,3.4],
    [9,1.5],
    [10.6,0.8],
    [11.5,0.3],
    [11.5,-1.4],
    [11.5,0.3],
    [11.4,0.3],
    [11.4,3.4]
  ];

  const actors=[ghost,nurse,child];
  function setIdentity(actor,name,role){
    actor.root.name=name;
    actor.uniform.color.setHex([0x486a83,0x80664c,0x526e59][Number(role)]||0x486a83);
    for(const o of [...actor.root.children])if(o.isSprite){actor.root.remove(o);o.material.map?.dispose();o.material.dispose();}
    nameTag(actor.root,name,2.95);
  }

  const player=createCharacter(
    "player","探險者",-10,2,0.85);

  nameTag(well,"被詛咒的古井",1.8);
  nameTag(exit,"逃生出口",3.1);

  // ============================
  // Math.sin 人物行走動畫
  // ============================

  function walk(a,moving,dt) {

    a.amount=moving?1:0;

    a.phase+=dt*a.frequency*a.amount;

    const swing=Math.sin(a.phase)*a.amount;

    a.legs[0].rotation.x=swing*0.48;
    a.legs[1].rotation.x=-swing*0.48;

    a.arms[0].rotation.x=-swing*0.34;
    a.arms[1].rotation.x=swing*0.34;

    a.body.position.y=Math.abs(swing)*0.045;
  }

  function face(a,x,z,dt) {

    const angle=Math.atan2(
      x-a.root.position.x,
      z-a.root.position.z
    );

    const diff=Math.atan2(
      Math.sin(angle-a.root.rotation.y),
      Math.cos(angle-a.root.rotation.y)
    );

    a.root.rotation.y+=
      diff*Math.min(dt*8,1);
  }

  function updateActors(t,dt) {

    for(const a of actors) {

      if(!a.root.visible) continue;

      let moving=false;

      if(a.wait>0) {

        a.wait-=dt;

      } else {

        const [x,z]=a.route[a.index];

        const dx=x-a.root.position.x;
        const dz=z-a.root.position.z;
        const d=Math.hypot(dx,dz);

        const step=a.speed*dt;

        if(d<=step+0.02) {

          a.root.position.x=x;
          a.root.position.z=z;

          a.index=(a.index+1)%a.route.length;

          a.wait=1;

        } else {

          face(a,x,z,dt);

          a.root.position.x+=dx/d*step;
          a.root.position.z+=dz/d*step;

          moving=true;
        }
      }

      walk(a,moving,dt);

      if(a.type==="ghost") {

        a.head.rotation.z=Math.sin(t*0.8)*0.3;

        a.skirt.rotation.z=Math.sin(t*1.5)*0.045;

        a.hair.forEach((h,i)=>{
          h.rotation.x=Math.sin(t*2+i*0.4)*0.08;
        });
      }

      if(a.type==="nurse") {

        a.head.rotation.y=Math.sin(t*0.8)*0.35;

        if(t%12>9) {
          a.arms.forEach(h=>{
            h.rotation.x=-1.25;
          });
        }
      }

      if(a.type==="child") {

        a.arms.forEach(h=>{
          h.rotation.x=-0.65;
        });

        a.elbows.forEach(e=>{
          e.rotation.x=-0.9;
        });

        a.head.rotation.x=
          0.15+Math.sin(t*1.1)*0.12;
      }
    }
  }

  // ============================
  // 深藍黑色動態水面
  // ============================

  const waterGeo=new THREE.PlaneGeometry(
    150,150,72,72
  );

  waterGeo.rotateX(-Math.PI/2);

  const water=mesh(scene,waterGeo,
    mat(0x18343b,{
      roughness:0.3,
      metalness:0.55
    }),0,-1.18,0);

  water.castShadow=false;

  const pos=waterGeo.attributes.position;
  const base=Float32Array.from(pos.array);

  // ============================
  // 動態霧氣
  // ============================

  const fogTex=texture(128,128,(c,w,h)=>{

    const g=c.createRadialGradient(
      64,64,0,64,64,64);

    g.addColorStop(0,"rgba(195,215,213,0.35)");
    g.addColorStop(1,"rgba(180,200,195,0)");

    c.fillStyle=g;
    c.fillRect(0,0,w,h);
  });

  const fogs=[];

  for(let i=0;i<20;i++) {

    const sprite=new THREE.Sprite(
      new THREE.SpriteMaterial({
        map:fogTex,
        transparent:true,
        opacity:0.25,
        depthWrite:false
      })
    );

    const x=Math.random()*38-19;
    const z=Math.random()*16-8;

    sprite.position.set(x,-0.2,z);
    sprite.scale.set(7,1.6,1);

    scene.add(sprite);

    fogs.push({
      sprite,x,z,
      phase:Math.random()*6
    });
  }

  let lastNoise=-1;
  let lastWave=-1;

  // ============================
  // 場景更新
  // ============================

  return {

    scene,
    actors,
    player,
    createCharacter,setIdentity,record,exitGlow,
    well,
    exit,
    walk,
    face,
    group,
    box,
    ball,
    cyl,
    mat,

    update(t,dt=1/60) {

      updateActors(t,dt);

      lamps.forEach(f=>{
        f.light.intensity=f.power*(
          0.77+Math.sin(t*1.1+f.phase)*0.12-0.20*Math.pow(Math.max(0,Math.sin(t*.62+f.phase)),12)
        );
      });

      branches.forEach((b,i)=>{
        b.rotation.z=Math.sin(t*0.8+i)*0.035;
      });

      fogs.forEach(f=>{
        f.sprite.position.x=
          f.x+Math.sin(t*0.14+f.phase)*2.4;

        f.sprite.position.z=
          f.z+Math.cos(t*0.1+f.phase)*1.4;
      });

      // 電視雜訊

      if(t-lastNoise>0.085) {

        const data=tvContext.createImageData(96,64);

        for(let i=0;i<data.data.length;i+=4) {

          const v=Math.random()*255;

          data.data[i]=v;
          data.data[i+1]=v;
          data.data[i+2]=v;
          data.data[i+3]=255;
        }

        tvContext.putImageData(data,0,0);
        tvTexture.needsUpdate=true;
        lastNoise=t;
      }

      // 水面波紋

      if(t-lastWave>0.065) {

        for(let i=0;i<pos.count;i++) {

          const x=base[i*3];
          const z=base[i*3+2];

          pos.setY(i,
            0.065*Math.sin(x*0.9+t*1.5)+
            0.045*Math.cos(z*1.3-t)
          );
        }

        pos.needsUpdate=true;
        waterGeo.computeVertexNormals();

        lastWave=t;
      }
    }
  };
}
