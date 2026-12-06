(() => {
  'use strict';
  const T=THREE, art=FrostArt, $=s=>document.querySelector(s);
  const canvas=$('#sky'), status=$('#status');
  let renderer;
  try { renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'}); }
  catch {status.textContent='需要 WebGL 2。请启用浏览器硬件加速后刷新。';return;}
  // 24° 光轴配合竖向移轴，保留树脚近大远小的透视，并为上方标题留白。
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1,.15,105);
  const orbitTarget=new T.Vector3(0,1.5104,0), orbitDistance=15.1569;
  let portraitFit=1;
  const tree=new T.Group(), crown=art.star(),frost=art.treeLayer(false),orbs=art.treeLayer(true);
  tree.add(frost,orbs,art.frostMist(),art.spiralGroup()); scene.add(art.snow(),art.ground(),tree,crown.group);
  const cards=[],textures=[], prints=[];
  const mounts=[
    [-1.43,4.76,-.24,-.24], [.81,5.49,-.29,1.35],[-.56,5.81,.14,.32],
    [.21,3.80,.98,-.31],[-1.54,2.81,1.12,.29],[1.48,3.06,.33,1.27],
    [1.88,.94,.90,-.60],[-1.19,1.16,1.34,-.36],[.93,1.93,-.76,.19],[-.46,.57,-1.85,-.61]
  ];
  const cardPlane=new T.PlaneGeometry(1,1);
  for(let i=0;i<mounts.length;i++){
    const print=art.winterPrint(i);prints.push(print);
    const tex=new T.CanvasTexture(print);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);
    const card=new T.Mesh(cardPlane,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,toneMapped:false}));
    const [x,y,z,a]=mounts[i];card.position.set(x*1.11,y,z*1.11);card.rotation.set(-.09,a,i%3*.08-.08);
    card.scale.set(.15,.15*print.height/print.width,1);card.userData.index=i;
    card.userData.home=card.position.clone();card.renderOrder=2;cards.push(card);tree.add(card);
  }
  const modes=[...document.querySelectorAll('[data-mode]')], viewer=$('#viewer'), large=$('#close-photo'),photo=large.querySelector('img');
  let mode='TREE', activeCard=0, lastMode='TREE', transition=0, statusTimer;
  let yaw=0,pitch=T.MathUtils.degToRad(24),zoom=1,zoomTarget=1,angularV=0,tiltV=0,resume=0;
  const contacts=new Map();
  let pinchDistance=0,pinchZoom=1;
  let spread=0,t=0,previous=performance.now(),frameScale=1;
  let quality=1, slowTime=0;
  let importRequest=0;
  function renderStatus(){status.textContent='Mode: '+mode;}
  function note(message){clearTimeout(statusTimer);status.textContent=message;statusTimer=setTimeout(renderStatus,3000);}
  function modeUI(next){mode=next;modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));clearTimeout(statusTimer);renderStatus();}
  function resize(){
    const w=innerWidth,h=innerHeight,aspect=w/h;
    // 竖屏适当放宽取景，保留两侧控件空间。
    portraitFit=Math.min(1,aspect/.64);
    camera.setViewOffset(w,h,0,-.23781*h*portraitFit,w,h);
    camera.zoom=zoom*portraitFit;
    renderer.setPixelRatio(Math.max(.70,Math.min(devicePixelRatio,2)*quality));renderer.setSize(w,h,false);frameScale=h/900*renderer.getPixelRatio();
    camera.updateProjectionMatrix();art.shared.uScale.value=frameScale;
  }
  function aim(){
    camera.position.set(orbitDistance*Math.sin(yaw)*Math.cos(pitch),orbitTarget.y+orbitDistance*Math.sin(pitch),orbitDistance*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(orbitTarget);camera.zoom=zoom*portraitFit;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  resize();aim();window.addEventListener('resize',resize);
  const ray=new T.Raycaster(),ndc=new T.Vector2();
  function pickCard(x,y){
    ndc.set(x/innerWidth*2-1,1-y/innerHeight*2);ray.setFromCamera(ndc,camera);
    return ray.intersectObjects(cards,false)[0]?.object;
  }
  function projected(card){tree.updateMatrixWorld(true);const p=card.getWorldPosition(new T.Vector3()).project(camera);
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];}
  function originTransform(card){
    const [x,y]=projected(card);return 'translate('+(x-innerWidth/2)+'px,'+(y-innerHeight/2)+'px) scale(.035)';
  }
  let opener=null,closing=false;
  function openPhoto(i){
    if(mode==='PHOTO')return;
    lastMode=mode;activeCard=i;opener=document.activeElement;modeUI('PHOTO');
    const ticket=++transition;closing=false;photo.src=prints[i].toDataURL('image/jpeg',.92);
    viewer.hidden=false;viewer.style.background='transparent';large.style.transition='none';large.style.transform=originTransform(cards[i]);
    large.focus({preventScroll:true});
    requestAnimationFrame(()=>requestAnimationFrame(()=>{if(ticket!==transition)return;
      viewer.style.background='';large.style.transition='transform .52s cubic-bezier(.2,.75,.2,1)';large.style.transform='none';}));
  }
  function closePhoto(next=lastMode){
    if(mode!=='PHOTO'||closing)return;
    closing=true;const ticket=++transition;viewer.style.background='transparent';large.style.transform=originTransform(cards[activeCard]);
    setTimeout(()=>{if(ticket!==transition)return;viewer.hidden=true;closing=false;modeUI(next);resume=.4;
      if(opener instanceof HTMLElement)opener.focus({preventScroll:true});
    },460);
  }
  viewer.addEventListener('click',()=>closePhoto());
  window.addEventListener('keydown',e=>{if(e.key==='Escape')closePhoto();if(e.key==='Tab'&&mode==='PHOTO'){e.preventDefault();large.focus();}});
  for(const b of modes)b.onclick=()=>{const n=b.dataset.mode;
    if(n==='PHOTO')openPhoto(activeCard);else if(mode==='PHOTO')closePhoto(n);else modeUI(n);};
  function distanceBetweenContacts(){
    const [a,b]=contacts.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||contacts.size>=2)return;
    contacts.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false,last:performance.now()});
    angularV=tiltV=0;canvas.setPointerCapture(e.pointerId);
    if(contacts.size===2){
      pinchDistance=Math.max(1,distanceBetweenContacts());pinchZoom=zoomTarget;
      for(const touch of contacts.values())touch.moved=true;
    }
  });
  canvas.addEventListener('pointermove',e=>{
    const touch=contacts.get(e.pointerId);if(!touch)return;
    const dx=e.clientX-touch.x,dy=e.clientY-touch.y,now=performance.now();
    touch.x=e.clientX;touch.y=e.clientY;
    if(contacts.size===2){
      zoomTarget=T.MathUtils.clamp(pinchZoom*distanceBetweenContacts()/pinchDistance,.78,1.5);
    }else{
      touch.moved ||= Math.hypot(touch.x-touch.sx,touch.y-touch.sy)>4;
      if(touch.moved){
        yaw-=dx*.005;pitch=T.MathUtils.clamp(pitch+dy*.0023,.14,.62);
        const dt=Math.max(.012,(now-touch.last)/1000);
        angularV=T.MathUtils.clamp(-dx*.005/dt,-1.8,1.8);tiltV=T.MathUtils.clamp(dy*.0023/dt,-.55,.55);
      }
    }
    touch.last=now;
  });
  function release(e){
    const touch=contacts.get(e.pointerId);if(!touch)return;
    contacts.delete(e.pointerId);
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    resume=.85;
    if(contacts.size){
      const remaining=contacts.values().next().value;
      remaining.sx=remaining.x;remaining.sy=remaining.y;remaining.last=performance.now();
      angularV=tiltV=0;return;
    }
    if(performance.now()-touch.last>80)angularV=tiltV=0;
    if(!touch.moved&&e.type==='pointerup'){
      const card=pickCard(e.clientX,e.clientY);if(card)openPhoto(card.userData.index);
    }
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoomTarget=T.MathUtils.clamp(zoomTarget*Math.exp(-e.deltaY*.0008),.78,1.5);},{passive:false});
  $('#folder').onclick=()=>('webkitdirectory' in $('#directory')?$('#directory'):$('#files')).click();
  $('#upload').onclick=()=>$('#files').click();
  async function decode(file){
    const url=URL.createObjectURL(file),img=new Image();
    try{img.src=url;await img.decode();const k=Math.min(1,1200/Math.max(img.width,img.height));
      const can=document.createElement('canvas');can.width=Math.max(1,Math.round(img.width*k));can.height=Math.max(1,Math.round(img.height*k));
      const ctx=can.getContext('2d');ctx.fillStyle='#e6e7df';ctx.fillRect(0,0,can.width,can.height);
      const b=Math.min(can.width,can.height)*.014;ctx.drawImage(img,b,b,can.width-2*b,can.height-2*b);
      return can;
    }finally{URL.revokeObjectURL(url);}
  }
  for(const input of [$('#files'),$('#directory')])input.onchange=async()=>{
    const batch=++importRequest,list=[...input.files].filter(f=>f.type.startsWith('image/')||/\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(f.name));
    input.value='';const gallery=[];
    for(const f of list){if(batch!==importRequest)return;try{gallery.push(await decode(f));}catch{/* 跳过浏览器无法解码的图片。 */}if(gallery.length===cards.length)break;}
    if(batch!==importRequest)return;
    if(!gallery.length){note('未找到可读的图片');return;}
    cards.forEach((card,i)=>{const print=gallery[i%gallery.length];prints[i]=print;
      textures[i].image=print;textures[i].needsUpdate=true;
      const ratio=print.height/print.width;card.scale.set(.16/Math.max(1,ratio),.16*Math.min(1,ratio),1);});
    activeCard=0;note('已载入 '+gallery.length+' 张照片');
  };
  function setupMusic(){
    const audio=$('#bgm'), button=$('#music'), hint=$('#music-hint');
    const wakeEvents=new AbortController();
    const targetVolume=.60;
    let wakeFinished=false, requested=false, resumeOnShow=false;
    let bridgeInvoked=false, bridgeRetry=false, readinessRetryUsed=false;
    let revision=0, frame=0, timer=0, mediaTick=null;
    let volumeWritable=true;
    function writeVolume(value){
      if(!volumeWritable)return false;
      try{
        audio.volume=value;
        volumeWritable=Math.abs(audio.volume-value)<.001;
      }catch{volumeWritable=false;}
      return volumeWritable;
    }
    writeVolume(0);

    function showPlayback(on){
      button.setAttribute('aria-pressed',String(on));
      button.textContent=on?'♪ MUSIC ON':'♪ MUSIC OFF';
      button.title=on?'暂停背景音乐（M）':'播放背景音乐（M）';
      button.setAttribute('aria-label',button.title);
    }
    function cancelFade(){
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if(mediaTick)audio.removeEventListener('timeupdate',mediaTick);
      mediaTick=null;
    }
    function fadeTo(end,duration,done){
      const initial=audio.volume, start=performance.now();
      function step(){
        const progress=Math.min(1,(performance.now()-start)/duration);
        const smooth=progress*progress*(3-2*progress);
        if(!writeVolume(initial+(end-initial)*smooth)){cancelFade();done?.();return;}
        if(progress===1){cancelFade();done?.();return;}
        // 后台标签页可能挂起动画帧，仍需完成淡出并暂停。
        if(document.hidden){
          // 媒体时钟仍会走动，可在后台计时器被限速时继续推进音量。
          clearTimeout(timer);
          timer=setTimeout(step,25);
          if(!mediaTick){mediaTick=step;audio.addEventListener('timeupdate',mediaTick);}
        }else{
          if(mediaTick)cancelFade();
          frame=requestAnimationFrame(step);
        }
      }
      step();
    }
    async function setPlayback(on,announce=false){
      if(on&&requested)return; // 等待同一个 play()，避免重复启动和叠加淡入。
      const ticket=++revision;
      cancelFade();
      requested=on;
      if(!on){
        showPlayback(false);
        if(volumeWritable&&!audio.paused&&audio.volume>0)fadeTo(0,350,()=>audio.pause());
        else {audio.pause();writeVolume(0);}
        if(announce)note('背景音乐已关闭');
        return;
      }
      try{
        if(audio.error)throw audio.error;
        if(audio.paused)writeVolume(.008);
        await audio.play();
        if(ticket!==revision)return;
        finishWake();
        showPlayback(true);
        if(volumeWritable)fadeTo(targetVolume,600);
        if(announce)note('背景音乐已开启');
      }catch(error){
        if(ticket!==revision)return;
        requested=false;
        showPlayback(false);
        if(error.name==='NotAllowedError'){
          if(!wakeFinished)showHint(true);
          else if(announce)note('请再次点击音乐按钮开始播放');
          if(bridgeRetry){bridgeRetry=false;tryAutoPlay();}
        }else if(!wakeFinished&&!audio.error&&!readinessRetryUsed&&
                 (error.name==='AbortError'||audio.readyState<audio.HAVE_FUTURE_DATA)){
          // 解码时序与权限拒绝分开处理。仅就绪补试一次，之后仍可由真实交互唤醒。
          readinessRetryUsed=true;
          if(audio.readyState>=audio.HAVE_FUTURE_DATA)tryAutoPlay();
          else audio.addEventListener('canplay',tryAutoPlay,{once:true,signal:wakeEvents.signal});
        }else if(announce)note('音乐无法播放，请检查 audio/bgm.mp3');
      }
    }
    function showHint(visible){
      button.classList.toggle('needs-tap',visible);
      hint.setAttribute('aria-hidden',String(!visible));
      if(visible)button.setAttribute('aria-describedby','music-hint');
      else button.removeAttribute('aria-describedby');
    }
    function finishWake(){
      wakeFinished=true;bridgeRetry=false;
      wakeEvents.abort();
      showHint(false);
    }
    function tryAutoPlay(){
      if(!wakeFinished&&!document.hidden&&!audio.error)setPlayback(true);
    }
    function wake(event){
      if(wakeFinished||!event.isTrusted||document.hidden||button.contains(event.target))return;
      if('button' in event&&event.button>0)return;
      const el=event.target;
      if(el.isContentEditable||el.closest?.('input,textarea,select'))return;
      // 直接沿可信事件的调用栈进入 play()；进行中的请求由 setPlayback 锁住。
      // 一旦按下阶段已拒绝，抬指和 click 均可用各自的用户激活再次尝试。
      tryAutoPlay();
    }
    function toggle(){
      const wasPlaying=button.getAttribute('aria-pressed')==='true';
      finishWake();
      resumeOnShow=false;
      setPlayback(!wasPlaying,true);
    }
    const listen={capture:true,passive:true,signal:wakeEvents.signal};
    for(const type of ['pointerdown','mousedown','touchstart','pointerup','mouseup','touchend','click','wheel']){
      document.addEventListener(type,wake,listen);
    }
    function wakeFromWeChat(){
      const bridge=window.WeixinJSBridge;
      if(bridgeInvoked||wakeFinished||typeof bridge?.invoke!=='function')return;
      bridgeInvoked=true;
      try{
        bridge.invoke('getNetworkType',{},()=>{
          if(requested&&!wakeFinished)bridgeRetry=true;
          else tryAutoPlay();
        });
      }catch{tryAutoPlay();}
    }
    document.addEventListener('WeixinJSBridgeReady',wakeFromWeChat,{signal:wakeEvents.signal});
    button.addEventListener('click',toggle);
    document.addEventListener('keydown',event=>{
      const el=event.target;
      if(!event.isTrusted||event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||
          el.isContentEditable||el.closest?.('input,textarea,select'))return;
      if(event.key.toLowerCase()==='m'){event.preventDefault();toggle();return;}
      if(['Shift','Control','Alt','Meta','AltGraph','CapsLock','NumLock','ScrollLock','Fn','FnLock','Symbol','SymbolLock'].includes(event.key))return;
      wake(event);
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){
        resumeOnShow=requested&&button.getAttribute('aria-pressed')==='true';
        setPlayback(false);
      }else if(resumeOnShow){
        resumeOnShow=false;
        setPlayback(true);
      }else tryAutoPlay();
    });
    audio.addEventListener('error',()=>{
      // 预加载失败保持待播放；用户按音乐键时显示具体修复提示。
      if(button.getAttribute('aria-pressed')==='true')setPlayback(false);
    });
    // defer 脚本和单文件内联脚本都在 audio 节点就绪后运行。
    tryAutoPlay();
    wakeFromWeChat();
  }
  setupMusic();
  function animate(now){
    const elapsed=Math.max(0,(now-previous)/1000);
    // 连续慢帧再降低像素开销，避免切回标签页时误判。
    if(!document.hidden&&elapsed<.25){
      slowTime=elapsed>.027?slowTime+elapsed:Math.max(0,slowTime-2*elapsed);
      if(slowTime>2.5&&quality>.72){quality=Math.max(.72,quality*.84);slowTime=0;resize();}
    }
    const dt=Math.min(.1,elapsed);previous=now;t+=dt;resume=Math.max(0,resume-dt);
    if(!contacts.size&&mode!=='PHOTO'){
      yaw+=angularV*dt;pitch=T.MathUtils.clamp(pitch+tiltV*dt,.14,.62);
      angularV*=Math.exp(-7*dt);tiltV*=Math.exp(-7*dt);
      if(!resume)tree.rotation.y+=dt*.103;
    }
    zoom+= (zoomTarget-zoom)*(1-Math.exp(-10*dt));aim();
    const goal=(mode==='PHOTO'?lastMode:mode)==='SCATTER'?1:0;
    spread+=(goal-spread)*(1-Math.exp(-3.5*dt));art.shared.uSpread.value=spread;art.shared.uTime.value=t;
    cards.forEach(c=>{const p=c.userData.home;c.position.set(p.x*(1+1.25*spread),p.y+.55*spread*Math.sin(c.userData.index),p.z*(1+spread));});
    crown.rig.rotation.y=t*.215;crown.group.scale.setScalar(1-spread*.97);
    art.shared.uScale.value=frameScale*zoom*portraitFit;
    renderer.render(scene,camera);requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
})();
