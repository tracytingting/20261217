/* global THREE */
// 電影後製、實體鬼影、Web Audio。沒有影片、沒有外部模型。
function WardCinema(renderer, world, camera) {
  const T=THREE, scene=world.scene;
  const settings={motion:matchMedia('(prefers-reduced-motion: reduce)').matches?0:1,scare:true,sound:true,post:true};
  const caption=document.getElementById('filmCaption'), bars=document.getElementById('filmBars');
  const size=renderer.getDrawingBufferSize(new T.Vector2());
  const hdr=renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
  const rt=new T.WebGLRenderTarget(size.x,size.y,{depthBuffer:true,type:hdr?T.HalfFloatType:T.UnsignedByteType});
  const history=new T.WebGLRenderTarget(size.x,size.y,{depthBuffer:false,type:hdr?T.HalfFloatType:T.UnsignedByteType});
  const postScene=new T.Scene(), postCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const u={image:{value:rt.texture},prev:{value:history.texture},clock:{value:0},strength:{value:0},red:{value:0},gold:{value:0},mode:{value:0},aspect:{value:size.x/size.y},historyOn:{value:0},hdr:{value:hdr?1:0}};
  const shader=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:`varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
    uniform sampler2D image,prev; uniform float clock,strength,red,gold,mode,aspect,historyOn,hdr; varying vec2 vUv;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){vec2 uv=vUv;vec2 p=uv-.5;float r=dot(p,p);float g=hash(vec2(floor(uv.y*38.),floor(clock*12.)))-.5;
    uv+=p*r*strength*.23;uv.x+=g*strength*.065*step(.5,mode);uv=clamp(uv,.002,.998);
    vec2 d=vec2(.005,.002)*strength;vec3 c=vec3(texture2D(image,uv+d).r,texture2D(image,uv).g,texture2D(image,uv-d).b);
    c=mix(c,(texture2D(image,uv+d*3.).rgb+texture2D(image,uv-d*3.).rgb)*.5,strength*.27);
    c=mix(c,texture2D(prev,clamp(uv+d*2.,.002,.998)).rgb,strength*.24*historyOn);
    if(hdr>.5){c*=1.15;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}c*=vec3(.91,1.01,1.06);c=mix(c,vec3(dot(c,vec3(.299,.587,.114))),.10);
    c+=vec3(.19,.018,.025)*red*(.3+r);c+=vec3(.16,.10,.025)*gold;
    c*=1.-smoothstep(.14,.52,r)*.39; c+=(hash(gl_FragCoord.xy+floor(clock*8.))-.5)*.025;
    gl_FragColor=vec4(max(c,0.),1.);
    #include <colorspace_fragment>
    }`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader);quad.frustumCulled=false;postScene.add(quad);
  const copyScene=new T.Scene();const copyMat=new T.MeshBasicMaterial({map:rt.texture,depthTest:false,depthWrite:false,toneMapped:false});const copyQuad=new T.Mesh(new T.PlaneGeometry(2,2),copyMat);copyQuad.frustumCulled=false;copyScene.add(copyQuad);
  let lastKind=-1, active=null, ending=null, historyReady=false;
  scene.add(camera);
  // 鬼影是實體 3D 模型，使用不同材質、頭髮、眼窩、衣服與關節。
  const ghosts=[];
  function createApparition(kind){
    const root=new T.Group();camera.add(root);root.visible=false;
    const skin=new T.MeshStandardMaterial({color:kind===2?0x7c8e8c:0xc6ccc0,roughness:.8,emissive:0x242b2a,emissiveIntensity:.28});
    const hair=new T.MeshStandardMaterial({color:0x101014,roughness:.68});const dark=new T.MeshStandardMaterial({color:0x18181d,roughness:.9});
    const cloth=new T.MeshStandardMaterial({color:kind===2?0x243337:0xa7b2a8,roughness:.95});const eye=new T.MeshBasicMaterial({color:kind===2?0xd2f0e8:0xc6b7a0});
    const mesh=(parent,geo,mat,x,y,z)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;};
    const head=new T.Group();root.add(head);head.position.y=.52;
    mesh(head,new T.SphereGeometry(.29,32,24),skin,0,0,0).scale.set(.83,1.28,.9);
    mesh(head,new T.SphereGeometry(.25,24,16),hair,0,.12,-.07).scale.set(1,1.03,.94);
    for(const side of [-1,1]){mesh(head,new T.SphereGeometry(.075,16,12),dark,side*.105,.035,.22).scale.set(1,.74,.45);mesh(head,new T.SphereGeometry(.025,12,8),eye,side*.105,.035,.25);mesh(head,new T.SphereGeometry(.012,10,8),dark,side*.105,.035,.27);}
    mesh(head,new T.SphereGeometry(.055,12,8),skin,0,-.055,.24).scale.set(.62,1.1,1);
    mesh(head,new T.SphereGeometry(.082,16,10),dark,0,-.17,.215).scale.set(1,kind===2?1.05:.35,.35);
    if(kind===1){mesh(head,new T.BoxGeometry(.43,.13,.28),cloth,0,.31,0);const cross=new T.MeshBasicMaterial({color:0x963c3c});mesh(head,new T.BoxGeometry(.025,.085,.012),cross,0,.31,.15);mesh(head,new T.BoxGeometry(.085,.025,.012),cross,0,.31,.156);}
    else for(let i=0;i<25;i++){const a=i/25*Math.PI*2;const front=Math.cos(a)>.35;const len=front?.52:.91;const strand=mesh(head,new T.CylinderGeometry(.035,.014,len,7),hair,Math.sin(a)*.23,.14-len*.43,Math.cos(a)*.22);strand.rotation.z=Math.sin(a)*.14;if(front&&i<6)strand.position.x-=.045;}
    mesh(root,new T.CylinderGeometry(.095,.13,.24,14),skin,0,.16,0);mesh(root,new T.CylinderGeometry(.22,.36,.84,20),cloth,0,-.4,0);
    const arms=[];for(const s of [-1,1]){const a=new T.Group();root.add(a);a.position.set(s*.25,-.12,0);mesh(a,new T.CapsuleGeometry(.075,.29,5,10),cloth,0,-.15,0);mesh(a,new T.CapsuleGeometry(.055,.26,5,10),skin,0,-.46,.04);a.rotation.x=-.6;arms.push(a);}
    const light=new T.PointLight(0xb5d4e1,1.5,4,2);light.position.set(.1,.6,1.2);root.add(light);
    return {root,head,arms};
  }
  for(let i=0;i<3;i++)ghosts.push(createApparition(i));
  const shadow=new T.Group(), shadowMat=new T.MeshBasicMaterial({color:0x101519,transparent:true,opacity:.55,depthWrite:false});
  const silhouette=(geo,y)=>{const m=new T.Mesh(geo,shadowMat);m.position.y=y;shadow.add(m);};
  silhouette(new T.SphereGeometry(.19,12,10),1.72);silhouette(new T.CylinderGeometry(.18,.32,1.38,10),.91);scene.add(shadow);shadow.visible=false;
  // 空氣中的灰塵：點粒子，單一 draw call。
  const dustGeo=new T.BufferGeometry(), dust=new Float32Array(180*3);
  for(let i=0;i<dust.length;i+=3){dust[i]=Math.random()*30-15;dust[i+1]=Math.random()*3+.15;dust[i+2]=Math.random()*8-4;}
  dustGeo.setAttribute('position',new T.BufferAttribute(dust,3));const dustObj=new T.Points(dustGeo,new T.PointsMaterial({color:0xa6c7bc,size:.035,transparent:true,opacity:.35,depthWrite:false}));scene.add(dustObj);
  // 合成音效，所有聲音共用 master，可即時靜音。
  let audio=null,master=null,ambience=null,noiseBuffer=null,lastStep=-10,lastBeat=-10,lastWhisper=0;
  function initAudio(){try{if(!audio){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio=new AC();master=audio.createGain();master.gain.value=settings.sound?.5:0;master.connect(audio.destination);ambience=audio.createGain();ambience.gain.value=.0001;ambience.connect(master);const osc=audio.createOscillator();osc.type='sine';osc.frequency.value=48;osc.connect(ambience);osc.start();noiseBuffer=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);const a=noiseBuffer.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;}audio.resume().catch(()=>{});}catch(e){console.warn('Audio unavailable',e);}}
  function tone(f,to,dur,vol=.1,type='sine',delay=0){if(!audio||!settings.sound)return;const n=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(Math.max(1,to),n+dur);g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(vol,n+Math.min(.035,dur*.25));g.gain.exponentialRampToValueAtTime(.0001,n+dur);o.connect(g);g.connect(master);o.start(n);o.stop(n+dur+.02);}
  function noise(dur,vol,freq,type='lowpass'){if(!audio||!settings.sound)return;const n=audio.currentTime,s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();s.buffer=noiseBuffer;s.loop=true;f.type=type;f.frequency.value=freq;g.gain.setValueAtTime(vol,n);g.gain.exponentialRampToValueAtTime(.0001,n+dur);s.connect(f);f.connect(g);g.connect(master);s.start(n);s.stop(n+dur);}
  function setSound(on){settings.sound=on;if(master)master.gain.setTargetAtTime(on?.5:0,audio.currentTime,.03);}
  function sound(type){if(type==='correct'||type==='finish'){[392,494,587,784].forEach((f,i)=>tone(f,f,.55,.07,'sine',i*.12));}else if(type==='wrong'){tone(105,35,.75,.12,'triangle');if(settings.scare){noise(.65,.16,1600,'bandpass');tone(620,1250,.43,.08,'sawtooth');tone(930,330,.6,.06,'triangle',.06);}}else if(type==='start'){if(ambience)ambience.gain.setTargetAtTime(.035,audio.currentTime,.2);tone(100,38,1.1,.09,'triangle');}}
  function startEffect(correct,t,stage){let kind=Math.floor(Math.random()*4);if(kind===lastKind)kind=(kind+1+Math.floor(Math.random()*3))%4;lastKind=kind;active={correct,start:t,stage,kind};sound(correct?'correct':'wrong');if(!correct&&settings.motion===2&&settings.scare&&navigator.vibrate)navigator.vibrate(100);}
  function endEffect(){active=null;ghosts.forEach(g=>g.root.visible=false);}
  function startEnding(t){ending={start:t};sound('finish');if(ambience)ambience.gain.setTargetAtTime(.0001,audio.currentTime,.4);}
  function update(t,dt,level,moving,running,cinematic,started){
    u.clock.value=t;u.strength.value=0;u.red.value=0;u.gold.value=0;u.mode.value=0;ghosts.forEach(g=>g.root.visible=false);
    let text='';bars.hidden=!(cinematic&&started);if(started&&!ending){if(moving&&t-lastStep>(running?.28:.46)){lastStep=t;noise(.12,.075,380);tone(80,45,.11,.045);}if(t-lastBeat>Math.max(.64,1.45-level*.12)){lastBeat=t;tone(65,35,.14,.065);tone(60,33,.12,.045,'sine',.19);}if(t-lastWhisper>13){lastWhisper=t;if(settings.scare)noise(.8,.025,750,'bandpass');}}
    shadow.visible=!!(started&&!ending&&!active&&settings.scare&&level>0&&t%19>15.5&&t%19<17.2);if(shadow.visible){const px=world.player.root.position.x;const cx=px<-5?-10:px<5?0:10;shadow.position.set(cx+(px>cx?-3.2:3.2),.05,-3.25);shadowMat.opacity=.4*Math.sin((t%19-15.5)/1.7*Math.PI);}
    if(settings.motion!==0){dustObj.rotation.y=Math.sin(t*.08)*.03;dustObj.position.y=Math.sin(t*.4)*.12;}
    if(active){const e=t-active.start, fade=Math.max(0,1-e/3);if(active.correct){u.gold.value=fade*.55;text='封印解除 · '+(active.stage+1);}
      else {const strength=settings.motion===2?1:settings.motion===1?.42:0;u.strength.value=strength*fade;u.red.value=.75*fade;u.mode.value=active.kind===3?1:0;text=settings.scare?['不要回頭','她就在你身後','病棟沒有出口','訊號中斷'][active.kind]:'答錯了 · 可以重新挑戰';
      if(settings.scare&&active.kind!==3&&e>.25&&e<1.75){const g=ghosts[active.kind];g.root.visible=true;const a=T.MathUtils.smoothstep(e,.25,.95);g.root.position.set((active.kind-1)*.12, -.12,-(2.9-1.45*a));g.head.rotation.z=settings.motion?Math.sin(e*4)*.13:0;g.arms.forEach((arm,i)=>arm.rotation.x=-.65-a*.6);}}
    }
    if(ending){const e=t-ending.start;u.gold.value=Math.min(.8,e*.16);bars.hidden=false;text=e<2?'所有封印已解除。':e<4?'天亮了。': '你終於走出了午夜病棟。';}
    caption.textContent=text;caption.hidden=!text;
  }
  function applyCamera(t){if(!active||active.correct||!settings.motion)return;const e=t-active.start,a=Math.max(0,1-e/3)*(settings.motion===2?1:.35);camera.translateX(Math.sin(e*32)*.28*a);camera.translateY(Math.cos(e*27)*.19*a);camera.translateZ(-Math.sin(e*6)*.5*a);camera.rotateZ(Math.sin(e*15)*.14*a);camera.rotateY(Math.sin(e*18)*.055*a);}
  function render(){if(!settings.post){renderer.setRenderTarget(null);renderer.render(scene,camera);historyReady=false;return;}renderer.setRenderTarget(rt);renderer.render(scene,camera);u.historyOn.value=historyReady?1:0;renderer.setRenderTarget(null);renderer.render(postScene,postCam);renderer.setRenderTarget(history);renderer.render(copyScene,postCam);renderer.setRenderTarget(null);historyReady=true;}
  function resize(){const s=renderer.getDrawingBufferSize(new T.Vector2());rt.setSize(s.x,s.y);history.setSize(s.x,s.y);u.aspect.value=s.x/s.y;historyReady=false;}
  return {settings,initAudio,setSound,sound,startEffect,endEffect,startEnding,update,applyCamera,render,resize};
}
