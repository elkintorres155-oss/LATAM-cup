// LATAM CUP • Node.js 20+ • Ejecutar con node server.js
// Render: definir ADMIN_KEY en Environment, nunca en el repositorio.
const http = require('node:http');
const key = process.env.ADMIN_KEY;
const scores = {NI:0,MX:0,SV:0,HN:0,GT:0,CR:0,PA:0};
const clients = new Set();
let round=1, state='ready', duration=60, remaining=60000, end=0, loop=false, last=null;
function reset(){
  state='ready'; remaining=duration*1000; last=null;
  for(const code in scores) scores[code]=0;
}
function start(){state='running';end=Date.now()+remaining}
function tick(){
  const now=Date.now();
  if(state==='running'){
    remaining=Math.max(0,end-now);
    if(!remaining){state='done';end=now+6000}
  }else if(state==='done' && loop && now>=end){
    round++;reset();start();
  }
}
function frame(){
  return 'data: '+JSON.stringify({round,state,duration,remaining,loop,scores,last})+'\n\n';
}
let dirty=false;
setInterval(()=>{
  const before=state; tick();
  if(before!==state || dirty || state==='running'){
    const data=frame();
    for(const res of clients) if(!res.writableNeedDrain)res.write(data);
    dirty=false;
  }
},250);
setInterval(()=>{for(const res of clients)if(!res.writableNeedDrain)res.write(': ping\n\n')},15000);
const limits=new Map();
setInterval(()=>limits.clear(),60000);
http.createServer((req,res)=>{
  const path=req.url.split('?')[0];
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  function send(status,msg){res.writeHead(status);res.end(msg)}
  if(req.method==='GET' && path==='/'){
    res.setHeader('Content-Type','text/html; charset=utf-8');return send(200,page)
  }
  if(path==='/health')return send(200,'OK');
  if(req.method==='GET' && path==='/events'){
    if(clients.size>=500)return send(503,'Sala llena');
    res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'});
    tick();res.write(frame());clients.add(res);res.on('close',()=>clients.delete(res));return;
  }
  if(req.method!=='POST')return send(404,'');
  tick();
  if(path.startsWith('/vote/')){
    const code=path.slice(6);
    if(!Object.hasOwn(scores,code))return send(400,'País inválido');
    if(state!=='running')return send(409,'Esperá a que inicie la ronda.');
    const ip=(process.env.RENDER && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
    if(Date.now()-(limits.get(ip)||0)<1000)return send(429,'Esperá un segundo para votar.');
    limits.set(ip,Date.now());scores[code]++;last=code;
  }else if(path.startsWith('/admin/')){
    if(!key)return send(503,'Configurá ADMIN_KEY en Render.');
    if(req.headers.authorization!=='Bearer '+key)return send(403,'Clave incorrecta.');
    const action=path.slice(7);
    if(action==='play'){
      if(state==='running')state='paused';
      else{if(state==='done'){round++;reset()}start()}
    }else if(action==='reset'){round++;reset()}
    else if(action==='loop')loop=!loop;
    else if(['60','180','300'].includes(action)&&['ready','done'].includes(state)){
      duration=Number(action);reset()
    }else if(action!=='login')return send(400,'Acción inválida');
  }else return send(404,'');
  dirty=true;send(200,'OK');
}).listen(Number(process.env.PORT||3000),'0.0.0.0');

const page=`<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Carrera de países · Copa LATAM</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#090c15;color:#f6f7ff;font:15px system-ui,sans-serif}
main{max-width:500px;margin:auto;padding:15px;background:radial-gradient(ellipse at 95% 0,#293357,transparent 45%),#101522;min-height:100svh}
header,section,footer,form{display:flex;align-items:center;justify-content:space-between;gap:8px}
header{font:bold 11px monospace;letter-spacing:1px;color:#b8c4df}
strong{color:#ffdf38}h1{font:italic 1000 clamp(25px,7.4vw,36px)/1 Arial,sans-serif;letter-spacing:-1.5px;margin:14px 0}
time{font:bold 23px monospace;color:#ffdf38}
#track{border:1px solid #46516a;overflow:hidden;border-radius:14px;background:#1e2638}
button,input,select{border:1px solid #414e6a;background:#222d43;color:white;border-radius:10px;font:600 14px system-ui;min-height:43px;padding:0 10px;touch-action:manipulation}
button{cursor:pointer}button:active{transform:scale(.97)}
button.lane{display:flex;width:100%;border:0;border-radius:0;border-bottom:1px solid #39435a;align-items:center;text-align:left;padding:0 7px;height:clamp(54px,8.2svh,76px);background:linear-gradient(90deg,#171e2f 22%,transparent 65%)}
.lane:nth-child(even){background-color:#263045}
.lane:last-child{border:0}
.team{width:26%;font-size:11px;font-weight:bold;line-height:1.25}
.team span{display:block;font-size:20px}
.road{position:relative;flex:1;height:100%;margin-right:4px;background:linear-gradient(90deg,#ffffff30 50%,transparent 50%) center/23px 2px repeat-x}
.road:after{content:"";position:absolute;right:0;height:100%;width:10px;background:repeating-conic-gradient(#c9d1de 0 25%,#0a1019 0 50%) 0 0/10px 10px}
.car{position:absolute;top:50%;left:0;width:52px;transform:translateY(-50%);transition:left .38s ease-out;z-index:1;filter:drop-shadow(0 4px 1px #060a16)}
i{position:absolute;left:0;top:calc(50% - 2px);height:4px;background:currentColor;box-shadow:0 0 12px;transition:width .38s}
b{width:34px;text-align:right;font:bold 18px monospace}
#news{background:#192339;border-left:4px solid #ffdc31;padding:11px;margin:12px 0;font-weight:650;font-size:14px;overflow-wrap:anywhere}
footer,form{margin:10px 0}
#play,form button{background:#ffdf38;border:0;color:#171a24;font-weight:800}
#play,input{flex:1;min-width:0}
label{display:flex;align-items:center;gap:4px;font-size:13px;color:#d6def0}
input[type=checkbox]{width:18px;accent-color:#ffdf38}
small{color:#aebcd5;display:block;line-height:1.5}
#source{width:100%;margin-top:12px}
textarea{width:100%;height:300px;background:#080c14;color:#def}
</style>
<main>
<header><span><strong>❯❯❯</strong> COPA LATAM</span><span id="round">RONDA 01</span><span id="mode">CONECTANDO</span></header>
<section><h1>CARRERA DE <strong>PAÍSES</strong></h1><time id="clock">01:00</time></section>
<div id="track"></div>
<div id="news" role="status">Conectando con la pista…</div>
<div id="panel" hidden><footer><button id="play">▶ Iniciar</button><button id="reset">Reiniciar</button>
<select id="duration" aria-label="Duración"><option value="60">1 min</option><option value="180">3 min</option><option value="300">5 min</option></select></footer>
<label><input type="checkbox" id="loop">Repetir rondas</label></div><form><input id="chat" placeholder="Escribí Nicaragua o NI" maxlength="60" aria-label="Comentario de prueba" required><button>Votar +1</button></form>
<section><label><input type="checkbox" id="voice">Voz</label><button id="admin">Administrar</button></section>
<dialog id="login" style="background:#101522;color:white;border:1px solid #46516a;border-radius:14px">
<h3>Administrar carrera</h3>
<form id="access"><input type="password" id="secret" placeholder="Clave" aria-label="Clave de administrador" required autocomplete="current-password"><button>Entrar</button></form>
<button id="cancel">Cancelar</button>
</dialog>
<small>Un voto por segundo. Gana el país con más votos al terminar la ronda.</small></main>
<script>
const el=id=>document.getElementById(id);
const teams=[
 ['Nicaragua','NI','🇳🇮','#48c5ff'],
 ['México','MX','🇲🇽','#33e5a0'],
 ['El Salvador','SV','🇸🇻','#939aff'],
 ['Honduras','HN','🇭🇳','#4ee9ed'],
 ['Guatemala','GT','🇬🇹','#ff89bf'],
 ['Costa Rica','CR','🇨🇷','#ff625c'],
 ['Panamá','PA','🇵🇦','#ffbd35']
].map(([name,code,flag,color])=>({name,code,flag,color,points:0}));
for(const t of teams){
 const lane=document.createElement('button');
 lane.className='lane';
 lane.style.color=t.color;
 lane.innerHTML=\`<span class="team"><span>\${t.flag}</span>\${t.name}</span>
 <span class="road"><i></i>
 <svg class="car" viewBox="0 0 80 42" aria-hidden="true">
 <path fill="#0b0e17" d="M10 3h18v36H10zM54 3h15v36H54z"/>
 <path fill="currentColor" d="M2 6h7v9h16l8-7h13l9 8h16V7h6v28h-6v-9H55l-9 8H33l-8-7H9v9H2z"/>
 <path fill="#fff" d="M12 19h18v4H12zM51 19h20v4H51z"/>
 <ellipse cx="39" cy="21" rx="10" ry="9" fill="#131829"/>
 <circle cx="40" cy="21" r="5" fill="#ecf5ff"/>
 <path stroke="#fff" stroke-width="2" d="M12 5h14M56 5h11M12 37h14M56 37h11"/>
 </svg></span><b>0</b>\`;
 lane.onclick=()=>vote(t.code);
 el('track').append(lane);
 t.lane=lane;
}
let state='ready', round=1, remaining=60000;
function say(message){
 el('news').textContent=message;
 if(!el('voice').checked || !window.speechSynthesis)return;
 speechSynthesis.cancel();
 const line=new SpeechSynthesisUtterance(message);
 line.lang='es-MX';
 line.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))el('voice').checked=false};
 speechSynthesis.speak(line);
}
el('voice').onchange=()=>{
 if(!window.speechSynthesis){el('voice').checked=false;say('Este navegador no tiene voz disponible.')}
 else if(el('voice').checked)say('¡Bienvenidos a la Copa LATAM!');
 else speechSynthesis.cancel();
};
function timer(){
 const s=Math.ceil(remaining/1000);
 el('clock').textContent=[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function draw(){
 const max=Math.max(...teams.map(t=>t.points));
 const scale=Math.max(10,max);
 for(const t of teams){
  const f=t.points/scale;
  const pos='calc('+100*f+'% - '+(46*f)+'px)';
  t.lane.querySelector('.car').style.left=pos;
  t.lane.querySelector('i').style.width=pos;
  t.lane.querySelector('b').textContent=t.points;
  t.lane.style.boxShadow=max && max===t.points?'inset 4px 0 '+t.color:'none';
 }
 timer();
 el('play').textContent={ready:'▶ Iniciar',running:'Pausar',paused:'▶ Seguir',done:'Otra ronda'}[state];
 el('duration').disabled=['running','paused'].includes(state);
 el('round').textContent='RONDA '+String(round).padStart(2,'0');
}
let password='',previous='',total=0;
async function post(path){
 try{
  const response=await fetch('/'+path,{method:'POST',headers:path.startsWith('admin/')?{Authorization:'Bearer '+password}:{}});
  if(response.ok)return true;
  el('news').textContent=await response.text();
 }catch{el('news').textContent='Error de conexión.'}
 return false;
}
const normalize=s=>String(s).trim().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toUpperCase();
function vote(message){
 const t=teams.find(t=>[t.code,normalize(t.name),t.flag].includes(normalize(message)));
 if(t)return post('vote/'+t.code);
 el('news').textContent='Escribí un país de la pista o su código.';
}
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault();if(await vote(el('chat').value))el('chat').value='';
};
el('admin').onclick=()=>el('login').showModal();
el('cancel').onclick=()=>el('login').close();
el('login').onclose=()=>el('access').reset();
el('access').onsubmit=async e=>{
 e.preventDefault();
 password=el('secret').value;
 el('login').close();
 el('panel').hidden=!password || !await post('admin/login');
 el('admin').hidden=!el('panel').hidden;
};
for(const id of ['play','reset','loop'])el(id).onclick=()=>post('admin/'+id);
el('duration').onchange=()=>post('admin/'+el('duration').value);
const stream=new EventSource('/events');
stream.onerror=()=>el('mode').textContent='RECONECTANDO';
stream.onmessage=e=>{
 const data=JSON.parse(e.data);
 el('mode').textContent='● EN LÍNEA';
 ({round,state,remaining}=data);
 el('loop').checked=data.loop; el('duration').value=data.duration;
 for(const t of teams)t.points=data.scores[t.code];
 draw();
 const sum=teams.reduce((n,t)=>n+t.points,0);
 if(previous!==state+round){
  previous=state+round;
  if(state==='done'){
   const top=Math.max(...teams.map(t=>t.points));
   const winners=teams.filter(t=>t.points===top).map(t=>t.name);
   say(!top?'Ronda sin votos.':(winners.length>1?'Empate entre ':'¡Ganó ')+winners.join(', ')+' con '+top+' votos.');
  }else say({ready:'Esperando al anfitrión.',running:'¡Votá por tu país! Tocá su bandera.',paused:'Carrera en pausa.'}[state]);
 }else if(sum>total && state==='running'){
  const t=teams.find(t=>t.code===data.last);
  if(t)say(t.flag+' '+t.name+' · '+t.points+(t.points===1?' voto':' votos'));
 }
 total=sum;
};
</script></html>
`;
