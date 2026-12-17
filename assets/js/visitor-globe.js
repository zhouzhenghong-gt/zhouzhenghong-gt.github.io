// Full, draggable visitor globe for the homepage. No map library or third-party scripts.
(() => {
  'use strict';
  const host = document.getElementById('visitor-globe');
  if (!host || host.shadowRoot) return;
  const root = host.attachShadow({mode: 'open'});
  root.innerHTML = `
    <style>
      :host { display:block; margin:2em auto 1.8em; border-top:1px solid #e3e8eb; padding-top:22px; }
      figure { width:min(100%, 288px); margin:0 auto; text-align:center; color:#637784; font:14px/1.5 Lato,Arial,sans-serif; }
      .orbit { position:relative; }
      canvas { display:block; width:100%; height:auto; cursor:grab; touch-action:pan-y; border-radius:50%; }
      canvas:active { cursor:grabbing; }
      canvas:focus-visible,button:focus-visible { outline:2px solid #4b91b7; outline-offset:2px; }
      .orbit button { position:absolute; bottom:3%; right:3%; background:none; color:#6a8798; cursor:pointer;
        padding:6px; border:0; border-radius:50%; width:30px; height:30px; }
      button:hover { color:#215570; background:#eff6fa; }
      svg { width:15px; height:15px; fill:currentColor; }
      figcaption { min-height:1.5em; margin-top:3px; font-variant-numeric:tabular-nums; }
      time { display:block; margin-top:3px; color:#72828c; font-size:12px; }
      summary { display:block; list-style:none; cursor:pointer; }
      summary::-webkit-details-marker { display:none; }
      summary::after { content:""; display:inline-block; width:5px; height:5px; margin:0 0 3px 8px;
        border:solid #72828c; border-width:0 1.5px 1.5px 0; transform:rotate(45deg); }
      details[open] summary::after { transform:rotate(225deg); margin-bottom:0; }
      summary:hover,summary:focus-visible { color:#176ba5; }
      .locations { text-align:left; margin:10px auto 0; max-height:180px; overflow-y:auto; }
      .locations section { border-top:1px solid #e2eaee; padding:7px 0; font-size:13px; }
      .locations button { background:none; border:0; padding:2px 0; margin:1px 12px 0 0; font:inherit;
        color:#246b97; cursor:pointer; }
      .locations button:hover { text-decoration:underline; }
      small { display:block; font-size:11px; color:#72828c; }
      a { color:inherit; }
      strong { font-weight:700; color:#305f78; }
      .key { display:inline-block; width:7px; height:7px; background:#e27042; border-radius:50%; margin:0 6px 2px 0; }
      output { position:absolute; left:50%; top:0; transform:translate(-50%,calc(-100% - 8px)); padding:3px 9px;
        pointer-events:none; background:#26485e; color:white; border-radius:5px; font-size:12px;
        width:max-content; max-width:90%; overflow-wrap:anywhere; }
      output:empty { display:none; }
    </style>
    <figure>
      <div class="orbit">
        <canvas width="600" height="600" tabindex="0" role="img"
          aria-label="Visitor globe. Drag or use the arrow keys to rotate."></canvas>
        <output aria-live="off"></output>
        <button type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path/></svg></button>
      </div>
      <figcaption>
        <details>
          <summary aria-live="polite">Visitor globe</summary>
          <div class="locations"></div>
          <small>Approximate city centers · <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a>
            (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)</small>
        </details>
        <time datetime="2026-12">Since 12/2026</time>
      </figcaption>
    </figure>`;

  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const caption = root.querySelector('summary');
  const locations = root.querySelector('.locations');
  const tip = root.querySelector('output');
  const button = root.querySelector('button');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // A country-only record is never assigned a guessed city retroactively.
  const regions = new Map();
  const points = new Map();
  function addLocation(code,city) {
    if (!regions.has(code)) regions.set(code,new Map());
    const cities=regions.get(code);
    if (city) {
      const name=city.name+(city.state?', '+city.state:'');
      const place={name,code,title:name+', '+label(code),coords:city.coords};
      cities.set(city.id,place);
      points.delete(code);
      points.set(city.id,place);
    } else if (!cities.size) {
      points.set(code,{code,title:label(code),coords:centers[code]});
    }
  }
  let visits = 0;
  // Public-domain Natural Earth land (110m), sampled in 112 rings, and region
  // label positions (50m). Markers use public centers, never a visitor's coordinates.
  const landMask = atob('AAAAAAAAAGwAAIA/AAAA3McAAACgPwwgAAAy/gAQDgAAGH4AAB4AACyEHwAAvwAA8Dj8AAD0PwPwyeX5Azjg//8J/y9q/AD8fP///+b//zkfAH/+////9f//MRwMuP3///9/8P//4DgAcP//////h///HwcOAN7//////w9+///ggACA1/////+fAxz8/+ACAADN/////x8EAAT+/+ADADCK/////z84AALw/48fAABi/P////8HDgAA4P8//wAACv///////0AAAAD9/+8fAID2////////QQAAAOD//38AALD///////8/AAAAAPj//48BAMD/////////AwAAAAD///8BAAD4////////fwEAAAAA////DwAA4P/X5/////8DAAAAAMD//78AAADw98Pz/////xMAAAAAwP//fwAAAPgpDxj/////DwEAAAAA4P//DwAAAHhA7z/+////DwAAAAAAwP//PwAAAOAB2v/5////RyAAAAAAAOD//wcAAADggcn/+f///5cgAAAAAADA//8fAAAAAPEBwP//////GAMAAAAAAOD//wcAAACA/wDg//////9IAQAAAAAAgP//AwAAAID/A8D//////wcDAAAAAAAA0P9/AAAAAOD/4/X//////4cAAAAAAAAA0P9zAAAAAOD////f/////x8AAAAAAAAAAPwDBAAAAAD+///78/////8DAAAAAAAAAID+AAcAAADA/////cP/////AQAAAAAAAAAA+gEAAAAAAP///++fwP///xcAAAAAAAAAAIAPAAAAAAD4/////D/4//9/AAAAAAAAAAAAgAdgAAAAAPz////9P/A//g8AAAAAAAAAAADAj4EBAAAA+P////M/wD/8AwAAAAAAAAAAAAD8DmABAADA////P/8B/IE/AAAAAAAAAAAAAAD/AAAAAAD8////5w8AH/APEAAAAAAAAAAAAADwAQAAAAD+////7wMAD8AfCAAAAAAAAAAAAADAAQAAAAD8////3wEAHoA/QAAAAAAAAAAAAAAADAgAAADg/////wEA4ADoAQAAAAAAAAAAAAAAQPAbAAAA/v////8BAAdADGAAAAAAAAAAAAAAADD/AwAAgP////8/AEABiAAQAAAAAAAAAAAAAADw/wAAAPD/////BwAgAAKAAgAAAAAAAAAAAAAA+P8DAADgx////wEAAAAGCAAAAAAAAAAAAAAAAPz/AwAAAID//38AAABgAwMAAAAAAAAAAAAAAAD+/wMAAAAA//8/AAAAwIIHAAAAAAAAAAAAAACA//8DAAAAgP//DwAAAIDhcwEAAAAAAAAAAAAAgP//BwAAAID//w8AAAAA4wcYAAAAAAAAAAAAAID//x8AAACA//8DAAAAAMcb0AAAAAAAAAAAAACA////AQAAAP//AwAAAAAHGPiHAAAAAAAAAAAA4P///wMAAID//wAAAAAAAQDgmwAAAAAAAAAAAOD///8BAADA/38AAAAAAA8A8IEAAAAAAAAAAAD4//8/AAAA+P8PAAAAAAAoAWwAAAAAAAAAAAAA/v//AwAAAP7/AQAAAAAAAAAQAAAAAAAAAAAA4P//HwAAAPD/DwAAAAAAAHAEAAAAAAAAAAAAAP//fwAAAMD/fxAAAAAAAOARAAAAAAAAAAAAAPz//wAAAMD/fxgAAAAAAPwxAAAAAAAAAAAAAPj/fwAAAOD/Pw4AAAAAgP8dAAAAAAAAAAAAAPz/DwAAAPz/4AAAAAAA+P8BAAAAAAAAAAAAwP9/AAAAwP8HBwAAAADw/x8AAAAAAAAAAADA/38AAACA/wcHAAAAAP7/HwAAAAAAAAAAAMD/HwAAAID/hwMAAAAA//8fAAAAAAAAAAAA+P8AAAAA+D8YAAAAAPj//wAAAAAAAAAAAOD/AQAAAOB/AAAAAADw//8DAAAAAAAAAADw/wAAAADwHwAAAAAA/P9/AAAAAAAAAAAA/h8AAAAA/gEAAAAAwP//BwAAAAAAAAAA+B8AAAAA/AAAAAAAwP//AwAAAAAAAAAA/gcAAAAAHwAAAAAAeOA/AAAAAAAAAAD4CwAAAAAAAAAAAAAY4B8AAAAAAAAAAPwDAAAAAAAAAAAAAADgA0AAAAAAAADgHwAAAAAAAAAAAAAAgAeAAAAAAAAAwAcAAAAAAAAAAAAAAAAAIAAAAAAAAD4AAAAAAAAAAAAAAIAAEAAAAAAAADwAAAAAAAAAAAAAAEAABgAAAAAA4AAAAAAAAAAAAAAAAAACAAAAAABwAAAAAAAAAAAAAAAAIAAAAAAAwAMAAAAAAAAAAAAAAAAAAAAAAOABAAAAAAAAAQAAAAAAAAAAAMABAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAMwHIAAAAAEAAAwM//PwAAADAAgPz7/z8AAIAD4P/3//8AgGKA/////wA+P+D///8H/B/w////4P/A//9/4B/9///gH///x9//f/z///+//wM=');
  const centers = {"AD":[42.5,1.5],"AE":[23.5,54.5],"AF":[34.2,66.5],"AG":[17.4,-61.8],"AI":[18.2,-63],"AL":[40.7,20.1],"AM":[40.5,44.8],"AO":[-12.2,18],"AQ":[-79.8,35.9],"AR":[-33.5,-64.2],"AS":[-14.3,-170.7],"AT":[47.5,14.1],"AU":[-24.1,134],"AW":[12.5,-70],"AX":[60.2,19.9],"AZ":[40.4,47.2],"BA":[44.1,18.1],"BB":[13.2,-59.6],"BD":[24.2,89.7],"BE":[50.8,4.8],"BF":[12.7,-1.4],"BG":[42.5,25.2],"BH":[26.1,50.6],"BI":[-3.3,29.9],"BJ":[10.3,2.4],"BL":[17.9,-62.8],"BM":[32.3,-64.8],"BN":[4.4,114.6],"BO":[-16.7,-64.6],"BQ":[12.2,-68.3],"BR":[-12.1,-49.6],"BS":[26.4,-77.1],"BT":[27.5,90],"BV":[-54.4,3.4],"BW":[-22.1,24.2],"BY":[53.8,28.4],"BZ":[17.2,-88.7],"CA":[56,-106],"CC":[-12.2,96.9],"CD":[-1.9,23.5],"CF":[7,20.9],"CG":[0.1,15.9],"CH":[46.7,7.5],"CI":[7.5,-5.6],"CK":[-21.2,-159.8],"CL":[-38.2,-72.3],"CM":[4.6,12.5],"CN":[35,105],"CO":[3.4,-73.2],"CR":[10.1,-84.1],"CU":[21.3,-78],"CV":[15.1,-23.6],"CW":[12.1,-68.9],"CX":[-10.5,105.7],"CY":[34.9,33.1],"CZ":[49.9,15.4],"DE":[51,9.7],"DJ":[12,42.5],"DK":[56,9],"DM":[15.5,-61.3],"DO":[19.1,-70.7],"DZ":[27.4,2.8],"EC":[-1.3,-78.2],"EE":[58.7,25.9],"EG":[26.2,29.4],"EH":[24,-12.6],"ER":[15.8,38.3],"ES":[40.1,-3.5],"ET":[8,39.1],"FI":[63.3,27.3],"FJ":[-17.8,178],"FK":[-51.6,-58.7],"FM":[6.9,158.2],"FO":[62.2,-7.1],"FR":[46.7,2.6],"GA":[-0.4,11.8],"GB":[54.4,-2.1],"GD":[12.1,-61.7],"GE":[41.9,43.7],"GF":[4,-53],"GG":[49.5,-2.6],"GH":[7.7,-1],"GI":[36.1,-5.3],"GL":[74.3,-39.3],"GM":[13.6,-15],"GN":[10.6,-10],"GP":[16.2,-61.5],"GQ":[2.3,9],"GR":[39.5,21.7],"GS":[-55.7,-31.1],"GT":[15,-90.5],"GU":[13.4,144.7],"GW":[12.2,-14.5],"GY":[5.1,-58.9],"HK":[22.4,114.1],"HM":[-53.1,73.5],"HN":[14.8,-86.9],"HR":[45.8,16.4],"HT":[19.3,-72.2],"HU":[47.1,19.4],"ID":[-1,101.9],"IE":[53.1,-7.8],"IL":[30.9,34.8],"IM":[54.2,-4.5],"IN":[22.7,79.4],"IO":[-6.2,71.3],"IQ":[33.1,43.3],"IR":[32.2,54.9],"IS":[64.8,-18.7],"IT":[44.7,11.1],"JE":[49.2,-2.1],"JM":[18.1,-77.3],"JO":[30.8,36.4],"JP":[36.1,138.4],"KE":[0.5,37.9],"KG":[41.7,74.5],"KH":[12.6,104.5],"KI":[1.8,-157.4],"KM":[-11.7,43.3],"KN":[17.3,-62.8],"KP":[39.9,126.4],"KR":[36.4,128.1],"KW":[29.4,47.3],"KY":[19.3,-81.2],"KZ":[49.1,68.7],"LA":[19.4,102.5],"LB":[34.1,36],"LC":[13.9,-61],"LI":[47.1,9.6],"LK":[7.6,80.7],"LR":[6.4,-9.5],"LS":[-29.5,28.2],"LT":[55.1,24.1],"LU":[49.7,6.1],"LV":[57.1,25.5],"LY":[26.6,18],"MA":[31.7,-7.2],"MC":[43.7,7.4],"MD":[47.4,28.5],"ME":[42.8,19.1],"MF":[18.1,-63],"MG":[-18.6,46.7],"MH":[7.1,171.2],"MK":[41.6,21.6],"ML":[18.7,-2],"MM":[21.6,95.8],"MN":[46,104.2],"MO":[22.1,113.6],"MP":[15.2,145.7],"MQ":[14.6,-61],"MR":[19.6,-9.7],"MS":[16.7,-62.2],"MT":[35.9,14.4],"MU":[-20.3,57.6],"MV":[4.2,73.5],"MW":[-13.4,33.6],"MX":[23.9,-102.3],"MY":[2.5,113.8],"MZ":[-13.9,37.8],"NA":[-20.6,17.1],"NC":[-21.1,165.1],"NE":[17.4,9.5],"NF":[-29,168],"NG":[9.4,7.5],"NI":[12.7,-85.1],"NL":[52.4,5.6],"NO":[61.4,9.7],"NP":[28.3,83.6],"NR":[-0.5,166.9],"NU":[-19,-169.9],"NZ":[-39.8,172.8],"OM":[22.1,57.3],"PA":[8.7,-80.4],"PE":[-13,-72.9],"PF":[-17.6,-149.5],"PG":[-5.7,143.9],"PH":[11.2,122.5],"PK":[29.3,68.5],"PL":[52,19.5],"PM":[47,-56.3],"PN":[-24.4,-128.3],"PR":[18.2,-66.5],"PS":[32,35.3],"PT":[39.6,-8.3],"PW":[7.5,134.6],"PY":[-21.7,-60.1],"QA":[25.2,51.1],"RE":[-21.1,55.5],"RO":[45.7,25],"RS":[44.2,20.8],"RU":[60,92],"RW":[-1.9,30.1],"SA":[23.8,44.7],"SB":[-8,159.2],"SC":[-4.7,55.5],"SD":[16.3,29.3],"SE":[65.9,19],"SG":[1.4,103.8],"SH":[-16,-5.7],"SI":[46.1,14.9],"SJ":[78,16],"SK":[48.7,19],"SL":[8.6,-11.8],"SM":[43.9,12.4],"SN":[15.1,-14.8],"SO":[3.6,45.2],"SR":[4.1,-55.9],"SS":[7.2,30.4],"ST":[1,7],"SV":[13.7,-88.9],"SX":[18,-63.1],"SY":[35,38.3],"SZ":[-26.5,31.5],"TC":[21.8,-71.8],"TD":[15.1,18.6],"TF":[-49.3,69.1],"TG":[8.8,1.1],"TH":[15.5,101.1],"TJ":[38.2,72.6],"TK":[-9.2,-171.8],"TL":[-8.8,125.9],"TM":[39.9,58.7],"TN":[33.7,9],"TO":[-21.2,-175.2],"TR":[39.3,34.5],"TT":[11,-60.9],"TV":[-8.5,179.2],"TW":[23.7,120.9],"TZ":[-6.1,35],"UA":[49.7,32.1],"UG":[2,32.9],"UM":[19.3,166.6],"US":[39,-97],"UY":[-33,-56],"UZ":[41.7,64],"VA":[41.9,12.5],"VC":[13.1,-61.3],"VE":[7.2,-64.6],"VG":[18.4,-64.6],"VI":[17.7,-64.8],"VN":[21.7,105.4],"VU":[-15.4,166.9],"WF":[-14.3,-178.1],"WS":[-13.6,-172.4],"XK":[42.6,20.9],"YE":[15.3,45.9],"YT":[-12.8,45.2],"ZA":[-29.7,23.7],"ZM":[-14.7,26.4],"ZW":[-18.9,29.9]};
  const rad = Math.PI / 180;
  const regionNames = typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type:'region' }) : null;
  const label = code => regionNames?.of(code) || code;
  const valid = code => Object.hasOwn(centers, code);
  let interacted = false;
  let longitude = -64, tilt = 26;
  const land = [];
  function unit(lat, lon) {
    const a = lat * rad, b = lon * rad;
    return [Math.cos(a)*Math.sin(b), Math.sin(a), Math.cos(a)*Math.cos(b)];
  }
  function initLand() {
    let bit = 0;
    for (let j=0; j<112; j++) {
      const lat = 90-(j+.5)*180/112;
      const n = Math.round(224*Math.cos(lat*rad));
      for (let i=0; i<n; i++,bit++) {
        if (landMask.charCodeAt(bit>>3) & (1<<(bit%8))) {
          land.push(unit(lat, (i+.5*(j%2))*360/n-180));
        }
      }
    }
  }

  const size = 300, R = 135, mid = 150;
  ctx.scale(canvas.width/size,canvas.height/size);
  const water = ctx.createRadialGradient(105,80,12,147,142,149);
  water.addColorStop(0,'#fbfdff');
  water.addColorStop(.68,'#edf6fb');
  water.addColorStop(.94,'#daeaf5');
  water.addColorStop(1,'#c7ddeb');
  const lines=[];
  for (let lat=-60;lat<=60;lat+=30) {
    const line=[];
    for (let lon=0;lon<=360;lon+=3) line.push(unit(lat,lon));
    lines.push(line);
  }
  for (let lon=0;lon<360;lon+=30) {
    const line=[];
    for (let lat=-90;lat<=90;lat+=3) line.push(unit(lat,lon));
    lines.push(line);
  }
  let screenPoints=[];
  function disc(x,y,r,fill) {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=fill; ctx.fill();
  }
  function draw() {
    if (!land.length) initLand();
    const cl=Math.cos(longitude*rad), sl=Math.sin(longitude*rad);
    const cp=Math.cos(tilt*rad), sp=Math.sin(tilt*rad);
    let x,y,z;
    function project(p) {
      const v=p[2]*cl+p[0]*sl;
      x=mid+R*(p[0]*cl-p[2]*sl);
      y=mid-R*(p[1]*cp-v*sp);
      z=v*cp+p[1]*sp;
    }
    ctx.clearRect(0,0,size,size);
    ctx.save();
    ctx.shadowColor='rgba(40,85,119,.15)'; ctx.shadowBlur=20; ctx.shadowOffsetY=9;
    disc(mid,mid,R,water);
    ctx.restore();
    ctx.strokeStyle='#c5dce9'; ctx.lineWidth=.75; ctx.stroke();
    ctx.beginPath();
    for (const line of lines) {
      let visible=false;
      for (const p of line) {
        project(p);
        if (z>0) { if (visible) ctx.lineTo(x,y); else ctx.moveTo(x,y); }
        visible=z>0;
      }
    }
    ctx.strokeStyle='rgba(95,146,176,.20)'; ctx.lineWidth=.55; ctx.stroke();
    ctx.beginPath();
    for (const p of land) {
      project(p);
      if (z<=0) continue;
      const r=.35+1.06*Math.sqrt(z);
      ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);
    }
    ctx.fillStyle='#5487a3';ctx.fill();
    screenPoints=[];
    for (const place of points.values()) {
      project(unit(...place.coords));
      if (z<=0) continue;
      const r=(2.3+1.6*z)*(points.size>10 ? .75 : 1);
      disc(x,y,r*2.3,'rgba(242,121,60,.24)');
      disc(x,y,r+1.2,'white');disc(x,y,r,'#e06131');
      screenPoints.push({place,x,y});
    }
  }

  let inView=false, playing=!motion.matches, dragging=null, hovering=false, frame=0, last=0;
  function animate(now) {
    frame=0;
    if (!last || now-last>=40) {
      longitude=(longitude+Math.min(now-last,90)*.006)%360;
      draw(); last=now;
    }
    frame=requestAnimationFrame(animate);
  }
  function refresh() {
    cancelAnimationFrame(frame); last=0;
    if (!inView || document.hidden) return;
    draw();
    if (playing && !dragging && !hovering) frame=requestAnimationFrame(animate);
  }
  function setPlaying(value) {
    playing=value;
    if (playing) tip.textContent='';
    button.title=playing?'Pause rotation':'Rotate globe';
    button.setAttribute('aria-label',button.title);
    button.querySelector('path').setAttribute('d',playing?'M3 2h3v12H3zm7 0h3v12h-3z':'M4 2v12l10-6z');
    refresh();
  }
  button.onclick=()=>setPlaying(!playing);
  motion.addEventListener('change',()=>setPlaying(!motion.matches));
  setPlaying(playing);
  function showTip(point) {
    tip.textContent=point ? point.place.title : '';
    if (!point) return;
    const half=tip.offsetWidth/2+2;
    const width=canvas.clientWidth;
    tip.style.left=Math.max(half,Math.min(width-half,point.x*width/size))+'px';
    tip.style.top=(point.y/3)+'%';
  }
  function nearestPoint(e) {
    const box=canvas.getBoundingClientRect(), scale=size/box.width;
    const px=(e.clientX-box.left)*scale, py=(e.clientY-box.top)*scale;
    let distance=e.pointerType==='touch'?18:10, closest;
    for (const p of screenPoints) {
      const d=Math.hypot(px-p.x,py-p.y);
      if (d<distance) {distance=d;closest=p;}
    }
    return closest;
  }
  function focusPlace(place) {
    interacted=true;
    [tilt,longitude]=place.coords;
    setPlaying(false);
    showTip({place,x:mid,y:mid});
  }
  canvas.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return;
    interacted=true;tip.textContent='';
    dragging={id:e.pointerId,x:e.clientX,y:e.clientY,start:longitude,tilt};
    canvas.setPointerCapture(e.pointerId);refresh();
  };
  canvas.onpointermove=e=>{
    if (dragging && e.pointerId===dragging.id) {
      const scale=size/canvas.getBoundingClientRect().width;
      longitude=dragging.start-(e.clientX-dragging.x)*scale*.52;
      tilt=Math.max(-80,Math.min(80,dragging.tilt+(e.clientY-dragging.y)*scale*.45));
      draw();return;
    }
    showTip(nearestPoint(e));
  };
  canvas.onpointerup=e=>{
    if (!dragging || e.pointerId!==dragging.id || Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y)>6) return;
    const point=nearestPoint(e);
    if (point) {setPlaying(false);showTip(point);}
  };
  canvas.onpointerenter=e=>{if(e.pointerType==='mouse'){hovering=true;refresh();}};
  canvas.onpointerleave=e=>{hovering=false;if(e.pointerType==='mouse') showTip();refresh();};
  canvas.onlostpointercapture=()=>{dragging=null;refresh();};
  canvas.onkeydown=e=>{
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();interacted=true;setPlaying(false);tip.textContent='';
    longitude+=e.key==='ArrowLeft'?-15:e.key==='ArrowRight'?15:0;
    tilt=Math.max(-80,Math.min(80,tilt+(e.key==='ArrowUp'?10:e.key==='ArrowDown'?-10:0)));
    draw();
  };
  document.addEventListener('visibilitychange',refresh);

  function listPlaces() {
    const fragment=document.createDocumentFragment();
    const sorted=[...regions].sort(([a],[b])=>label(a).localeCompare(label(b)));
    for (const [code,cities] of sorted) {
      const group=document.createElement('section');
      const title=document.createElement('strong');
      title.textContent=label(code);
      group.append(title);
      if (cities.size) {
        group.append(document.createElement('br'));
        for (const place of [...cities.values()].sort((a,b)=>a.name.localeCompare(b.name))) {
          const item=document.createElement('button');
          item.type='button';
          item.textContent=place.name;
          item.onclick=()=>focusPlace(place);
          group.append(item);
        }
      }
      fragment.append(group);
    }
    locations.replaceChildren(fragment);
  }
  function showStats() {
    const names=Array.from(points.values(),p=>p.title).sort();
    canvas.setAttribute('aria-label','Visitor globe. Drag or use arrow keys to rotate.'+
      (names.length?' Visits from '+names.join(', ')+'.':''));
    const cityCount=[...regions.values()].reduce((n,cities)=>n+cities.size,0);
    if (visits || names.length) caption.replaceChildren();
    if (visits) {
      const bold=document.createElement('strong');
      bold.textContent=visits.toLocaleString('en-US');
      caption.append(bold,visits===1?' visit':' visits');
    }
    if (names.length) {
      const key=document.createElement('span');
      key.className='key';
      const countries=regions.size===1 ? label(regions.keys().next().value) : regions.size+' countries and regions';
      const cities=cityCount ? cityCount+(cityCount===1?' city':' cities')+' · ' : '';
      if (visits) caption.append(' \u00a0·\u00a0 ');
      caption.append(key,names.length===1?names[0]:cities+countries);
    }
    listPlaces();
    if (inView) draw();
  }

  // Count once per tab per 30 minutes. No accounting for local previews.
  const production=location.hostname==='zhouzhenghong-gt.github.io' && location.pathname==='/';
  const api='https://abacus.jasoncameron.dev/';
  const namespace='zhouzhenghong-gt.github.io';
  const request=async url=>{
    const ctrl=new AbortController();
    const timeout=setTimeout(()=>ctrl.abort(),8500);
    try {
      const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',
        signal:ctrl.signal,cache:'no-store',keepalive:true});
      if (!res.ok) throw new Error('Request unavailable');
      return await res.text();
    } finally {clearTimeout(timeout);}
  };
  async function counter(action,key) {
    const result=JSON.parse(await request(api+action+'/'+namespace+'/globe-'+key));
    if (!Number.isSafeInteger(result.value) || result.value<0) throw new Error('Invalid count');
    return result.value;
  }
  const storageKey='homepage.visit.at';
  let registered=false;
  try {registered=Date.now()-Number(sessionStorage.getItem(storageKey))<1800000;} catch {}
  const count = production && !registered;
  async function trackVisit() {
    visits=await counter(count?'hit':'get','visits');
    if (count) {try {sessionStorage.setItem(storageKey,String(Date.now()));} catch {}}
    showStats();
  }
  // Only GeoNames IDs enter the public directory. Look up all coordinates
  // locally in the same compact GeoNames cities5000 extract for every viewer.
  const cityOffset=10000; // Historical two-letter country slots are below 9091.
  const cityDataUrl=new URL('../media/visitor-cities.tsv.gz',document.currentScript.src);
  let cityData;
  async function loadCities() {
    const response=await fetch(cityDataUrl,{credentials:'omit',priority:'low'});
    if (!response.ok) throw new Error('City data unavailable');
    const bytes=new Uint8Array(await response.arrayBuffer());
    let source;
    if (bytes[0]===31 && bytes[1]===139) {
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      source=await new Response(stream).text();
    } else source=new TextDecoder().decode(bytes);
    const byId=new Map();
    for (const line of source.split('\n')) {
      if (!line || line[0]==='#') continue;
      const [raw,code,lat,lon,name,state]=line.split('\t');
      const id=Number(raw);
      if (valid(code) && name && Number.isInteger(id)) {
        byId.set(id,{id,code,name,state,coords:[Number(lat),Number(lon)]});
      }
    }
    return byId;
  }
  function cityIndex() {
    if (!cityData) cityData=loadCities().catch(()=>new Map());
    return cityData;
  }
  function matchCity(index,geo,code) {
    if (!geo.city) return;
    const normalize=s=>s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
    const name=normalize(geo.city);
    const lat=Number(geo.latitude),lon=Number(geo.longitude);
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
    // Resolve namesakes (e.g. Rochester, NY vs MN) by proximity, not by
    // population. Never silently substitute the nearest unrelated city.
    let best, distance=1;
    for (const city of index.values()) {
      if (city.code!==code) continue;
      const [y,x]=city.coords;
      const d=Math.hypot(y-lat,(x-lon)*Math.cos(lat*rad));
      if (d<distance && normalize(city.name)===name) {best=city;distance=d;}
    }
    return best;
  }
  async function markRegion() {
    let geo;
    try {
      geo=JSON.parse(await request('https://get.geojs.io/v1/ip/geo.json'));
    } catch {
      geo={country_code:(await request('https://get.geojs.io/v1/ip/country')).trim()};
    }
    const code=geo.country_code?.toUpperCase();
    if (!valid(code)) return;
    const city=geo.city ? matchCity(await cityIndex(),geo,code) : null;
    if (!interacted) {
      const [lat,lon]=city?.coords || centers[code];
      longitude=lon+18;
      tilt=lat*.6;
    }
    addLocation(code,city);
    showStats();
    if (!count) return;
    // Add one directory entry per distinct city or country-only fallback.
    const n=await counter('hit',city?'city-'+city.id:'from-'+code);
    if (n!==1) return;
    const slot=await counter('hit','regions');
    const packed=city ? cityOffset+city.id : code.charCodeAt(0)*100+code.charCodeAt(1);
    await counter('create','slot-'+slot+'?initializer='+packed);
  }
  async function loadRegions() {
    const end=Math.min(await counter('get','regions'),5000);
    // Read immutable slots in small batches, leaving room under the API rate limit.
    const missing=[];
    async function unpack(number) {
      if (number>=cityOffset) {
        const city=(await cityIndex()).get(number-cityOffset);
        if (!city) return false;
        addLocation(city.code,city);
        return true;
      }
      const code=String.fromCharCode(Math.floor(number/100),number%100);
      if (!valid(code)) return false;
      addLocation(code);
      return true;
    }
    for (let i=end;i>0;i--) {
      let cached;
      try {cached=Number(localStorage.getItem('homepage.region.'+i));} catch {}
      if (!cached || !(await unpack(cached))) missing.push(i);
    }
    showStats();
    for (let i=0;i<missing.length;i+=4) {
      if (i && i%16===0) await new Promise(done=>setTimeout(done,11000));
      await Promise.allSettled(missing.slice(i,i+4).map(async index=>{
        const packed=await counter('get','slot-'+index);
        if (await unpack(packed)) {
          try {localStorage.setItem('homepage.region.'+index,String(packed));} catch {}
        }
      }));
      showStats();
    }
  }
  let started=false,loaded=false;
  function start() {
    if (!production || document.hidden || started) return;
    started=true;
    trackVisit().catch(()=>{});
    markRegion().catch(()=>{});
  }
  start();
  document.addEventListener('visibilitychange',start);
  function visibility(visible) {
    inView=visible;refresh();
    if (production && visible && !loaded) {
      loaded=true;loadRegions().catch(()=>{});
    }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>visibility(entry.isIntersecting),
      {rootMargin:'80px'}).observe(host);
  } else visibility(true);
})();
