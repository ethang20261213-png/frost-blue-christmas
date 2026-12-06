// 固定随机种子使默认构图可重复，也便于与参考图对照。
window.FrostArt = (() => {
  const T = THREE, tau = 2 * Math.PI;
  let seed = 918746;
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const between = (a,b) => a + (b-a)*random();
  const pick = a => a[Math.floor(random()*a.length)];
  const pos = (r,a,y) => [r*Math.cos(a),y,r*Math.sin(a)];
  const palette = [[.92,.99,1],[.78,.93,.94],[.66,.83,.96],[.48,.66,.83],[.86,.88,1],[.66,.91,.87]];
  const height = 6.75, radius = 2.45;
  const groundRadius = 11.86;
  const lightMobile=matchMedia('(pointer: coarse)').matches && Math.min(innerWidth,innerHeight)<=600;
  const shared = {uTime:{value:0},uScale:{value:1},uSpread:{value:0}};
  const uniforms = extra => ({...shared,...extra});
  const commonVertex = `
    attribute vec3 tint; attribute float grain; attribute float phase; attribute vec3 cloud;
    uniform float uTime,uScale,uSpread;
    varying vec3 vTint; varying float vAlpha;`;
  function points(count, factory, movement, fragment, order, vertexHelpers='', keepDetail=false) {
    const p=[],c=[],s=[],f=[],d=[];
    const reduced=lightMobile && !keepDetail;
    const drawCount=reduced?Math.round(count*.52):count;
    for(let i=0;i<drawCount;i++){
      // 对预采样的多条光丝也均匀取点，保留每条曲线的头尾布局。
      const item=factory(Math.floor(i*count/drawCount));
      p.push(...item.p); c.push(...item.color); s.push(item.size*(reduced?1.15:1)); f.push(between(0,tau));
      d.push(...(item.dest || [0,0,0]));
    }
    const geometry=new T.BufferGeometry();
    for(const [name,values,stride] of [['position',p,3],['tint',c,3],['grain',s,1],['phase',f,1],['cloud',d,3]])
      geometry.setAttribute(name,new T.Float32BufferAttribute(values,stride));
    const material=new T.ShaderMaterial({uniforms:uniforms({}),transparent:true,depthWrite:false,
      vertexShader:commonVertex+vertexHelpers+`void main(){vec3 p=position;vTint=tint;vAlpha=1.;float size=grain;`+movement+`
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=max(1.,size*uScale*clamp(15.2/gl_Position.w,.48,1.83));}`,
      fragmentShader:`precision highp float; varying vec3 vTint;varying float vAlpha;
      void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;`+fragment+`}`});
    const result=new T.Points(geometry,material);result.renderOrder=order;result.frustumCulled=false;return result;
  }
  const puff='float a=1.-smoothstep(.48,1.,r);gl_FragColor=vec4(vTint,a*vAlpha);';
  // 只调制采样概率，不把点的位置吸附到螺旋上。整个树冠共享连续的外包络。
  function treeLayer(orbs){
    const count=orbs?2520:45000;
    const layer=points(count,()=>{
      let t,a,density;
      do {
        t=!orbs && random()<.31 ? .69*Math.pow(random(),.68) : Math.pow(random(),orbs?.48:.69);
        a=between(0,tau);
        const drift=.11*Math.sin(3*a+13*t)+.07*Math.sin(5*a-18*t);
        const wave=Math.cos(tau*(9.3*t+a/tau+drift));
        const lace=Math.cos(tau*14.8*t+1.7*a+.9*Math.sin(a+19*t));
        density=.66+.23*wave+.10*lace;
      } while(random()>density);
      const foot=orbs && random()<.21;
      const lower=T.MathUtils.smoothstep(t,.63,.99);
      const shell=T.MathUtils.lerp(.60+.40*Math.pow(random(),.35),Math.sqrt(random()),lower*.69);
      const cap=.052*(1-T.MathUtils.smoothstep(t,0,.08))*Math.sqrt(t/.012)/(1+t/.012);
      let rr=(radius*t+cap)*shell+between(-.025,.025)*t;
      let y=height*(1-t);
      // 树底逐渐变成落在内环附近的冰屑，每颗的落点高度各异。
      if(t>.77){
        const hem=T.MathUtils.smoothstep(t,.77,1);
        rr+=hem*between(-.19,.21);
        y+=hem*between(-.16,.32);
      }
      if(foot){
        rr=.35+2.24*Math.sqrt(random());
        y=.025+.56*random()**1.7;
      }
      y=Math.max(.012,y);
      const frost=pick(palette),sr=between(1,6.5),ang=between(0,tau);
      const grain=between(1.02,2.78)*(.64+.36*T.MathUtils.smoothstep(t,.018,.19));
      const pearl=(3.1+7.8*Math.pow(random(),2.5))*(.38+.62*T.MathUtils.smoothstep(t,.06,.38));
      return {p:pos(rr,a,y),dest:pos(sr,ang,between(-.4,8.3)),
        color:orbs?pick([[1,.99,.91],[.85,1,.98],[.90,.94,1],[1,1,1]]):frost,
        size:orbs?pearl:grain};
    },`
      float level=clamp(1.-p.y/6.75,0.,1.);
      float a=atan(p.z,p.x);
      float wave=cos(58.4*level+a+.61*sin(3.*a+13.*level));
      float lace=cos(93.*level+1.7*a+.85*sin(a+19.*level));
      p=mix(p,cloud,uSpread);float spin=sin(uSpread*3.14159)*.58;
      p.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p.xz;
      // 仅在树脚正中的小范围压低亮度，前排冰晶仍然可见。
      vec4 base=modelViewMatrix*vec4(0.,0.,0.,1.);
      vec4 view=modelViewMatrix*vec4(p,1.);
      vec2 eye=(view.xy*(base.z/view.z)-base.xy)/vec2(.44,.22);
      float eyeLight=1.-.39*exp(-dot(eye,eye))*(1.-uSpread);
      float front=smoothstep(-1.65,1.6,(modelViewMatrix*vec4(p.x,0.,p.z,0.)).z);
      float shimmer=.92+.08*sin(phase*4.+uTime*(.65+.13*phase));
      vAlpha=eyeLight*(.64+.34*front)*(.96+.14*wave+.05*lace)*shimmer;
      vAlpha*=mix(.66,1.,smoothstep(.012,.17,level))*mix(1.,.89,smoothstep(.78,1.,level));
      vTint=mix(vTint,vec3(.94,1.,.95),.49*(1.-level)+.10*front);
      float upper=1.-smoothstep(.22,.72,level);
      vTint.g*=1.015+.015*upper;
      vTint=min(vec3(1.),vTint*(1.+.02*upper));
      size*=.94+.10*front;
    `,orbs?`
      float core=1.-smoothstep(.19,.67,r);
      float mist=exp(-3.9*r*r)*(1.-smoothstep(.72,1.,r));
      gl_FragColor=vec4(mix(vTint,vec3(1.),core*.76),vAlpha*(1.02*core+.34*mist));`:puff,orbs?5:4);
    if(orbs)layer.material.blending=T.AdditiveBlending;
    return layer;
  }

  // 低亮度的柔光散粒只填充冰晶之间的冷色反射，不覆盖锐利的微粒核心。
  function frostMist(){
    const mist=points(4200,()=>{
      const t=.016+.94*Math.pow(random(),1.40),a=between(0,tau);
      const r=radius*t*(.24+.70*Math.sqrt(random()));
      return {p:pos(r,a,height*(1-t)),color:pick([[.68,.96,.90],[.77,.95,1.],[.78,.88,.90]]),
        size:between(6,15)*(.65+.35*T.MathUtils.smoothstep(t,.03,.22))};
    },`
      float depth=clamp(1.-p.y/6.75,0.,1.);
      vAlpha=mix(.16,.017,smoothstep(.25,.92,depth))*smoothstep(.008,.148,depth)*(1.-uSpread);
    `,'gl_FragColor=vec4(vTint,vAlpha*exp(-3.6*r*r)*(1.-smoothstep(.7,1.,r)));',3);
    mist.material.blending=T.AdditiveBlending;return mist;
  }

  function spiralGroup(){
    const group=new T.Group(),dust=[];
    const wireVertex=`
      varying float face;
      void main(){
        face=(modelViewMatrix*vec4(position.x,0.,position.z,0.)).z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`;
    for(let strand=0;strand<3;strand++){
      const knots=[];
      for(let i=0;i<=190;i++){
        const t=.055+.945*i/190;
        const a=2.30-(2.46+.09*strand)*t*tau+strand*1.85+.15*Math.sin(8*t+strand);
        const loose=T.MathUtils.smoothstep(t,.42,.98);
        const left=(1-Math.cos(a))*.5;
        const rr=radius*t*(.955+loose*(.035+.30*left**2))+.015;
        const y=height*(1-t)+loose*(.10+.15*Math.sin(a+strand))+.025*strand;
        knots.push(new T.Vector3(...pos(rr,a,y)));
      }
      const curve=new T.CatmullRomCurve3(knots);
      for(const glow of [true,false]){
        const geom=new T.TubeGeometry(curve,380,glow?.030:.0085-strand*.0007,5,false);
        const mat=new T.ShaderMaterial({uniforms:uniforms({intensity:{value:glow?.215:.98}}),
          transparent:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending,
          vertexShader:wireVertex,fragmentShader:`
          uniform float uSpread,intensity;varying float face;
          void main(){float front=smoothstep(-.78,.72,face);
            gl_FragColor=vec4(.93,.99,1.,(.042+.958*front)*intensity*(1.-uSpread));}`});
        const thread=new T.Mesh(geom,mat);thread.renderOrder=glow?5:6;group.add(thread);
      }
      for(let i=0;i<950;i++){const q=curve.getPoint(random());
        dust.push({p:[q.x+between(-.024,.024),q.y+between(-.020,.020),q.z],size:between(.85,2.35),color:pick(palette)});}
    }
    group.add(points(dust.length,i=>dust[i],`vAlpha=(1.-uSpread)*(.08+.81*smoothstep(-.5,.75,(modelViewMatrix*vec4(p.x,0.,p.z,0.)).z));`,puff,6));
    return group;
  }

  function ground(){
    const group=new T.Group();
    // 内沿保留一圈落霜；外面的五道潮汐在同一个极坐标相位场中向前传播。
    // 平面片元与漂浮颗粒共用此场，避免亮带移动时上下两层错位。
    const field=`
      float groundBand(vec2 p,float t){
        float r=length(p),a=atan(p.y,p.x);
        float outer=smoothstep(2.7,7.8,r);
        float softNoise=.145*sin(3.*a+.34*r)+.095*sin(7.*a-.7*r)+.045*sin(13.*a+.65*r)
                      +outer*(.13*sin(4.*a+.88*r)+.059*cos(11.*a-.72*r));
        float rim=2.466+.16*cos(a)*cos(a)+.037*sin(3.*a)+.024*cos(5.*a)+.026*sin(1.35*t);
        float rimWidth=.294+.039*cos(4.*a-.45);
        float dr=(r-rim)/rimWidth;
        float lip=exp(-dr*dr);
        float distance=r-rim+softNoise;
        float phase=distance/2.02+.141*sin(distance*.80)+.039*sin(distance*2.34)-t/4.65;
        float crest=.5+.5*cos(6.283185*phase);
        float widthVariation=.47*sin(3.*a+r*.57)+outer*.34*cos(5.*a-.71*r);
        float tide=pow(crest,1.78+widthVariation)
                  *(1.+outer*(.16*cos(4.*a+.82*r)+.085*sin(9.*a-.42*r)));
        return max(lip*.98,tide*smoothstep(.18,1.05,distance));
      }
      float groundEdge(float r){return smoothstep(.19,1.02,r)*(1.-smoothstep(11.70,11.86,r));}
    `;
    const mat=new T.ShaderMaterial({uniforms:uniforms({}),transparent:true,depthWrite:false,
      vertexShader:`varying vec2 loc;void main(){loc=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 loc;uniform float uTime;`+field+`
        float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
        void main(){
          float r=length(loc),band=groundBand(loc,uTime);
          float fine=pow(hash(floor(loc*114.)),5.);
          float bright=pow(hash(floor(loc*68.+5.31)),8.);
          float variation=.88+.12*sin(loc.x*3.2+sin(loc.y*2.4))+.06*cos(loc.y*4.1-loc.x);
          float dust=(.023+fine*(.48+.93*band)+bright*(.21+.90*band))*variation;
          vec3 ice=mix(vec3(.42,.50,.72),vec3(.74,.89,.96),band);
          gl_FragColor=vec4(ice*.80,dust*groundEdge(r));
        }`});
    const disk=new T.Mesh(new T.CircleGeometry(groundRadius,224),mat);
    disk.rotation.x=-Math.PI/2;disk.position.y=-.027;disk.renderOrder=0;group.add(disk);
    const grains=points(46000,()=>{
      const a=between(0,tau);
      const r=random()<.16 ? 2.466+.16*Math.cos(a)**2+(random()+random()-1)*.54 : groundRadius*Math.sqrt(random());
      return {p:pos(r,a,between(-.008,.030)),size:between(.76,2.52),color:pick(palette)};
    },`float band=groundBand(p.xz,uTime);vTint*=.80;
       vAlpha=(.115+.85*band)*groundEdge(length(p.xz));
       size*=.91+.31*band;`,puff,1,field);
    group.add(grains);
    // 树底散落的冰晶在暗眼周围留下两笔不闭合的细碎旋纹。
    const eddy=points(2700,()=>{
      const u=random(),turn=u*1.72*tau;
      const a=turn+between(-.12,.12)+1.35, r=.27+1.21*u+between(-.16,.16);
      return {p:pos(r,a,between(.018,.07)),size:between(1.15,3.05),color:pick(palette)};
    },`vTint*=.80;vAlpha=(.50+.30*smoothstep(.29,1.22,length(p.xz)))*(.87+.13*sin(uTime*.70+phase));`,puff,2);
    group.add(eddy);return group;
  }

  function snow(){
    const group=new T.Group();
    const drift=`float depth=smoothstep(-9.,4.4,p.z);
      p.y=mod(p.y+5.-uTime*(.019+.085*depth*depth),20.)-5.;
      p.x+=.055*sin(uTime*.16+phase);
      vAlpha=(.76+.23*depth)*(.95+.05*sin(phase+uTime*.44));`;
    group.add(points(4100,()=>({p:[between(-16,16),between(-5,15),between(-11,-.5)],
      color:pick([[.86,.93,1.],[1,1,1],[.85,.90,.97]]),size:between(1.25,3.65)}),drift,puff,-2));
    // 大雪点以实际深度投影。初始位置分层覆盖整片天空，并保留少量近景。
    const pitch=24*Math.PI/180,f=.5/Math.tan(20*Math.PI/180);
    const flakes=[];
    for(let i=0;i<46;i++){
      const x=((i%8+between(.07,.94))/8-.5)*1.6;
      const screenY=(Math.floor(i/8)+random())/6*.73;
      const z=i%8===0?between(2.4,3.6):between(-3.7,.8);
      const tangent=(.73781-screenY)/f;
      const rayY=(tangent*Math.cos(pitch)-Math.sin(pitch))/(Math.cos(pitch)+tangent*Math.sin(pitch));
      const y=7.67525+(13.84652-z)*rayY;
      const dist=(13.84652-z)/(Math.cos(pitch)+tangent*Math.sin(pitch));
      flakes.push({p:[x*dist/f,y,z],color:[.94,.97,1.],size:between(4.6,8.5)});
    }
    group.add(points(flakes.length,i=>flakes[i],drift,
      'gl_FragColor=vec4(vTint,vAlpha*(1.-smoothstep(.42,1.,r)));',7,'',true));
    return group;
  }
  function glow(){
    const can=document.createElement('canvas');can.width=can.height=128;
    const ctx=can.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(216,255,248,.56)');g.addColorStop(.22,'rgba(190,245,236,.56)');g.addColorStop(.51,'rgba(150,231,224,.30)');g.addColorStop(1,'rgba(90,190,200,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    return new T.CanvasTexture(can);
  }
  function star(){
    const group=new T.Group(),rig=new T.Group();group.add(rig);group.position.y=height+.30;
    const verts=[],colors=[];
    for(let i=0;i<10;i++){
      const vertex=j=>{const a=Math.PI/2+j*tau/10,r=j%2?.154:.357;return [r*Math.cos(a),r*Math.sin(a),0];};
      for(const side of [-1,1]){verts.push(0,0,side*.125,...vertex(i),...vertex(i+1));const v=i%2?.90:.99;for(let k=0;k<3;k++)colors.push(v*.96,v,.99);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const crystal=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    crystal.scale.set(.65,.77,.77);rig.add(crystal);
    const silver=new T.MeshBasicMaterial({color:0xf5fcff}), sphere=new T.SphereGeometry(.020,10,8), up=new T.Vector3(0,1,0);
    const rayGlow=[];
    for(let i=0;i<14;i++){
      const a=Math.PI/2+i*tau/14, len=i===0?.728:[.65,.50,.60,.52,.63,.56][i%6];
      const end=new T.Vector3(Math.cos(a)*len,Math.sin(a)*len,.13*Math.sin(i*1.91));
      const steps=Math.ceil(end.length()/.026);
      end.x*=1.-.10*Math.abs(Math.cos(a))**4;
      const ray=new T.Mesh(new T.CylinderGeometry(.0095,.0145,end.length(),5),silver);
      ray.position.copy(end).multiplyScalar(.5);ray.quaternion.setFromUnitVectors(up,end.clone().normalize());rig.add(ray);
      const tip=new T.Mesh(sphere,silver);tip.position.copy(end);rig.add(tip);
      // 沿针身叠加一条低亮度的高斯光晕，圆珠的外晕略宽。
      for(let j=1;j<=steps;j++){
        const v=end.clone().multiplyScalar(j/steps);
        rayGlow.push({p:v.toArray(),size: j===steps?9:7.4,color:[.84,.98,1.]});
      }
    }
    const feather=points(rayGlow.length,i=>rayGlow[i],
      'vAlpha=grain>8.?.24:.092;',
      'gl_FragColor=vec4(vTint,vAlpha*exp(-3.9*r*r)*(1.-smoothstep(.65,1.,r)));',7,'',true);
    feather.material.blending=T.AdditiveBlending;rig.add(feather);
    const halo=new T.Sprite(new T.SpriteMaterial({map:glow(),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));halo.scale.setScalar(1.60);group.add(halo);
    return {group,rig};
  }
  // 仅用本地画布生成卡片底图，用户选入的照片会替换它们。
  function winterPrint(i){
    const canvas=document.createElement('canvas');canvas.width=400;canvas.height=i%3===0?490:400;
    const c=canvas.getContext('2d');c.scale(canvas.width/440,canvas.height/340);
    const sets=[['#707e96','#ebcbba','#91a4b0'],['#738fa2','#e1eae4','#879e96'],['#9c8390','#f3d7af','#9392a2']];
    const [sky,day,hill]=sets[i%3],g=c.createLinearGradient(0,0,0,300);g.addColorStop(0,sky);g.addColorStop(1,day);c.fillStyle=g;c.fillRect(0,0,440,340);
    c.fillStyle='#f4dfbd';c.beginPath();c.arc(80+28*i,64+i%4*13,18,0,tau);c.fill();
    for(let row=0;row<3;row++){c.fillStyle=[day,hill,sky][row];c.beginPath();c.moveTo(0,340);
      for(let x=0;x<=440;x+=3)c.lineTo(x,165+row*40+25*Math.sin(x/64+i+row)+19*Math.cos(x/39+row));
      c.lineTo(440,340);c.fill();}
    for(let j=0;j<16;j++){const x=random()*440,y=between(230,335),h=between(22,90);c.fillStyle=sky;
      for(let n=0;n<3;n++){c.beginPath();c.moveTo(x,y-h+n*h*.19);c.lineTo(x-h*(.14+.04*n),y-h*.36+n*h*.18);c.lineTo(x+h*(.14+.04*n),y-h*.36+n*h*.18);c.fill();}}
    c.strokeStyle='#fcfff7';c.lineWidth=15;c.strokeRect(0,0,440,340);return canvas;
  }
  return {shared,treeLayer,frostMist,spiralGroup,ground,snow,star,winterPrint};
})();
