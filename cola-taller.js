/* Spotsline · Cola de tareas en vivo por persona · Taller (2026-12-09)
   Reemplaza la asignación por día: cada persona tiene una fila de tareas sin fecha (documento asignacion/cola) que el planificador
   ordena y que avanza sola con lo que se va registrando. Se guarda al instante (como las líneas de pintura y armado).
   - Planificación → Taller → Asignación de máquinas: tablero en vivo (qué hace ahora, ritmo y hora de fin, lo que sigue, lo hecho hoy, alertas).
   - Operario: le aparece la próxima tarea de su fila; la puede saltear diciendo por qué (queda avisado en el tablero).
   La planilla por día anterior sigue disponible desde el tablero. */
(function(){
  'use strict';
  var DOC='asignacion/cola', JI=6*60, JF=14*60, DI=10*60+25, DF=10*60+50;
  var CQ=window.CQ={d:null,ok:false,modo:null,ver:0,drag:null,abiertoSk:null};

  /* ---------- utilidades ---------- */
  function E(s){return typeof esc==='function'?esc(s):String(s==null?'':s)}
  function N(x){return typeof nf==='function'?nf(x):String(Math.round(x))}
  function hm(m){m=Math.max(0,Math.round(m));return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')}
  function reloj(m){m=Math.round(m);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
  function nowMin(){var d=new Date();return d.getHours()*60+d.getMinutes()}
  function nowStr(){return today()+' '+reloj(nowMin())}
  function diaCorto(f){var d=new Date(f+'T12:00:00');return ['dom','lun','mar','mié','jue','vie','sáb'][d.getDay()]+' '+String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')}
  function cuando(p){if(!p)return '';return (p.dia===today()?'':diaCorto(p.dia)+' ')+reloj(p.t)}
  function antes(a,b){return a.dia<b.dia||(a.dia===b.dia&&a.t<=b.t+0.5)}
  function wo(k){var p=String(k||'').split('|');var o=(S.ordenes||[]).find(function(z){return z.id===p[0]});var l=o&&o.lineas.find(function(z){return z.pieza===p[1]});var w=l&&l.ops.find(function(z){return z.seq==p[2]});return {o:o,l:l,w:w}}
  function txtDe(k){var r=wo(k);return r.o&&r.l&&r.w?('OP '+r.o.numero+' '+r.o.articulo+' · '+r.l.pieza+' · '+r.w.op):k}
  function faltaDe(k){var r=wo(k);if(!r.w||!r.o||(typeof abierta==='function'&&!abierta(r.o)))return 0;var p=S.prog&&S.prog.get?S.prog.get(woKey(r.o.id,r.l.pieza,r.w.seq)):null;return Math.max(0,r.l.cant-(p?p.qty:0))}
  function prepDe(k){var r=wo(k);if(!r.w)return 0;var v=+r.w.prep;if(!(v>0)){try{var mo=typeof opsMaestroLinea==='function'?opsMaestroLinea(r.o,r.l):null;var mw=mo&&(mo.find(function(x){return x.seq==r.w.seq&&x.op===r.w.op})||mo.find(function(x){return x.op===r.w.op}));v=+(mw&&mw.prep)||0}catch(e){v=0}}
    if(!(v>0)){var TT_=(S.M.centros&&S.M.centros.tipos)||{};v=+((TT_[r.w.tipo]||{}).prep)||0}return v>0?v:0}
  function esTaller(m){return !!m&&(S.M.centros&&S.M.centros.items||[]).some(function(c){return c.codigo===m})}
  function laborable(f){try{return (GR.isWork(f)||(typeof diasExtra==='function'&&diasExtra().includes(f)))&&!(GR.sinProd&&GR.sinProd(f))}catch(e){return true}}
  function proxHabil(f){return ASG.proxHabil(f)}
  function ausente(pid,f){try{var h=S.horas?estadoHoras(pid,f):null;return !!(h&&h.aus)}catch(e){return false}}
  function hxHoy(x){return x&&x.hx&&x.hx.f===today()?(+x.hx.h||0):0}
  function items(){return (CQ.d&&CQ.d.items)||{}}
  var _eh={k:null,r:null};function entHoy(){var k=(typeof DV!=='undefined'?DV:0)+':'+today()+':'+Math.floor(Date.now()/60000);if(_eh.k!==k){var h=today();_eh={k:k,r:entries().filter(function(e){return e.fecha===h&&e.operario})}}return _eh.r}

  /* ---------- avance: lo hecho por la persona en cada tarea desde que se le cargó ---------- */
  var _av={v:-1,r:null};
  function calcular(){var key=(typeof DV!=='undefined'?DV:0)+':'+CQ.ver+':'+Math.floor(Date.now()/60000);if(_av.v===key&&_av.r)return _av.r;
    var IT=items();var d0='9999';for(var pid in IT)(IT[pid].tareas||[]).forEach(function(z){var f=String(z.desde||today()).slice(0,10);if(f<d0)d0=f});if(d0==='9999')d0=today();
    var por={};entries().forEach(function(e){if(e.tipo!=='prod'||!e.op_id||!e.operario||e.fecha<d0)return;var k=woKey(e.op_id,e.pieza,e.seq);var t=e.fecha+' '+(e.fin||e.ini||'00:00');(por[e.operario+'#'+k]=por[e.operario+'#'+k]||[]).push({t:t,q:+e.qty||0})});
    var pp={};entries().forEach(function(e){if(e.tipo!=='parada'||!e.operario||!e.motivo||!e.fin||e.fecha<d0)return;(pp[e.operario+'#'+e.motivo]=pp[e.operario+'#'+e.motivo]||[]).push({id:e.id,t:e.fecha+' '+e.fin})});
    var R={};for(var p in IT){var usado={},usP={};R[p]=(IT[p].tareas||[]).map(function(z){
        if(z.mot){var dn=(pp[p+'#'+z.mot]||[]).find(function(y){return y.t>=(z.desde||'0000')&&!usP[y.id]});if(dn)usP[dn.id]=1;return {z:z,w:null,h:dn?1:0,rem:dn?0:1,fin:!!dn,prep:true}}var L=por[p+'#'+z.ord]||[];var des=z.desde||'0000';var tot=0;L.forEach(function(x){if(x.t>=des)tot+=x.q});var u=usado[z.ord]||0;var h=Math.max(0,Math.min(+z.qty||0,tot-u));usado[z.ord]=u+h;
        var r=wo(z.ord);var falta=faltaDe(z.ord);var rem=Math.max(0,Math.min((+z.qty||0)-h,falta));return {z:z,w:r.w?{o:r.o,l:r.l,w:r.w,falta:falta}:null,h:h,rem:rem,fin:!(rem>0)}})}
    _av={v:key,r:R};return R}
  function pendientes(pid){return (calcular()[pid]||[]).filter(function(a){return !a.fin})}

  /* ---------- proyección: desde ahora, lo que está haciendo y después la fila en orden ---------- */
  function ritmo(pid){var ef=null;try{ef=oeeHoyOp(pid)}catch(e){}return ef>0?Math.min(1.5,Math.max(0.5,ef)):1}
  function proyectar(pid){var x=items()[pid]||{};var hx=hxHoy(x);var dias=[];var t0=today();var n=nowMin();
    var d=t0,t=n;if(!laborable(d)||ausente(pid,d)||n>=JF+hx*60){d=proxHabil(d);t=JI}else if(n<JI)t=JI;dias.push(d);
    var END=function(di){return JF+(dias[di]===t0?hx*60:0)};
    var norm=function(s){for(var g=0;g<400;g++){if(s.t>=END(s.di)-0.01){s.di++;if(!dias[s.di])dias[s.di]=proxHabil(dias[s.di-1]);s.t=JI;continue}if(s.t>=DI&&s.t<DF){s.t=DF;continue}break}};
    var avz=function(s,dur){norm(s);var a={dia:dias[s.di],t:s.t};var rem=dur;for(var g=0;g<400&&rem>0.01;g++){norm(s);var lim=END(s.di);if(s.t<DI)lim=Math.min(lim,DI);var k=Math.min(rem,lim-s.t);s.t+=k;rem-=k}return {ini:a,fin:{dia:dias[s.di],t:s.t}}};
    var maqs=(x.maq||[]).filter(esTaller);var dos=maqs.length>=2&&maqs.every(function(m){return centroTipo(m)==='TO'});var L=[{di:0,t:t},{di:0,t:t}];
    var P=pendientes(pid);var A=activasVivas().filter(function(a){return a.yo===pid});var rt=ritmo(pid);var cur=[],usados={};
    A.forEach(function(a){if(a.tipo!=='prod'||!a.op_id){cur.push({a:a,parada:true});return}var k=woKey(a.op_id,a.pieza,a.seq);var ix=-1;P.forEach(function(p,i){if(ix<0&&!usados[i]&&p.z.ord===k)ix=i});if(ix>=0)usados[ix]=1;
      var p=ix>=0?P[ix]:null;var r=wo(k);var seg=+(r.w&&r.w.seg)||0;var q=p?p.rem:faltaDe(k);var el=Math.max(0,minDesde(a.fecha,a.ini)-(a.pausa||0));var dur=seg?Math.max(0,q*seg/60/rt-el):0;var cz=corteHoy(x);if(cz!=null)dur=Math.min(dur,Math.max(0,cz-nowMin()));
      var ln=dos&&maqs.indexOf(a.maq)===1?1:0;var pr=avz(L[ln],dur);cur.push({a:a,p:p,k:k,q:q,el:el,seg:seg,ini:{dia:today(),t:toMin(a.ini)},fin:pr.fin,lane:ln})});
    if(corteHoy(x)!=null&&dias[0]===t0&&A.some(function(a){return a.tipo==='prod'})){if(!dias[1])dias[1]=proxHabil(dias[0]);[0,1].forEach(function(j){if(L[j].di<1)L[j]={di:1,t:JI}})}
    var rows=[];var pPrep=false;P.forEach(function(p,i){if(usados[i])return;var z=p.z;var seg=+(p.w&&p.w.w.seg)||+z.seg||0;var cm=p.h>0?0:(z.cm!=null&&z.cm!==''?Math.max(0,+z.cm||0):prepDe(z.ord));if(z.mot)cm=0;else if(pPrep&&!(z.cm!=null&&z.cm!==''))cm=0;var dur=z.mot?Math.max(0,+z.min||0):seg*p.rem/60+cm;pPrep=!!z.mot;
      var ln=0;if(dos){if(z.maq&&maqs.indexOf(z.maq)>=0)ln=maqs.indexOf(z.maq);else{var tp=p.w&&p.w.w.tipo;var c=[0,1].filter(function(j){return !tp||centroTipo(maqs[j])===tp});if(!c.length)c=[0,1];ln=c.length===1?c[0]:((L[0].di<L[1].di||(L[0].di===L[1].di&&L[0].t<=L[1].t))?0:1)}}
      var pr=avz(L[ln],dur);rows.push({p:p,i:i,seg:seg,cm:cm,dur:dur,ini:pr.ini,fin:pr.fin,lane:ln,maq:dos?maqs[ln]:null})});
    var fin=null;[0,1].forEach(function(j){if(j&&!dos)return;norm(L[j]);var f={dia:dias[L[j].di],t:L[j].t};if(!fin||antes(fin,f))fin=f});
    var carga=rows.reduce(function(s,r){return s+r.dur},0)+cur.reduce(function(s,c){return s+(c.parada?0:Math.max(0,(c.q*c.seg/60/rt)-c.el))},0);
    return {cur:cur,rows:rows,fin:fin,carga:carga,dos:dos,maqs:maqs,ritmo:rt,dias:dias}}

  /* ---------- guardar (al instante; se lee la versión más nueva antes de escribir) ---------- */
  function limpiar(d){var R=calcular();for(var p in d.items){var x=d.items[p];var hechos={};(R[p]||[]).forEach(function(a){if(a.fin&&a.z.id)hechos[a.z.id]=1});x.tareas=(x.tareas||[]).filter(function(z){return (z.ord||z.mot)&&(+z.qty||0)>0&&!hechos[z.id]});
      if(!(x.tareas.length||(x.maq||[]).some(Boolean)||x.hx))delete d.items[p]}}
  async function mut(fn,msg){try{var s=await S.db.doc(DOC).get();var d=s&&s.exists?JSON.parse(JSON.stringify(s.data())):{items:{}};d.items=d.items||{};if(fn(d)===false)return false;limpiar(d);
      d.act=new Date().toISOString();d.por=(typeof quienSoy==='function'?((quienSoy()||{}).quien||''):'');await S.db.doc(DOC).set(d);CQ.d=d;CQ.ver++;_av.v=-1;if(msg)toast(msg);pintar(true);return true}
    catch(e){console.error(e);toast('No se pudo guardar. Probá de nuevo.');return false}}
  function it(d,pid){return d.items[pid]||(d.items[pid]={maq:[],tareas:[]})}
  function buscar(d,id){for(var p in d.items){var T=d.items[p].tareas||[];for(var i=0;i<T.length;i++)if(T[i].id===id)return {pid:p,T:T,i:i,z:T[i]}}return null}

  /* armar la cola por primera vez con el plan guardado de hoy (o el último de los 14 días anteriores): lo que quedaba, descontando lo que ya se hizo hoy */
  async function armarDesdePlan(){var f=today(),D=null,fd=null;for(var i=0;i<=14&&!D;i++){var g=addDays(f,-i);try{var s=await S.db.doc('asignacion/'+g).get();if(s.exists&&Object.values(s.data().items||{}).some(function(x){return (x.tareas||[]).length})){D=s.data();fd=g}}catch(e){}}
    if(!D){toast('No encontré un plan guardado en los últimos 14 días');return}
    return mut(function(d){if(Object.values(d.items).some(function(x){return (x.tareas||[]).length})&&!confirm('La cola ya tiene tareas. ¿Reemplazarlas por el plan del '+fmtD(fd)+'?'))return false;d.items={};
      for(var pid in D.items){var x=D.items[pid];if(x.aus&&!(x.tareas||[]).length)continue;var y={maq:(x.maq||[]).filter(esTaller),tareas:[]};
        (x.tareas||[]).forEach(function(z){if(!z.ord||!(+z.qty>0))return;var n={id:newId(),ord:z.ord,txt:z.txt||txtDe(z.ord),qty:+z.qty,seg:+z.seg||0,desde:fd+' 00:00'};if(z.cm!=null&&z.cm!=='')n.cm=+z.cm;if(z.maq)n.maq=z.maq;y.tareas.push(n)});
        if(y.tareas.length||y.maq.length)d.items[pid]=y}d.origen={plan:fd,ts:new Date().toISOString()}},'Cola armada con el plan del '+fmtD(fd))}

  /* ---------- alertas ---------- */
  function alertas(){if(!CQ.d)return [];var out=[];var n=nowMin();var hoy=today();if(!laborable(hoy))return out;var IT=items();var A=activasVivas();var E0=entHoy();
    var gente={};for(var p in IT)gente[p]=1;A.forEach(function(a){if(a.yo&&esTaller(a.maq))gente[a.yo]=1});
    Object.keys(gente).forEach(function(pid){if(areaDe(pid,hoy)!=='taller'&&!(IT[pid]&&(IT[pid].tareas||[]).length))return;if(ausente(pid,hoy))return;var x=IT[pid]||{};var fin=JF+hxHoy(x)*60;if(n<JI||n>=fin)return;
      var Ap=A.filter(function(a){return a.yo===pid});var Ep=E0.filter(function(e){return e.operario===pid});if(!Ap.length&&!Ep.length)return;
      var par=Ap.find(function(a){return a.tipo!=='prod'});if(par){var mo=typeof motivo==='function'?motivo(par.motivo):null;var m=minDesde(par.fecha,par.ini);var ct=mo&&mo.categoria;var lim=ct==='pausa'?1e9:ct==='preparacion'?45:ct==='auxiliar'?30:10;if(m>=lim)out.push({t:'parado',pid:pid,txt:(ct==='preparacion'?'en preparación: ':ct==='auxiliar'?'en tarea auxiliar: ':'parado: ')+((mo&&mo.nombre)||par.motivoTxt||'parada')+' hace '+m+' min'})}
      else if(!Ap.length){var u=Ep.reduce(function(a,e){var t=toMin(e.fin);return t!=null&&t>a?t:a},-1);if(u>=0&&n-u>=15&&!(u>=DI&&u<DF&&n<DF+15))out.push({t:'parado',pid:pid,txt:'sin registro abierto desde las '+reloj(u)})}
      var Pp=proyectar(pid);var rest=Pp.carga;if(Ap.some(function(a){return a.tipo==='prod'})&&rest<=60&&!Pp.rows.length)out.push({t:'vacio',pid:pid,txt:rest<=1?'termina en cualquier momento y no tiene nada más cargado':'le quedan ≈ '+Math.round(rest)+' min de trabajo y no tiene nada más cargado'});
      else if(!Ap.length&&!Pp.rows.length&&Ep.length)out.push({t:'vacio',pid:pid,txt:'no tiene tareas cargadas'});
      var pm=Ep.filter(function(e){return e.tipo==='prod'}).reduce(function(s,e){return s+(+e.min||0)},0);var ef=null;try{ef=oeeHoyOp(pid)}catch(e){}if(pm>=60&&ef!=null&&ef<0.7)out.push({t:'lento',pid:pid,txt:'va al '+Math.round(ef*100)+'% del estándar hoy'});
      ((x.tareas)||[]).forEach(function(z){if(z.salto&&String(z.salto.ts||'').slice(0,10)===hoy)out.push({t:'salto',pid:pid,txt:'salteó '+(z.txt||txtDe(z.ord)).replace(/^OP /,'OP ')+(z.salto.motivo?' ('+z.salto.motivo+')':'')})})});
    return out}
  var TIT={vacio:'Se quedan sin trabajo cargado',parado:'Parados o demorados',lento:'Por debajo del estándar',salto:'Saltearon una tarea'};
  function alertasHtml(L){if(!L.length)return '';var g={};L.forEach(function(a){(g[a.t]=g[a.t]||[]).push(a)});
    return '<div class="banner" style="margin-bottom:14px;border:2px solid var(--lamp)">'+['vacio','parado','lento','salto'].filter(function(k){return g[k]}).map(function(k){return '<div style="margin:2px 0"><b>'+TIT[k]+'</b><ul style="margin:4px 0 6px;padding-left:18px">'+g[k].map(function(a){return '<li><b>'+E(persona(a.pid))+'</b>: '+E(a.txt)+'</li>'}).join('')+'</ul></div>'}).join('')+'</div>'}

  /* ---------- tablero ---------- */
  var CSS='#tpC .cqg{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:12px;margin-top:10px}@media(max-width:520px){#tpC .cqg{grid-template-columns:1fr}}'+
    '#tpC .cqc{border:1px solid var(--line,#dedad0);border-radius:10px;padding:10px 12px;background:var(--panel,#fff)}#tpC .cqh{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap}'+
    '#tpC .cqh b.nm{font-size:16px}#tpC .cqm select{width:auto;padding:2px 4px;font-size:13px}#tpC .cqs{display:inline-block;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600;color:#fff}'+
    '#tpC .cqs.ok{background:#1d8753}#tpC .cqs.bad{background:#c43f2c}#tpC .cqs.idle{background:#8a8577}#tpC .cqs.prep{background:#b07a00}#tpC .cqnow.prep{border-left-color:#b07a00}#tpC .cqnow{margin:8px 0;padding:8px 10px;border-radius:8px;background:var(--panel2,#f6f4ef);border-left:4px solid #1d8753}'+
    '#tpC .cqnow.bad{border-left-color:#c43f2c}#tpC .cqnow.idle{border-left-color:#8a8577}#tpC h4{margin:10px 0 4px;font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}'+
    '#tpC table.cqt{width:100%;border-collapse:collapse}#tpC .cqt td{padding:4px 4px;border-top:1px solid var(--line,#e6e2d8);vertical-align:middle;font-size:13px}#tpC .cqt tr[draggable]{cursor:grab}#tpC .cqt tr.dov td{border-top:3px solid #e0a800}'+
    '#tpC .cqt input{width:72px;padding:2px 4px}#tpC .cqt input.cm{width:46px}#tpC .cqb{display:inline-flex;gap:3px}#tpC .cqb .btn{padding:1px 7px;min-width:26px;font-size:12px;line-height:18px}'+
    '#tpC .cqd{font-size:12.5px;color:var(--muted)}#tpC .cqbar{height:7px;background:#ece8df;border-radius:4px;overflow:hidden;margin-top:4px}#tpC .cqbar i{display:block;height:100%;background:#1d8753}#tpC .cqdrop{min-height:8px}';
  function opcionesMaq(v){var C=(S.M.centros&&S.M.centros.items)||[];return '<option value="">–</option>'+C.map(function(c){return '<option'+(c.codigo===v?' selected':'')+'>'+E(c.codigo)+'</option>'}).join('')}
  function gente(){var IT=items();var hoy=today();var A=activasVivas();var ids={};(S.M.personal&&S.M.personal.items||[]).forEach(function(p){if(p.activo===false)return;if(areaDe(p.id,hoy)==='taller'||IT[p.id]||A.some(function(a){return a.yo===p.id&&esTaller(a.maq)}))ids[p.id]=p});
    return Object.values(ids).sort(function(a,b){return a.nombre.localeCompare(b.nombre,'es')})}
  function enCola(k){var s=0;var R=calcular();for(var p in R)R[p].forEach(function(a){if(!a.fin&&a.z.ord===k)s+=a.rem});return s}

  function ultimaTarea(pid){var L=entries().filter(function(e){return e.tipo==='prod'&&e.operario===pid&&e.op_id});if(!L.length)return null;var t=function(e){return e.fecha+' '+(e.fin||e.ini||'')};var mx='';L.forEach(function(e){if(t(e)>mx)mx=t(e)});var last=L.filter(function(e){return t(e)===mx});var g=last[0].grupo;if(g)last=L.filter(function(e){return e.grupo===g});return last}
  /* tareas sin orden (2026-12-15): cambio de matriz / preparación en la fila del operario. Se da por hecha cuando el operario registra una parada con ese motivo después de cargarla. */
  function motPrep(){var M=(S.M.motivos&&S.M.motivos.items)||{};return Object.keys(M).map(function(k){var m=M[k];return {id:m.id||k,nombre:m.nombre||k,cat:m.categoria}}).filter(function(m){return m.cat==='preparacion'||/matriz/i.test(m.nombre)}).sort(function(a,b){return a.id<b.id?-1:1})}
  /* tiempo del último cambio con ese motivo: primero en las máquinas del operario, después del mismo operario, después de cualquiera */
  function prepUlt(mid,pid){var ms=((items()[pid]||{}).maq||[]).filter(Boolean);var L=entries().filter(function(e){return e.tipo==='parada'&&e.motivo===mid&&+e.min>0&&e.fin});var t=function(e){return e.fecha+' '+e.fin};L.sort(function(a,b){return t(a)<t(b)?1:-1});
    var u=L.find(function(e){return ms.indexOf(e.centro)>=0})||L.find(function(e){return e.operario===pid})||L[0];if(!u)return {min:20,ref:'sin historial: 20 min por defecto'};
    var quien=typeof persona==='function'?persona(u.operario):'';return {min:Math.round(+u.min),ref:'último: '+Math.round(+u.min)+' min el '+(typeof fmtD==='function'?fmtD(u.fecha):u.fecha)+(u.centro?' en '+u.centro:'')+(quien&&u.operario!==pid?' ('+quien+')':'')}}
  function filaPrep(r,z,ed){return '<tr'+(ed?' draggable="true" data-cqr="'+E(z.id)+'"':'')+'><td class="cqd" style="white-space:nowrap">'+(ed?'<span style="opacity:.55;cursor:grab">⋮⋮</span> ':'')+(r.maq?'<b>'+E(r.maq)+'</b> ':'')+E(cuando(r.ini))+'–'+E(cuando(r.fin))+'</td>'+
      '<td><span class="pill lamp">preparación</span> <b>'+E(z.txt)+'</b>'+(ed?'<br><input data-cqo="'+E(z.id)+'" value="'+E(z.obs||'')+'" placeholder="Matriz / detalle (opcional)" style="width:220px;max-width:100%;padding:2px 4px;margin-top:2px">':(z.obs?' · '+E(z.obs):''))+'</td>'+
      '<td style="white-space:nowrap"><input type="number" min="0" step="5" data-cqpm="'+E(z.id)+'" value="'+Math.round(+z.min||0)+'" '+(ed?'':'disabled')+' title="Minutos estimados del cambio"> <span class="cqd">min</span>'+(z.ref?'<div class="cqd">'+E(z.ref)+'</div>':'')+'</td>'+
      '<td style="white-space:nowrap">'+(ed?'<span class="cqb"><button class="btn" data-cqu="'+E(z.id)+'" title="Antes">▲</button><button class="btn" data-cqdn="'+E(z.id)+'" title="Después">▼</button></span> <button class="btn link" data-cqx="'+E(z.id)+'">quitar</button>':'')+'</td></tr>'}
  /* cerrar un registro abierto desde la asignación (2026-12-17): usa el mismo cierre de Planta en vivo (cantidad, hora de fin) */
  function btnCer(a,blk){return (S.canPlan||S.puedeEditar)&&a&&a.id&&typeof cerrarActiva==='function'?(blk?'<div style="margin-top:4px">':' ')+'<button class="btn link" style="padding-left:0" data-cqcl="'+E(a.id)+'" title="Cerrar este registro: cantidad hecha y hora de fin">cerrar</button>'+(blk?'</div>':''):''}
  /* hora de corte de hoy (2026-12-17): el planificador indica hasta qué hora sigue con lo que está haciendo; la fila arranca el próximo día hábil */
  function corteHoy(x){return x&&x.corte&&x.corte.f===today()&&x.corte.h?toMin(x.corte.h):null}
  function tarjeta(p,PR,prevMap){var pid=p.id;var x=items()[pid]||{};var ed=!!S.canPlan;var maq=(x.maq||[]);var A=activasVivas().filter(function(a){return a.yo===pid});
    if(!maq.some(Boolean)){var am=[];A.forEach(function(a){if(esTaller(a.maq)&&am.indexOf(a.maq)<0)am.push(a.maq)});maq=am}
    var aus=ausente(pid,today());var hoy=today();var Eh=entHoy().filter(function(e){return e.operario===pid});
    var st,cls;var par=PR.cur.find(function(c){return c.parada});var pr=PR.cur.filter(function(c){return !c.parada});
    if(aus){st='no vino';cls='idle'}else if(par){var mo=typeof motivo==='function'?motivo(par.a.motivo):null;var ct=mo&&mo.categoria;st=ct==='pausa'?'en pausa':ct==='preparacion'?'en preparación':ct==='auxiliar'?'tarea auxiliar':'parado';cls=ct==='pausa'?'idle':(ct==='preparacion'||ct==='auxiliar')?'prep':'bad'}else if(pr.length){st='trabajando';cls='ok'}else{st='sin registro';cls='idle'}
    var ef=null;try{ef=oeeHoyOp(pid)}catch(e){}
    var h='<div class="cqc" data-cqp="'+E(pid)+'"><div class="cqh"><div><b class="nm">'+E(p.nombre)+'</b> <span class="cqs '+cls+'">'+st+'</span>'+(ef!=null?' <span class="pill '+(ef>=0.85?'good':ef<0.7?'bad':'')+'" title="OEE de hoy de lo que terminó; se usa como ritmo para calcular a qué hora termina lo que está haciendo">ritmo hoy '+Math.round(ef*100)+'%</span>':'')+'</div>'+
      '<div class="cqm">'+(ed?'<select data-cqm="'+E(pid)+'|0">'+opcionesMaq(maq[0]||'')+'</select> <select data-cqm="'+E(pid)+'|1">'+opcionesMaq(maq[1]||'')+'</select>':'<b>'+E(maq.filter(Boolean).join(' + ')||'sin máquina')+'</b>')+'</div></div>';
    /* ahora */
    if(par){var mo2=typeof motivo==='function'?motivo(par.a.motivo):null;h+='<div class="cqnow '+(cls==='bad'?'bad':cls==='prep'?'prep':'idle')+'"><b>'+E((mo2&&mo2.nombre)||par.a.motivoTxt||'Parada')+'</b> <span class="cqd">desde las '+E(par.a.ini)+' ('+minDesde(par.a.fecha,par.a.ini)+' min)'+(par.a.maq?' · '+E(par.a.maq):'')+'</span>'+btnCer(par.a)+'</div>'}
    pr.forEach(function(c){var r=wo(c.k);var tot=c.p?(+c.p.z.qty||0):null;var hh=c.p?c.p.h:0;var pct=tot?Math.min(100,hh/tot*100):0;
      h+='<div class="cqnow"><b>'+E(r.o?('OP '+r.o.numero+' '+r.o.articulo):(c.a.op_numero?'OP '+c.a.op_numero+' '+(c.a.articulo||''):'Orden'))+'</b> · '+E(c.a.pieza||'')+' · '+E((r.w&&r.w.op)||c.a.paso||'')+(c.a.maq?' <span class="pill">'+E(c.a.maq)+'</span>':'')+(c.p?'':' <span class="pill lamp" title="Lo que está haciendo no está en su fila de tareas">fuera de la cola</span>')+
        '<div class="cqd">desde las '+E(c.a.ini)+' ('+hm(c.el)+' h) · '+(tot?'hechas '+N(hh)+' de '+N(tot)+' · faltan '+N(c.q):'faltan '+N(c.q)+' en la orden')+(c.seg?' · <b>termina ≈ '+E(cuando(c.fin))+'</b>':' · sin tiempo estándar')+'</div>'+(tot?'<div class="cqbar"><i style="width:'+pct.toFixed(1)+'%"></i></div>':'')+(c===pr[0]?(ed?'<div class="cqd" style="margin-top:4px">Sigue con esto hoy hasta las <input type="time" data-cqhc="'+E(pid)+'" value="'+E(corteHoy(x)!=null?x.corte.h:'')+'" style="width:100px;padding:1px 4px" title="Si lo cargás, lo que sigue de la fila arranca el próximo día hábil">'+(corteHoy(x)!=null?' <span class="pill lamp">la fila sigue el próximo día hábil</span>':'')+'</div>':(corteHoy(x)!=null?'<div class="cqd">sigue con esto hoy hasta las '+E(x.corte.h)+'</div>':'')):'')+btnCer(c.a,true)+'</div>'});
    if(!par&&!pr.length&&!aus){var u=Eh.reduce(function(a,e){return (e.fin||'')>a?e.fin:a},'');h+='<div class="cqnow idle"><span class="cqd">'+(u?'No tiene nada abierto. Su último registro terminó a las '+E(u)+'.':'Todavía no registró nada hoy.')+'</span></div>'}
    /* última tarea (desde 2026-12-14): si no está produciendo, lo último que hizo y si quedó pendiente de terminar */
    if(!pr.length){var LT=ultimaTarea(pid);var vist={};(LT||[]).forEach(function(e){var k=woKey(e.op_id,e.pieza,e.seq);if(vist[k])return;vist[k]=1;var r=wo(k);var falta=faltaDe(k);var tot=0;entries().forEach(function(y){if(y.tipo==='prod'&&y.operario===pid&&y.op_id===e.op_id&&y.pieza===e.pieza&&y.seq==e.seq)tot+=+y.qty||0});
      var enFila=pendientes(pid).some(function(a){return a.z.ord===k});var cuandoU=(e.fecha===hoy?'hoy':(typeof fmtD==='function'?fmtD(e.fecha):e.fecha))+(e.fin?' hasta las '+e.fin:'');
      h+='<div class="cqnow '+(falta>0?'prep':'idle')+'"><span class="cqd">Última tarea:</span> <b>'+E(r.o?('OP '+r.o.numero+' '+r.o.articulo):('OP '+(e.op_numero||'')+' '+(e.articulo||'')))+'</b> · '+E(e.pieza||'')+' · '+E((r.w&&r.w.op)||e.paso||'')+(e.centro?' <span class="pill">'+E(e.centro)+'</span>':'')+' '+(falta>0?'<span class="pill lamp">pendiente de terminar</span>':'<span class="pill">terminada</span>')+
        '<div class="cqd">'+E(cuandoU)+' · hizo '+N(tot)+(falta>0?' · faltan '+N(falta)+' en la orden'+(enFila?' · está en su fila':''):'')+'</div>'+(ed&&falta>0&&!enFila?'<button class="btn sec sm" data-cqlt="'+E(pid+'|'+k)+'" style="margin-top:4px">Ponerla primera en su fila</button>':'')+'</div>'})}
    /* lo que sigue */
    h+='<h4>Sigue'+(PR.rows.length?' · '+PR.rows.length+(PR.rows.length===1?' tarea':' tareas')+' · '+hm(PR.carga)+' h · termina '+E(cuando(PR.fin)):'')+'</h4>';
    if(PR.rows.length){h+='<table class="cqt" data-cqtp="'+E(pid)+'">'+PR.rows.map(function(r,ix){var z=r.p.z;var w=r.p.w;if(z.mot)return filaPrep(r,z,ed);var sk=z.salto?'<span class="pill lamp" title="'+E('La salteó '+persona(z.salto.por)+' el '+String(z.salto.ts||'').slice(0,16).replace('T',' '))+'">salteada'+(z.salto.motivo?': '+E(z.salto.motivo):'')+'</span> ':'';
        var mas=w&&enCola(z.ord)>w.falta?'<span class="pill lamp" title="Entre todas las filas hay más de lo que falta de la orden">en cola más de lo que falta ('+N(w.falta)+')</span> ':'';
        var fp=prevMap(z.ord,r.fin,r.p.rem);var fps=fp?'<span class="pill bad" title="'+E('Hacen falta '+N(r.p.rem)+' piezas que ya hayan pasado por '+fp.op+'. Hay '+N(fp.disp)+' esperando y '+N(fp.plan)+' en cola de '+fp.op+' que terminan antes.')+'">falta '+E(fp.op)+': alcanza para '+N(fp.disp+fp.plan)+'</span> ':'';
        return '<tr'+(ed?' draggable="true" data-cqr="'+E(z.id)+'"':'')+'><td class="cqd" style="white-space:nowrap">'+(ed?'<span style="opacity:.55;cursor:grab">⋮⋮</span> ':'')+(r.maq?'<b>'+E(r.maq)+'</b> ':'')+E(cuando(r.ini))+'–'+E(cuando(r.fin))+'</td>'+
          '<td>'+E(w?txtDe(z.ord):(z.txt||z.ord))+' '+sk+mas+fps+(r.seg?'':'<span class="pill bad">sin tiempo</span>')+(w&&w.o&&w.o.notas?' <span class="pill lamp" title="Observación de la orden">Obs.: '+E(w.o.notas)+'</span>':'')+(r.p.h?'<div class="cqd">ya hizo '+N(r.p.h)+' de '+N(z.qty)+'</div>':'')+'</td>'+
          '<td style="white-space:nowrap"><input type="number" min="0" step="1" data-cqq="'+E(z.id)+'" value="'+r.p.rem+'" '+(ed?'':'disabled')+' title="Cuántas le quedan por hacer"> <span class="cqd">'+hm(r.dur)+' h</span><br><label class="cqd" title="Cambio de matriz o preparación antes de esta tarea">cambio <input class="cm" type="number" min="0" step="1" data-cqc="'+E(z.id)+'" value="'+Math.round(r.cm)+'" '+(ed?'':'disabled')+'> min</label>'+
          (PR.dos&&ed?'<br><select data-cqk="'+E(z.id)+'" style="width:auto;padding:1px;font-size:12px"><option value="">máquina: auto</option>'+PR.maqs.map(function(m){return '<option'+(z.maq===m?' selected':'')+'>'+E(m)+'</option>'}).join('')+'</select>':'')+'</td>'+
          '<td style="white-space:nowrap">'+(ed?'<span class="cqb"><button class="btn" data-cqu="'+E(z.id)+'" title="Antes">▲</button><button class="btn" data-cqdn="'+E(z.id)+'" title="Después">▼</button></span> <button class="btn link" data-cqx="'+E(z.id)+'">quitar</button>':'')+'</td></tr>'}).join('')+'</table>'}
    else h+='<p class="note cqdrop" data-cqtp="'+E(pid)+'" style="margin:4px 0">'+(ed?'Sin tareas en la fila. Agregá una o arrastrá una de otra persona.':'Sin tareas en la fila.')+'</p>';
    /* agregar */
    if(ed){var ms=maq.filter(esTaller);if(ms.length){var tipos=[];ms.forEach(function(m){var t=centroTipo(m);if(t&&tipos.indexOf(t)<0)tipos.push(t)});var opts=[];
        tipos.forEach(function(t){workordersFor(t).forEach(function(w){var k=woKey(w.o.id,w.l.pieza,w.w.seq);var libre=Math.max(0,w.falta-enCola(k));if(!(libre>0))return;opts.push('<option value="'+E(k)+'">'+E(tipoNombre(t)+' · OP '+w.o.numero+' '+w.o.articulo+' '+w.l.pieza+' · '+w.w.op+' · faltan '+N(libre)+(w.w.seg?'':' · sin tiempo'))+'</option>')})});
        var prepO=motPrep().map(function(m){return '<option value="M:'+E(m.id)+'">'+E(m.nombre)+'</option>'});
        h+='<div style="margin-top:6px">'+'<select data-cqa="'+E(pid)+'" style="max-width:100%"><option value="">+ Agregar tarea…</option>'+opts.join('')+(prepO.length?'<optgroup label="Cambio de matriz / preparación (sin orden)">'+prepO.join('')+'</optgroup>':'')+'</select>'+(opts.length?'':' <span class="note">No hay órdenes pendientes para '+E(ms.join(' / '))+'</span>')+
          ' <label class="cqd" style="white-space:nowrap" title="Horas extra de hoy">extra hoy <input type="number" min="0" max="6" step="1" data-cqh="'+E(pid)+'" value="'+hxHoy(x)+'" style="width:48px;padding:2px 4px"> h</label></div>'}
      else h+='<p class="note" style="margin:6px 0 0">Elegí una máquina arriba para poder cargarle tareas.</p>'}
    /* hecho hoy */
    var g={};Eh.forEach(function(e){if(e.tipo!=='prod')return;var k=(e.op_numero?'OP '+e.op_numero+' ':'')+(e.articulo||'')+' · '+(e.pieza||'')+' · '+(e.paso||'');var y=g[k]||(g[k]={q:0,m:0,s:0});y.q+=+e.qty||0;y.m+=+e.min||0;y.s+=+e.std_min||0});var gk=Object.keys(g);
    if(gk.length)h+='<h4>Hecho hoy</h4><div class="cqd">'+gk.map(function(k){var y=g[k];return E(k)+': <b>'+N(y.q)+'</b>'+(y.m&&y.s?' ('+Math.round(y.s/y.m*100)+'%)':'')}).join('<br>')+'</div>';
    return h+'</div>'}

  function pintar(force){var el=document.getElementById('tpC');if(!el||el.classList.contains('hide'))return;if(CQ.drag)return;
    var ae=document.activeElement;if(!force&&ae&&el.contains(ae)&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName))return;
    var sy=window.scrollY;var ed=!!S.canPlan;
    if(!CQ.ok){el.innerHTML='<div class="panel"><p class="note">Cargando la cola…</p></div>';return}
    var P=gente();var PRS={};P.forEach(function(p){PRS[p.id]=proyectar(p.id)});
    /* paso anterior: piezas que ya pasaron por la operación previa + lo que está en cola de esa operación y termina antes */
    var finPor={};P.forEach(function(p){PRS[p.id].rows.forEach(function(r){(finPor[r.p.z.ord]=finPor[r.p.z.ord]||[]).push({fin:r.fin,q:r.p.rem})});PRS[p.id].cur.forEach(function(c){if(c.k&&c.fin)(finPor[c.k]=finPor[c.k]||[]).push({fin:c.fin,q:c.q})})});
    var prevMap=function(k,ini,need){var r=wo(k);if(!r.w||!r.l)return null;var ops=r.l.ops.slice().sort(function(a,b){return a.seq-b.seq});var ix=ops.findIndex(function(w){return w.seq==r.w.seq});if(ix<=0)return null;var pw=ops[ix-1];
      var gP=S.prog.get(woKey(r.o.id,r.l.pieza,pw.seq)),gT=S.prog.get(woKey(r.o.id,r.l.pieza,r.w.seq));var disp=Math.max(0,(gP?gP.qty:0)-(gT?gT.qty:0));var kP=woKey(r.o.id,r.l.pieza,pw.seq);
      var plan=0;(finPor[kP]||[]).forEach(function(x){if(antes(x.fin,ini))plan+=x.q});if(need<=disp+plan)return null;return {op:pw.op,disp:disp,plan:Math.round(plan)}};
    var AL=alertas();var hayCola=CQ.d&&Object.values(items()).some(function(x){return (x.tareas||[]).length});
    var head='<style>'+CSS+'</style><div class="panel"><div class="row" style="justify-content:space-between;align-items:flex-end;gap:8px;flex-wrap:wrap"><div><h2 style="margin:0">Asignación en vivo · Taller</h2><p class="note" style="margin:4px 0 0">Cada persona tiene su fila de tareas, sin fecha: lo que no termina hoy sigue mañana. Se guarda al instante. Arrastrá las tareas para ordenarlas o pasarlas a otra persona. Los horarios salen del estándar de la ruta (jornada 06:00 a 14:00, desayuno 10:25 a 10:50); lo que está haciendo ahora se calcula a su ritmo de hoy.</p></div>'+
      '<div class="row" style="gap:6px">'+(ed?'<button class="btn sec sm" id="cqArmar" title="Reemplaza la cola por lo que quedaba del último plan por día guardado">Traer del plan por día</button>':'')+(ed?'<button class="btn sm" id="cqPlanA" title="Propone la fila de todos: primero Cencosud y Falabella, después el pedido más antiguo, juntando lo del mismo formato">Plan automático</button>':'')+'<button class="btn sec sm" id="cqPrint">Imprimir</button><button class="btn sec sm" id="cqDia">Planilla por día (anterior)</button></div></div>'+
      (CQ.d&&CQ.d.act?'<p class="note" style="margin:6px 0 0">Último cambio '+E(new Date(CQ.d.act).toLocaleString('es-AR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))+(CQ.d.por?' por '+E(CQ.d.por):'')+'</p>':'')+'</div>';
    el.innerHTML=head+alertasHtml(AL)+(hayCola||ed?'':'<p class="note">Todavía no hay tareas cargadas.</p>')+'<div class="cqg">'+P.map(function(p){return tarjeta(p,PRS[p.id],prevMap)}).join('')+'</div>';
    bind(el);requestAnimationFrame(function(){if(Math.abs(window.scrollY-sy)>2)window.scrollTo(0,sy)})}

  function bind(el){
    var q=function(s){return el.querySelectorAll(s)};
    var b1=el.querySelector('#cqDia');if(b1)b1.onclick=function(){CQ.modo='dia';TT.show()};
    var b2=el.querySelector('#cqArmar');if(b2)b2.onclick=function(){armarDesdePlan()};
    var b3=el.querySelector('#cqPrint');if(b3)b3.onclick=imprimir;
    var b4=el.querySelector('#cqPlanA');if(b4)b4.onclick=function(){if(window.PLANT&&PLANT.abrir)PLANT.abrir();else toast('Todavía se está cargando el plan automático')};
    q('[data-cqlt]').forEach(function(b){b.onclick=function(){var a=b.dataset.cqlt;var i=a.indexOf('|');var pid=a.slice(0,i),k=a.slice(i+1);var r=wo(k);var libre=Math.max(0,faltaDe(k)-enCola(k));if(!(libre>0)){toast('Lo que falta de esa tarea ya está en la fila de otra persona');return}
      mut(function(d){var x=it(d,pid);x.tareas=x.tareas||[];x.tareas.unshift({id:newId(),ord:k,txt:txtDe(k),qty:libre,seg:+(r.w&&r.w.seg)||0,desde:nowStr()})},'Tarea puesta primera en su fila')}});
    q('[data-cqm]').forEach(function(s){s.onchange=function(){var a=s.dataset.cqm.split('|');var cur=(items()[a[0]]||{}).maq||[];var auto=[];activasVivas().forEach(function(x){if(x.yo===a[0]&&esTaller(x.maq)&&auto.indexOf(x.maq)<0)auto.push(x.maq)});
      mut(function(d){var x=it(d,a[0]);var m=(x.maq&&x.maq.some(Boolean))?x.maq.slice():(cur.some(Boolean)?cur.slice():auto.slice());m[+a[1]]=s.value;x.maq=[m[0]||'',m[1]||''].filter(function(v,i){return v||i===0});if(!x.maq[0]&&x.maq[1])x.maq=[x.maq[1]];if(!x.maq.some(Boolean))x.maq=[]})}});
    q('[data-cqa]').forEach(function(s){s.onchange=function(){if(!s.value)return;var pid=s.dataset.cqa,k=s.value;
      if(k.indexOf('M:')===0){var mid=k.slice(2);var pu=prepUlt(mid,pid);var mo=(S.M.motivos&&S.M.motivos.items||{})[mid]||{};mut(function(d){var x=it(d,pid);x.tareas=x.tareas||[];x.tareas.push({id:newId(),mot:mid,txt:mo.nombre||'Preparación',min:pu.min,ref:pu.ref,qty:1,desde:nowStr()})},'Cambio de matriz agregado');return}var r=wo(k);var libre=Math.max(0,faltaDe(k)-enCola(k));
      mut(function(d){var x=it(d,pid);x.tareas=x.tareas||[];x.tareas.push({id:newId(),ord:k,txt:txtDe(k),qty:libre,seg:+(r.w&&r.w.seg)||0,desde:nowStr()});if(!(x.maq||[]).some(Boolean)){var m=[];activasVivas().forEach(function(a){if(a.yo===pid&&esTaller(a.maq)&&m.indexOf(a.maq)<0)m.push(a.maq)});x.maq=m}},'Tarea agregada')}});
    q('[data-cqq]').forEach(function(i){i.onchange=function(){var id=i.dataset.cqq;var a=null;var R=calcular();for(var p in R)R[p].forEach(function(y){if(y.z.id===id)a=y});var h=a?a.h:0;var v=Math.max(0,Math.round(+i.value||0));
      mut(function(d){var f=buscar(d,id);if(!f)return false;if(!v){f.T.splice(f.i,1);return}f.z.qty=h+v})}});
    q('[data-cqcl]').forEach(function(b){b.onclick=function(){var a=(S.activas||[]).find(function(x){return x.id===b.dataset.cqcl});if(a)cerrarActiva(a);else toast('Ese registro ya no está abierto')}});
    q('[data-cqc]').forEach(function(i){i.onchange=function(){var id=i.dataset.cqc;var v=Math.max(0,Math.round(+i.value||0));mut(function(d){var f=buscar(d,id);if(!f)return false;f.z.cm=v})}});
    q('[data-cqpm]').forEach(function(i){i.onchange=function(){var id=i.dataset.cqpm;var v=Math.max(0,Math.round(+i.value||0));mut(function(d){var f=buscar(d,id);if(!f)return false;f.z.min=v})}});
    q('[data-cqo]').forEach(function(i){i.onchange=function(){var id=i.dataset.cqo;var v=String(i.value||'').trim();mut(function(d){var f=buscar(d,id);if(!f)return false;if(v)f.z.obs=v;else delete f.z.obs})}});
    q('[data-cqk]').forEach(function(s){s.onchange=function(){var id=s.dataset.cqk;mut(function(d){var f=buscar(d,id);if(!f)return false;if(s.value)f.z.maq=s.value;else delete f.z.maq})}});
    q('[data-cqhc]').forEach(function(i){i.onchange=function(){var pid=i.dataset.cqhc;var v=i.value;mut(function(d){var x=it(d,pid);if(v){x.corte={f:today(),h:v};var need=Math.ceil((toMin(v)-JF)/60);if(need>0&&hxHoy(x)<need)x.hx={f:today(),h:Math.min(6,need)}}else delete x.corte},v?'Hoy sigue con esta tarea hasta las '+v:'Sin hora de corte')}});
    q('[data-cqh]').forEach(function(i){i.onchange=function(){var pid=i.dataset.cqh;var v=Math.max(0,Math.min(6,Math.round(+i.value||0)));mut(function(d){var x=it(d,pid);if(v)x.hx={f:today(),h:v};else delete x.hx})}});
    q('[data-cqx]').forEach(function(b){b.onclick=function(){var id=b.dataset.cqx;mut(function(d){var f=buscar(d,id);if(!f)return false;f.T.splice(f.i,1)},'Tarea quitada')}});
    var mover=function(id,dir){mut(function(d){var f=buscar(d,id);if(!f)return false;var R=calcular()[f.pid]||[];var pend={};R.forEach(function(a){if(!a.fin)pend[a.z.id]=1});var j=f.i+dir;while(j>=0&&j<f.T.length&&!pend[f.T[j].id])j+=dir;if(j<0||j>=f.T.length)return false;var t=f.T[j];f.T[j]=f.z;f.T[f.i]=t})};
    q('[data-cqu]').forEach(function(b){b.onclick=function(){mover(b.dataset.cqu,-1)}});q('[data-cqdn]').forEach(function(b){b.onclick=function(){mover(b.dataset.cqdn,1)}});
    /* arrastrar */
    var soltar=function(src,dstPid,beforeId){CQ.drag=null;if(!src||src===beforeId)return pintar(true);var R=calcular();var rem=null;for(var p in R)R[p].forEach(function(a){if(a.z.id===src)rem=a.rem});
      mut(function(d){var f=buscar(d,src);if(!f)return false;var z=f.T.splice(f.i,1)[0];var x=it(d,dstPid);x.tareas=x.tareas||[];if(f.pid!==dstPid){delete z.maq;delete z.salto;if(rem!=null)z.qty=rem;z.desde=nowStr()}
        var ib=beforeId?x.tareas.findIndex(function(t){return t.id===beforeId}):-1;if(ib<0)x.tareas.push(z);else x.tareas.splice(ib,0,z)},null)};
    q('tr[data-cqr]').forEach(function(tr){tr.addEventListener('dragstart',function(ev){if(ev.target&&/INPUT|SELECT|BUTTON/.test(ev.target.tagName)){ev.preventDefault();return}CQ.drag=tr.dataset.cqr;ev.dataTransfer.effectAllowed='move';try{ev.dataTransfer.setData('text/plain',CQ.drag)}catch(e){}tr.style.opacity='.45'});
      tr.addEventListener('dragend',function(){tr.style.opacity='';q('.dov').forEach(function(x){x.classList.remove('dov')});setTimeout(function(){if(CQ.drag){CQ.drag=null;pintar(true)}},50)});
      tr.addEventListener('dragover',function(ev){if(!CQ.drag)return;ev.preventDefault();tr.classList.add('dov')});tr.addEventListener('dragleave',function(){tr.classList.remove('dov')});
      tr.addEventListener('drop',function(ev){ev.preventDefault();ev.stopPropagation();var c=tr.closest('[data-cqp]');soltar(CQ.drag,c&&c.dataset.cqp,tr.dataset.cqr)})});
    q('[data-cqp]').forEach(function(c){c.addEventListener('dragover',function(ev){if(CQ.drag)ev.preventDefault()});c.addEventListener('drop',function(ev){if(!CQ.drag)return;ev.preventDefault();soltar(CQ.drag,c.dataset.cqp,null)})})}

  function imprimir(){var P=gente();var pr=document.getElementById('prt');if(!pr){pr=document.createElement('div');pr.id='prt';document.body.appendChild(pr)}
    var bl=P.map(function(p){var PR=proyectar(p.id);var x=items()[p.id]||{};if(!PR.rows.length&&!PR.cur.length)return '';
      var filas=PR.cur.filter(function(c){return !c.parada}).map(function(c){return '<tr><td>ahora → '+E(cuando(c.fin))+'</td><td><b>'+E(txtDe(c.k))+'</b> (en curso)</td><td class="n">'+N(c.q)+'</td><td></td></tr>'}).join('')+PR.rows.map(function(r){return '<tr><td>'+E(cuando(r.ini))+'–'+E(cuando(r.fin))+'</td><td>'+E(txtDe(r.p.z.ord))+'</td><td class="n"><b>'+N(r.p.rem)+'</b></td><td class="n">'+hm(r.dur)+'</td></tr>'}).join('');
      return '<div class="ap"><div class="ah"><span class="an">'+E(p.nombre)+'</span><span class="am">'+E((x.maq||[]).filter(Boolean).join(' + ')||'')+'</span><span class="ahs">termina '+E(cuando(PR.fin))+'</span></div><table class="at"><tr><th style="width:22%">Horario</th><th>Tarea</th><th class="n" style="width:12%">Cantidad</th><th class="n" style="width:9%">Horas</th></tr>'+filas+'</table></div>'}).join('');
    pr.innerHTML='<style>#prt .ap{border:1.5px solid #000;border-radius:6px;padding:8px 10px;margin:0 0 10px;page-break-inside:avoid;break-inside:avoid}#prt .ah{display:flex;gap:14px;align-items:baseline;margin-bottom:6px}#prt .an{font-size:14pt;font-weight:700}#prt .am{font-size:14pt;font-weight:800}#prt .ahs{margin-left:auto}#prt .at th,#prt .at td{font-size:10.5pt;padding:4px 6px}#prt .n{text-align:right}</style><h1>Asignación de tareas · Taller</h1><p class="sub">'+E(new Date().toLocaleString('es-AR',{weekday:'long',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))+'</p>'+bl;
    document.body.classList.add('imprimiendo');var fin=function(){document.body.classList.remove('imprimiendo');window.removeEventListener('afterprint',fin)};window.addEventListener('afterprint',fin);try{window.print()}catch(e){}setTimeout(fin,60000)}

  /* ---------- operario: próxima tarea de su fila, con opción de saltearla ---------- */
  var MOTS=['Falta material','Falta el paso anterior','Matriz o herramienta','Problema de máquina','Me pidieron otra'];
  async function saltear(id,yo,mot){return mut(function(d){var f=buscar(d,id);if(!f)return false;var R=calcular()[f.pid]||[];var pend={};R.forEach(function(a){if(!a.fin)pend[a.z.id]=1});var j=f.i+1;while(j<f.T.length&&!pend[f.T[j].id])j++;
      f.z.salto={ts:new Date().toISOString(),por:yo,motivo:mot||''};if(j<f.T.length){f.T.splice(f.i,1);f.T.splice(j,0,f.z)}},'Listo: pasó al final de las próximas y quedó avisado a planificación')}

  function instalar(){if(typeof V==='undefined'||!V.ot||typeof TT==='undefined'||typeof ASG==='undefined'||typeof asigHoy!=='function')return false;if(CQ.inst)return true;CQ.inst=true;
    /* operario */
    var asigHoy0=window.asigHoy,asignadas0=V.ot.asignadas,card0=V.ot.cardAsig,bindI0=V.ot.bindInicio,alerta0=window.alertaSinTarea,alertaH0=window.alertaSinTareaHtml;
    window.asigHoy=function(){if(!CQ.d)return asigHoy0.apply(this,arguments);var R=calcular();var out={fecha:today(),items:{}};for(var p in items()){var x=items()[p];out.items[p]={maq:x.maq||[],tareas:(R[p]||[]).filter(function(a){return !a.fin}).map(function(a){return {ord:a.z.ord,txt:a.z.txt,qty:a.rem,seg:(a.w&&+a.w.w.seg)||a.z.seg}})}}return out};
    V.ot.asignadas=function(yo){if(!CQ.d)return asignadas0.apply(this,arguments);return pendientes(yo).filter(function(a){return a.w}).map(function(a){var w=a.w;return {w:w,qty:+a.z.qty||0,hecho:a.h,rem:a.rem,id:a.z.id,salto:a.z.salto,k:kStr([w.o.id,w.o.lineas.indexOf(w.l),w.w.seq])}})};
    V.ot.cardAsig=function(){if(!CQ.d)return card0.apply(this,arguments);var L=[];try{L=this.asignadas(this.yo())}catch(e){console.error(e)}
      var preH='';try{var PP=pendientes(this.yo());for(var pi=0;pi<PP.length&&PP[pi].z.mot;pi++){var pz=PP[pi].z;preH+='<div class="banner" style="margin:0 0 8px;border:2px solid var(--lamp)"><b>Antes: '+E(pz.txt)+'</b>'+(pz.obs?' · '+E(pz.obs):'')+(+pz.min?' · ≈ '+N(+pz.min)+' min':'')+'<br><span class="note">Cuando lo hagas, registralo como parada «'+E(pz.txt)+'».</span></div>'}}catch(e){console.error(e)}
      if(!L.length)return preH?'<div class="opcard"><h2>Tu próxima tarea</h2>'+preH+'</div>':'';var a=L[0],r=L.slice(1);
      var fila=function(x,big){return '<button class="oprow" data-k="'+E(x.k)+'"'+(big?' style="border:2px solid var(--ok);background:var(--okbg)"':'')+'><b>OP '+E(x.w.o.numero)+'</b> '+E(x.w.o.articulo)+' <span class="pill">'+E(tipoNombre(x.w.w.tipo))+'</span><br><span>'+E(x.w.l.pieza)+', '+E(x.w.w.op)+' · te quedan '+N(x.rem)+(x.hecho?' (ya hiciste '+N(x.hecho)+')':'')+'</span>'+(x.w.o.notas?'<br><span class="pill lamp">Obs.: '+E(x.w.o.notas)+'</span>':'')+'</button>'};
      var sk=CQ.abiertoSk===a.id?'<div style="margin-top:6px"><p class="note" style="margin:0 0 6px">¿Por qué no la podés hacer ahora?</p>'+MOTS.map(function(m){return '<button class="oprow" data-csm="'+E(m)+'" style="padding:8px 12px">'+E(m)+'</button>'}).join('')+'<button class="btn link" id="cqSkNo">Cancelar</button></div>':'<button class="btn sec" id="cqSk" data-csk="'+E(a.id)+'" style="margin-top:2px">No la puedo hacer ahora: saltear</button>';
      return '<div class="opcard"><h2>Tu próxima tarea</h2><p class="note">La cargó planificación en tu fila. Tocala para empezar. Si no la podés hacer ahora, salteala y se avisa a planificación.</p>'+preH+fila(a,true)+sk+(r.length?'<p class="note" style="margin:10px 0 4px">Después:</p>'+r.slice(0,3).map(function(x){return fila(x,false)}).join(''):'')+'</div>'};
    V.ot.bindInicio=function(yo){var r=bindI0.apply(this,arguments);var self=this;
      document.querySelectorAll('.opcard [data-k]').forEach(function(b){if(!b.onclick)b.onclick=function(){self.goKeys([kParse(b.dataset.k)])}});
      var s=document.getElementById('cqSk');if(s)s.onclick=function(){CQ.abiertoSk=s.dataset.csk;self.render()};var n=document.getElementById('cqSkNo');if(n)n.onclick=function(){CQ.abiertoSk=null;self.render()};
      document.querySelectorAll('[data-csm]').forEach(function(b){b.onclick=async function(){var id=CQ.abiertoSk;CQ.abiertoSk=null;if(id)await saltear(id,self.yo(),b.dataset.csm);self.render()}});return r};
    /* alertas para planificación (barra de pendientes de Taller) */
    window.alertaSinTarea=function(){if(!CQ.d)return alerta0.apply(this,arguments);return S.canPlan?alertas().filter(function(a){return a.t==='vacio'}).map(function(a){return {yo:a.pid,rest:0,txt:a.txt}}):[]};
    window.alertaSinTareaHtml=function(){if(!CQ.d)return alertaH0.apply(this,arguments);if(!S.canPlan||(TT.tab==='asig'&&CQ.modo!=='dia'))return '';var L=[];try{L=alertas()}catch(e){console.error(e)}return alertasHtml(L)};
    /* tablero en la pestaña Asignación de máquinas */
    var show0=TT.show,upd0=TT.update;
    TT.show=function(){var r=show0.apply(this,arguments);var a=document.getElementById('tpA');if(!a)return r;var c=document.getElementById('tpC');if(!c){c=document.createElement('div');c.id='tpC';c.className='hide';a.parentNode.insertBefore(c,a)}
      var bar=document.getElementById('cqVolver');if(this.tab==='asig'&&CQ.modo==='dia'){c.classList.add('hide');if(!bar){bar=document.createElement('div');bar.id='cqVolver';bar.className='panel';bar.innerHTML='<div class="row" style="justify-content:space-between;align-items:center"><span class="note">Estás viendo la planilla por día anterior. El operario ve la cola en vivo.</span><button class="btn sm" id="cqVolverB">Volver a la asignación en vivo</button></div>';a.parentNode.insertBefore(bar,a);bar.querySelector('#cqVolverB').onclick=function(){CQ.modo=null;TT.show()}}bar.classList.remove('hide')}
      else{if(bar)bar.classList.add('hide');if(this.tab==='asig'){a.classList.add('hide');c.classList.remove('hide');pintar(true)}else c.classList.add('hide')}return r};
    TT.update=function(){var r=upd0.apply(this,arguments);if(this.tab==='asig'&&CQ.modo!=='dia')pintar(false);return r};
    if(document.getElementById('tpA')&&TT.tab==='asig')TT.show();
    setInterval(function(){try{if(TT.tab==='asig'&&CQ.modo!=='dia')pintar(false)}catch(e){}},60000);
    return true}

  function suscribir(){if(!S||!S.db||!S.live)return false;if(CQ.sub)return true;CQ.sub=true;var raw=S.db._raw||S.db;
    raw.doc(DOC).onSnapshot(function(s){CQ.d=s.exists?s.data():null;CQ.ok=true;CQ.ver++;_av.v=-1;try{pintar(false)}catch(e){console.error(e)}
      try{if(S.view==='ot'&&V.ot&&!V.ot.keys.length&&document.activeElement&&document.activeElement.id!=='oQ'&&!document.querySelector('.modal'))V.ot.render()}catch(e){}try{if(document.getElementById('tPend'))pendBar()}catch(e){}},function(){CQ.ok=true});return true}
  var n=0,iv=setInterval(function(){var a=false,b=false;try{a=instalar()}catch(e){console.error(e)}try{b=suscribir()}catch(e){console.error(e)}if((a&&b)||++n>240)clearInterval(iv)},500);
})();
