/* Plan automático del taller (desde 2026-12-14). Propone la fila de tareas de cada operario para todo lo pendiente de las OP abiertas.
   Reglas (definidas por Eze):
   1. Prioridad: primero lo que va a pedidos de Cencosud o Falabella; después por antigüedad del pedido de venta (panel de Ventas).
      OP sin pedido pendiente: al final, por fecha requerida.
   2. Minimizar cambios de formato: formato = matriz o herramienta (matrices vinculadas al paso); sin matriz, la misma pieza y el mismo paso
      no llevan cambio. Se puede adelantar una tarea del mismo formato que ya está puesto si su pedido es hasta 5 días más nuevo que el más urgente
      y no saltea a Cencosud/Falabella.
   3. Un operario maneja los dos tornos solo si una de las piezas tarda más de 120 s; si no, una persona por máquina.
   Es una propuesta: se ve en una ventana y solo reemplaza la fila de tareas si planificación toca "Aplicar". */
(function(){
  'use strict';
  var DAYMIN=455,PREP_DEF=15,ADEL=5,DOS_TO=120,PRIO=/CENCO|FALABELLA/i;
  var PT={res:null,ventas:null,vt:0};window.PLANT=PT;
  function E(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function N(n){return typeof nf==='function'?nf(n):String(Math.round(n))}
  function hab(f){try{return GR.isWork(f)}catch(e){var d=new Date(f+'T12:00').getDay();return d>0&&d<6}}
  function nextHab(f){var g=f;for(var i=0;i<40;i++){g=addDays(g,1);if(hab(g))return g}return g}
  function wm(m){return m<=625?Math.max(0,m-360):(m<650?265:265+(m-650))}
  function clk(w){return w<=265?360+w:650+(w-265)}
  function hhmm(m){m=Math.round(m);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
  function calIni(){var f=today();var n=new Date();var m=n.getHours()*60+n.getMinutes();if(!hab(f)||m>=840){f=nextHab(f);m=360}else if(m<360)m=360;return {f0:f,w0:wm(m)}}
  function toCal(C,t,fin){var f=C.f0;var w=C.w0+t;if(fin&&w>0)w-=0.01;while(w>=DAYMIN){w-=DAYMIN;f=nextHab(f)}return {f:f,h:hhmm(clk(w))}}
  function diaTxt(f){return f===today()?'hoy':(typeof fmtD==='function'?fmtD(f):f)}
  function diasEntre(a,b){return Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5)}

  /* ---------- pedidos de venta pendientes (panel de Ventas) ---------- */
  async function ventas(){if(PT.ventas&&Date.now()-PT.vt<600000)return PT.ventas;
    var tk=typeof ANT!=='undefined'?await ANT.token():null;if(!tk)throw new Error('No hay sesión del Panel de Paneles: no se pueden leer los pedidos de venta.');
    var r=await fetch('https://fzylibnqqjznaddgpsjt.supabase.co/storage/v1/object/authenticated/datos/pendiente_facturacion.json.gz',{headers:{Authorization:'Bearer '+tk}});if(!r.ok)throw new Error('No se pudo leer el pendiente de Ventas ('+r.status+')');
    var by=new Uint8Array(await r.arrayBuffer());var txt=by[0]===0x1f&&by[1]===0x8b?await new Response(new Blob([by]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(by);
    var m={};JSON.parse(txt).forEach(function(x){if(!(+x.cantidad_a_fabricar>0))return;var c=(String(x.producto||'').match(/^\[([^\]]+)\]/)||[])[1];if(!c)return;var cli=x.empresa_cliente||x.cliente||'';
      (m[c]=m[c]||[]).push({orden:x.orden||'',cliente:cli,fecha:String(x.fecha||'').slice(0,10),q:+x.cantidad_a_fabricar,prio:PRIO.test(cli)})});
    PT.ventas=m;PT.vt=Date.now();return m}
  /* prioridad de una OP: el pedido más urgente de los códigos de su listado */
  function prioOP(o,VT){var V=S.M.vinculos&&S.M.vinculos.items||{};var best=null;
    Object.keys(V).forEach(function(c){if(V[c]!==o.articulo)return;(VT[c]||[]).forEach(function(p){var k={tier:p.prio?0:1,fecha:p.fecha||'9999',orden:p.orden,cliente:p.cliente,code:c};if(!best||k.tier<best.tier||(k.tier===best.tier&&k.fecha<best.fecha))best=k})});
    if(o.prioridad==='urgente'&&(!best||best.tier>0))best={tier:0,fecha:(best&&best.fecha)||o.fecha_req||'9999',orden:best?best.orden:'',cliente:'OP urgente',code:best?best.code:''};
    return best||{tier:2,fecha:o.fecha_req||'9999',orden:'',cliente:'sin pedido pendiente',code:''}}

  /* ---------- formato (matriz o herramienta) ---------- */
  var _mx=null;function matrices(){if(_mx)return _mx;var M={};(S.M.matrices&&S.M.matrices.items||[]).forEach(function(mx){var v=[];try{v=MT.vincs(mx)}catch(e){}
      var bal=[];(mx.usos||[]).forEach(function(u){Object.keys(u.b||{}).forEach(function(b){var c='BA'+String(b).padStart(2,'0');if(bal.indexOf(c)<0)bal.push(c)})});
      v.forEach(function(x){M[x.art+'|'+x.pieza+'|'+x.seq]={n:mx.n,bal:bal}})});_mx=M;return M}
  function prepMin(o,l,w){var v=+w.prep;if(!(v>0)){try{var mo=opsMaestroLinea(o,l);var mw=mo&&(mo.find(function(x){return x.seq==w.seq&&x.op===w.op})||mo.find(function(x){return x.op===w.op}));v=+(mw&&mw.prep)||0}catch(e){v=0}}return v>0?v:PREP_DEF}

  /* ---------- gente y máquinas ---------- */
  function centros(){return (S.M.centros&&S.M.centros.items||[])}
  function gente(){var hoy=today();var P=[];(S.M.personal&&S.M.personal.items||[]).forEach(function(p){if(p.activo===false)return;var ar='';try{ar=areaDe(p.id,hoy)}catch(e){ar=p.area}if(ar!=='taller')return;
      var h=null;try{h=S.horas?estadoHoras(p.id,hoy):null}catch(e){}P.push({id:p.id,nombre:p.nombre,aus:!!(h&&h.aus)})});return P}
  /* lo que sabe hacer cada uno: máquinas donde registró producción en los últimos 90 días */
  function oficios(){var d0=addDays(today(),-90);var R={};entries().forEach(function(e){if(e.tipo!=='prod'||!e.operario||!e.centro||e.fecha<d0)return;var y=R[e.operario]||(R[e.operario]={maq:{},tipo:{}});y.maq[e.centro]=(y.maq[e.centro]||0)+(+e.min||1);var t=e.centro_tipo||(centros().find(function(c){return c.codigo===e.centro})||{}).tipo;if(t)y.tipo[t]=(y.tipo[t]||0)+(+e.min||1)});return R}

  /* ---------- tareas pendientes ---------- */
  function tareas(VT){var MX=matrices();var J=[];(S.ordenes||[]).forEach(function(o){if(typeof abierta==='function'&&!abierta(o))return;var pr=prioOP(o,VT);
      (o.lineas||[]).forEach(function(l){var ops=(l.ops||[]).slice().sort(function(a,b){return a.seq-b.seq});var prev=null;
        ops.forEach(function(w){var k=woKey(o.id,l.pieza,w.seq);var g=S.prog&&S.prog.get?S.prog.get(k):null;var falta=Math.max(0,(+l.cant||0)-(g?+g.qty||0:0));
          var mx=MX[o.articulo+'|'+l.pieza+'|'+w.seq];var pz=l.codigo?'C:'+l.codigo:o.articulo+'|'+l.pieza;
          var j={k:k,o:o,l:l,w:w,tipo:w.tipo,seg:+w.seg||0,qty:falta,pr:pr,fmt:mx?'M'+mx.n:pz+'|'+w.op,mx:mx?mx.n:null,bal:mx&&mx.bal.length?mx.bal:null,prep:prepMin(o,l,w),prev:prev,txt:'OP '+o.numero+' '+o.articulo+' · '+l.pieza+' · '+w.op};
          if(falta>0){J.push(j);prev=j}else if(prev&&prev.qty>0){/* paso ya hecho entre pasos pendientes: no corta la cadena */}})})});return J}

  /* ---------- armado del plan ---------- */
  function mejor(a,b){return a.pr.tier!==b.pr.tier?a.pr.tier-b.pr.tier:(a.pr.fecha<b.pr.fecha?-1:a.pr.fecha>b.pr.fecha?1:(String(a.o.numero).localeCompare(String(b.o.numero),'es',{numeric:true})||a.w.seq-b.w.seq))}
  function planificar(VT,agrupar){var J=tareas(VT);var OF=oficios();var G=gente().filter(function(p){return !p.aus&&OF[p.id]});var C=centros();
    var tipoDe={};C.forEach(function(c){tipoDe[c.codigo]=c.tipo});
    var macT={},macF={};C.forEach(function(c){macT[c.codigo]=0;macF[c.codigo]=null});
    var op={};G.forEach(function(p){op[p.id]={t:0,maq:null,rows:[]}});
    /* lo que están haciendo ahora sigue primero, sin cambio */
    var A=[];try{A=activasVivas()}catch(e){}
    var fin={};var hecho={};
    A.forEach(function(a){if(a.tipo!=='prod'||!a.op_id||!op[a.yo])return;var k=woKey(a.op_id,a.pieza,a.seq);var j=J.find(function(x){return x.k===k&&!hecho[x.k]});if(a.maq){macF[a.maq]=j?j.fmt:macF[a.maq];op[a.yo].maq=a.maq}
      if(!j)return;var m=a.maq||null;var dur=j.qty*j.seg/60;var P=op[a.yo];var t0=Math.max(P.t,m?macT[m]:0);var t1=t0+dur;P.rows.push({j:j,m:m,ini:t0,fin:t1,cambio:false,sigue:true});P.t=t1;if(m)macT[m]=t1;hecho[j.k]=1;fin[j.k]=t1});
    var cambios=0,pend=J.filter(function(j){return !hecho[j.k]});
    var puede=function(p,j){return !!(OF[p.id].tipo[j.tipo])};
    var maqPara=function(p,j){var ms=C.filter(function(c){return c.tipo===j.tipo&&(!j.bal||j.bal.indexOf(c.codigo)>=0)}).map(function(c){return c.codigo});if(!ms.length&&j.bal)ms=C.filter(function(c){return c.tipo===j.tipo}).map(function(c){return c.codigo});
      if(!ms.length)return null;var cur=op[p.id].maq;var sabe=OF[p.id].maq;
      ms.sort(function(a,b){var sa=(macF[a]===j.fmt?0:a===cur?1:2),sb=(macF[b]===j.fmt?0:b===cur?1:2);if(sa!==sb)return sa-sb;var fa=Math.max(macT[a],op[p.id].t),fb=Math.max(macT[b],op[p.id].t);if(fa!==fb)return fa-fb;return (sabe[b]||0)-(sabe[a]||0)});return ms[0]};
    var lista=function(p){return pend.filter(function(j){return !hecho[j.k]&&puede(p,j)&&(!j.prev||hecho[j.prev.k]||j.prev.qty<=0)})};
    var asignar=function(p,j,m,t0){var P=op[p.id];var ca=macF[m]!==j.fmt;var dur=(ca?j.prep:0)+j.qty*j.seg/60;var r={j:j,m:m,ini:t0,fin:t0+dur,cambio:ca};P.rows.push(r);macT[m]=r.fin;macF[m]=j.fmt;hecho[j.k]=1;fin[j.k]=r.fin;if(ca)cambios++;return r};
    for(var guard=0;guard<5000;guard++){
      var libres=G.filter(function(p){return !op[p.id].bloq&&lista(p).length}).sort(function(a,b){return op[a.id].t-op[b.id].t});if(!libres.length)break;var p=libres[0];var P=op[p.id];
      var L=lista(p).map(function(j){var m=maqPara(p,j);if(!m)return null;var rdy=j.prev&&fin[j.prev.k]!=null?fin[j.prev.k]:0;return {j:j,m:m,ini:Math.max(P.t,macT[m],rdy)}}).filter(Boolean);
      if(!L.length){P.bloq=true;continue}
      var t0=Math.min.apply(null,L.map(function(x){return x.ini}));var cand=L.filter(function(x){return x.ini<=t0+30});cand.sort(function(a,b){return mejor(a.j,b.j)});var top=cand[0];
      if(agrupar){var lim=addDays(top.j.pr.fecha.length===10?top.j.pr.fecha:today(),ADEL);var ok=function(x){return x.j.pr.tier<top.j.pr.tier||top.j.pr.tier===2||(x.j.pr.tier===top.j.pr.tier&&x.j.pr.fecha<=lim)};
        var mismo=L.filter(function(x){return macF[x.m]===x.j.fmt&&x.ini<=Math.max(P.t,t0)+30&&ok(x)});
        /* la máquina donde ya está el operario primero */
        mismo.sort(function(a,b){return (a.m===P.maq?0:1)-(b.m===P.maq?0:1)||mejor(a.j,b.j)});if(mismo.length)top=mismo[0]}
      var r=asignar(p,top.j,top.m,top.ini);P.t=r.fin;P.maq=top.m;
      /* dos tornos: si una de las piezas tarda más de 120 s, la misma persona arranca el otro torno a la vez */
      if(top.j.tipo==='TO'){var otros=C.filter(function(c){return c.tipo==='TO'&&c.codigo!==top.m}).map(function(c){return c.codigo});
        var L2=lista(p).filter(function(j){return j.tipo==='TO'&&(j.seg>DOS_TO||top.j.seg>DOS_TO)&&(!j.prev||fin[j.prev.k]!=null&&fin[j.prev.k]<=r.ini+0.01||j.prev.qty<=0)});
        var m2=otros.find(function(m){return macT[m]<r.fin-30});if(L2.length&&m2){L2.sort(function(a,b){return (macF[m2]===a.fmt?0:1)-(macF[m2]===b.fmt?0:1)||mejor(a,b)});var r2=asignar(p,L2[0],m2,Math.max(r.ini,macT[m2]));r2.par=true;r.par=true;P.t=Math.max(r.fin,r2.fin)}}
    }
    var sinGente=pend.filter(function(j){return !hecho[j.k]});
    var total=0;G.forEach(function(p){op[p.id].rows.forEach(function(r){total=Math.max(total,r.fin)})});
    return {G:G,op:op,cambios:cambios,sinGente:sinGente,total:total,J:J}}

  /* ---------- ventana de la propuesta ---------- */
  async function abrir(){if(!S.canPlan){toast('Solo planificación');return}var m=document.createElement('div');m.className='modal';m.innerHTML='<div class="dlg" style="width:min(1100px,100%)"><p class="note">Armando el plan…</p></div>';document.body.appendChild(m);m.onclick=function(e){if(e.target===m||e.target.hasAttribute('data-x'))m.remove()};
    var VT;try{VT=await ventas()}catch(e){m.querySelector('.dlg').innerHTML='<p class="note">'+E(e.message)+'</p><button class="btn" data-x>Cerrar</button>';return}
    var R=planificar(VT,true),R0=planificar(VT,false);PT.res=R;var CI=calIni();
    var finTxt=function(t){var c=toCal(CI,t,true);return diaTxt(c.f)+' '+c.h};var iniTxt=function(t){var c=toCal(CI,t,false);return diaTxt(c.f)+' '+c.h};
    var tierTxt=function(pr){return pr.tier===0?'<span class="pill lamp">'+E(/FALAB/i.test(pr.cliente)?'Falabella':/CENCO/i.test(pr.cliente)?'Cencosud':pr.cliente)+'</span> ':''};
    var prTxt=function(pr){return pr.orden?E(pr.orden)+' del '+E(fmtD(pr.fecha))+(pr.tier===0?'':' · '+E(pr.cliente)):'sin pedido · req. '+E(pr.fecha&&pr.fecha!=='9999'?fmtD(pr.fecha):'–')};
    /* pedidos de Cencosud/Falabella: cuándo termina el taller lo de cada uno */
    var cen={};R.G.forEach(function(p){R.op[p.id].rows.forEach(function(r){if(r.j.pr.tier!==0)return;var k=r.j.pr.orden||r.j.o.numero;var y=cen[k]||(cen[k]={pr:r.j.pr,fin:0,ops:{}});y.fin=Math.max(y.fin,r.fin);y.ops[r.j.o.numero]=1})});
    var cenL=Object.values(cen).sort(function(a,b){return a.pr.fecha<b.pr.fecha?-1:1});
    var horas=0;R.G.forEach(function(p){R.op[p.id].rows.forEach(function(r){horas+=r.fin-r.ini})});
    var h='<div class="dlg" style="width:min(1150px,100%)"><div class="pzh" style="align-items:center"><h2 style="margin:0">Plan automático del taller · propuesta</h2><button class="btn link" data-x>Cerrar</button></div>'+
      '<p class="note">Todo lo pendiente de las OP abiertas ('+R.J.length+' pasos, '+N(horas/60)+' h a estándar) repartido entre '+R.G.length+' operarios presentes, según las máquinas que manejaron en los últimos 90 días. Prioridad: Cencosud y Falabella, después el pedido de venta más antiguo; se adelanta hasta '+ADEL+' días lo del mismo formato (matriz o herramienta) que ya está puesto. Dos tornos por persona solo si una pieza tarda más de '+DOS_TO+' s. Tiempos a estándar (100%), cambio de formato con el tiempo de preparación de la ruta ('+PREP_DEF+' min si no tiene).</p>'+
      '<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="kpi"><b>'+R.cambios+'</b><span>cambios de formato (por orden de prioridad solamente serían '+R0.cambios+')</span></div><div class="kpi"><b>'+E(finTxt(R.total))+'</b><span>termina todo (a estándar)</span></div><div class="kpi"><b>'+cenL.length+'</b><span>pedidos de Cencosud/Falabella con trabajo en taller</span></div><div class="kpi"><b>'+R.sinGente.length+'</b><span>pasos sin operario que sepa hacerlos</span></div></div>';
    if(cenL.length)h+='<h3>Cencosud / Falabella</h3><div class="tw"><table><tr><th>Pedido</th><th>Fecha</th><th>OP</th><th>Taller termina</th></tr>'+cenL.map(function(y){return '<tr><td>'+tierTxt(y.pr)+E(y.pr.orden)+'</td><td>'+E(fmtD(y.pr.fecha))+'</td><td>'+E(Object.keys(y.ops).join(', '))+'</td><td>'+E(finTxt(y.fin))+'</td></tr>'}).join('')+'</table></div>';
    h+='<h3>Fila de cada operario</h3>';
    R.G.slice().sort(function(a,b){return a.nombre.localeCompare(b.nombre,'es')}).forEach(function(p){var rows=R.op[p.id].rows;if(!rows.length)return;var ms=[];rows.forEach(function(r){if(r.m&&ms.indexOf(r.m)<0)ms.push(r.m)});
      h+='<details style="margin:6px 0"><summary><b>'+E(p.nombre)+'</b> · '+rows.length+' tareas · '+E(ms.join(', '))+' · '+rows.filter(function(r){return r.cambio}).length+' cambios · hasta '+E(finTxt(rows[rows.length-1].fin))+'</summary><div class="tw"><table><tr><th>Máquina</th><th>Tarea</th><th class="n">Cant.</th><th>Pedido</th><th>Inicio</th><th>Fin</th><th></th></tr>'+
        rows.map(function(r){return '<tr><td><b>'+E(r.m||'–')+'</b></td><td>'+tierTxt(r.j.pr)+E(r.j.txt)+(r.j.mx?' <span class="note">matriz '+E(r.j.mx)+'</span>':'')+'</td><td class="n">'+N(r.j.qty)+'</td><td class="note">'+prTxt(r.j.pr)+'</td><td>'+E(iniTxt(r.ini))+'</td><td>'+E(finTxt(r.fin))+'</td><td>'+(r.sigue?'<span class="pill ok">en curso</span>':r.cambio?'<span class="pill bad">cambio '+N(r.j.prep)+' min</span>':'<span class="pill">mismo formato</span>')+(r.par?' <span class="pill lamp">2 tornos</span>':'')+'</td></tr>'}).join('')+'</table></div></details>'});
    if(R.sinGente.length)h+='<h3>Sin operario que sepa hacerlos</h3><p class="note">Nadie presente registró producción en ese tipo de máquina en los últimos 90 días.</p><div class="note">'+R.sinGente.map(function(j){return E(j.txt)+' ('+N(j.qty)+')'}).join('<br>')+'</div>';
    h+='<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn sec" id="ptXls">Bajar Excel</button><button class="btn" id="ptApl">Aplicar a la fila de cada operario</button></div></div>';
    m.innerHTML=h;
    m.querySelector('#ptXls').onclick=function(){var A=[['Operario','Máquina','OP','Artículo','Pieza','Paso','Cantidad','Prioridad','Pedido','Cliente','Fecha pedido','Inicio','Fin','Cambio de formato','Matriz']];R.G.forEach(function(p){R.op[p.id].rows.forEach(function(r){var a=toCal(CI,r.ini),b=toCal(CI,r.fin,true);A.push([p.nombre,r.m||'',r.j.o.numero,r.j.o.articulo,r.j.l.pieza,r.j.w.op,r.j.qty,r.j.pr.tier===0?'Cencosud/Falabella':r.j.pr.tier===1?'Pedido':'Sin pedido',r.j.pr.orden||'',r.j.pr.cliente||'',r.j.pr.fecha!=='9999'?r.j.pr.fecha:'',a.f+' '+a.h,b.f+' '+b.h,r.cambio?'Sí':'',r.j.mx||''])})});
      var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(A),'Plan');XLSX.writeFile(wb,'Plan taller '+today()+'.xlsx')};
    m.querySelector('#ptApl').onclick=async function(){if(!confirm('Se reemplaza la fila de tareas de los '+R.G.filter(function(p){return R.op[p.id].rows.length}).length+' operarios del plan por esta propuesta (las máquinas quedan las del plan). Los demás no se tocan. ¿Aplicar?'))return;
      try{var s=await S.db.doc('asignacion/cola').get();var d=s&&s.exists?JSON.parse(JSON.stringify(s.data())):{items:{}};d.items=d.items||{};var ts=new Date();var st=ts.toISOString().slice(0,10)+' '+String(ts.getHours()).padStart(2,'0')+':'+String(ts.getMinutes()).padStart(2,'0');
        R.G.forEach(function(p){var rows=R.op[p.id].rows;if(!rows.length)return;var x=d.items[p.id]||(d.items[p.id]={});var ms=[];rows.slice(0,2).forEach(function(r){if(r.m&&ms.indexOf(r.m)<0)ms.push(r.m)});if(rows[0]&&!rows[0].par)ms=ms.slice(0,1);x.maq=ms;
          x.tareas=rows.map(function(r){var t={id:newId(),ord:r.j.k,txt:r.j.txt,qty:r.j.qty,seg:r.j.seg,desde:st,maq:r.m||undefined};t.cm=r.cambio?r.j.prep:0;if(!t.maq)delete t.maq;return t})});
        d.act=ts.toISOString();d.por=(S.perfil&&S.perfil.nombre)||'plan automático';d.plan={ts:d.act,cambios:R.cambios};await S.db.doc('asignacion/cola').set(d);toast('Plan aplicado a la fila de cada operario');m.remove()}catch(e){console.error(e);toast('No se pudo aplicar')}}}
  PT.abrir=abrir;PT.planificar=planificar;PT.ventasP=ventas;
})();
