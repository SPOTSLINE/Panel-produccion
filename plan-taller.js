/* Plan automático (desde 2026-12-14). Taller: propone la fila de tareas de cada operario para todo lo pendiente de las OP abiertas.
   Pintura y armado: secuencia de cada línea a partir de lo que termina el taller (ver más abajo).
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

  /* pieza compartida (con código): toma el pedido más urgente de todos los artículos que la usan */
  var _pzf=null;function prioPieza(cod,VT){if(!_pzf){_pzf={};var P=S.M.productos&&S.M.productos.items||{};Object.keys(P).forEach(function(f){(P[f].piezas||[]).forEach(function(p){if(p.codigo)(_pzf[p.codigo]=_pzf[p.codigo]||[]).push(f)})})}
    var fams=_pzf[cod]||[];var V=S.M.vinculos&&S.M.vinculos.items||{};var best=null;Object.keys(V).forEach(function(c){if(fams.indexOf(V[c])<0)return;(VT[c]||[]).forEach(function(p){var k={tier:p.prio?0:1,fecha:p.fecha||'9999',orden:p.orden,cliente:p.cliente,code:c};if(!best||k.tier<best.tier||(k.tier===best.tier&&k.fecha<best.fecha))best=k})});return best}
  function mejorPr(a,b){if(!b)return a;if(!a)return b;return (b.tier<a.tier||(b.tier===a.tier&&b.fecha<a.fecha))?b:a}

  /* máquinas de cada paso (2026-12-14): se respeta la máquina de la ruta (SO2 → SO2; PL1Y2 → PL1 o PL2; LAS, PZ, ROS…).
     Balancín: cualquier balancín, el número del paso (BA2, BA3) es la secuencia, no la máquina. Paso sin número: cualquier máquina de ese tipo. */
  function maqsRuta(j,C){var del=C.filter(function(c){return c.tipo===j.tipo}).map(function(c){return c.codigo});if(j.tipo==='BA')return del;var op=String(j.w.op||'').toUpperCase().replace(/\s+/g,'');
    if(del.indexOf(op)>=0)return [op];var m=op.match(/^([A-Z]+?)(\d+(?:Y\d+)*)$/);if(m){var L=m[2].split('Y').map(function(n){return m[1]+n}).filter(function(x){return del.indexOf(x)>=0});if(L.length)return L}return del}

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
      (o.lineas||[]).forEach(function(l){var prl=l.codigo?mejorPr(pr,prioPieza(l.codigo,VT)):pr;var ops=(l.ops||[]).slice().sort(function(a,b){return a.seq-b.seq});var prev=null;
        ops.forEach(function(w){var k=woKey(o.id,l.pieza,w.seq);var g=S.prog&&S.prog.get?S.prog.get(k):null;var falta=Math.max(0,(+l.cant||0)-(g?+g.qty||0:0));
          var mx=MX[o.articulo+'|'+l.pieza+'|'+w.seq];var pz=l.codigo?'C:'+l.codigo:o.articulo+'|'+l.pieza;
          var j={k:k,o:o,l:l,w:w,tipo:w.tipo,seg:+w.seg||0,qty:falta,pr:prl,fmt:mx?'M'+mx.n:pz+'|'+w.op,mx:mx?mx.n:null,bal:mx&&mx.bal.length?mx.bal:null,prep:prepMin(o,l,w),prev:prev,txt:'OP '+o.numero+' '+o.articulo+' · '+l.pieza+' · '+w.op};
          if(falta>0){J.push(j);prev=j}else if(prev&&prev.qty>0){/* paso ya hecho entre pasos pendientes: no corta la cadena */}})})});return J}

  /* ---------- puesto de cada operario (2026-12-14) ----------
     Cada uno trabaja en sus máquinas. Definidos por Eze: Medina láser, Ayala plegadoras, Scola tornos, Diaz SO4, Azcona SO2.
     El resto sale del historial (máquinas con 20% o más de sus horas de los últimos 90 días; si reparte entre varias del mismo tipo, todas las de ese tipo).
     Se cambian desde la propuesta (se guardan en planificacion/puestos). Solo si en su puesto no queda nada pendiente, hace otra cosa que sepa. */
  var PUESTO_DEF=[[/^MEDINA/,'LAS'],[/^AYALA/,'PL'],[/^SCOLA/,'TO'],[/^DIAZ/,'SO4'],[/^AZCONA/,'SO2']];
  function expandir(txt,C){var out=[];String(txt||'').toUpperCase().split(/[\s,;\/]+/).filter(Boolean).forEach(function(x){var c=C.filter(function(m){return m.codigo===x});if(!c.length)c=C.filter(function(m){return m.tipo===x});c.forEach(function(m){if(out.indexOf(m.codigo)<0)out.push(m.codigo)})});return out}
  function puestoHist(pid,C,excl){excl=excl||[];var d0=addDays(today(),-90);var y={},tot=0;entries().forEach(function(e){if(e.tipo!=='prod'||e.operario!==pid||!e.centro||e.fecha<d0||excl.indexOf(e.centro)>=0)return;var m=+e.min||0;y[e.centro]=(y[e.centro]||0)+m;tot+=m});if(!tot)return '';
    var tp={};Object.keys(y).forEach(function(m){var c=C.find(function(x){return x.codigo===m});if(c)tp[c.tipo]=(tp[c.tipo]||0)+y[m]});
    var sel=Object.keys(y).filter(function(m){return y[m]/tot>=0.2});var top=Object.keys(tp).sort(function(a,b){return tp[b]-tp[a]})[0];
    if(top&&(tp[top]/tot>=0.5||!sel.length)&&!sel.some(function(m){var c=C.find(function(x){return x.codigo===m});return c&&c.tipo===top}))sel=[top];
    return sel.join(',')}
  function puestoDe(p,PS,C,excl){if(PS&&PS[p.id])return {txt:PS[p.id],src:'cargado'};var n=String(p.nombre||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');var d=PUESTO_DEF.find(function(x){return x[0].test(n)});if(d)return {txt:d[1],src:'definido'};return {txt:puestoHist(p.id,C,excl),src:'historial'}}
  async function puestosGuardados(){try{var s=await S.db.doc('planificacion/puestos').get();return s&&s.exists?(s.data().items||{}):{}}catch(e){return {}}}

  /* ---------- armado del plan ---------- */
  function mejor(a,b){return a.pr.tier!==b.pr.tier?a.pr.tier-b.pr.tier:(a.pr.fecha<b.pr.fecha?-1:a.pr.fecha>b.pr.fecha?1:(String(a.o.numero).localeCompare(String(b.o.numero),'es',{numeric:true})||a.w.seq-b.w.seq))}
  function planificar(VT,agrupar,PS){var J=tareas(VT);var OF=oficios();var G=gente().filter(function(p){return !p.aus&&OF[p.id]});var C=centros();
    var CASA={};var fijos=[];G.forEach(function(p){var pu=puestoDe(p,PS,C,[]);if(pu.src!=='historial'){var ex=expandir(pu.txt,C);if(ex.length===1)fijos.push(ex[0])}});
    /* el historial no cuenta las máquinas que son el puesto fijo de otro (ej. láser de Medina) */
    G.forEach(function(p){var pu=puestoDe(p,PS,C,fijos);p.puesto=pu.txt;p.puestoSrc=pu.src;CASA[p.id]=expandir(pu.txt,C)});
    var enCasa=function(p,j){var c=CASA[p.id];return c.length?maqsRuta(j,C).filter(function(m){return c.indexOf(m)>=0}):[]};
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
    var maqPara=function(p,j){var ms=enCasa(p,j);if(!ms.length)ms=maqsRuta(j,C);
      if(!ms.length)return null;var cur=op[p.id].maq;var sabe=OF[p.id].maq;
      ms.sort(function(a,b){var sa=(macF[a]===j.fmt?0:a===cur?1:2),sb=(macF[b]===j.fmt?0:b===cur?1:2);if(sa!==sb)return sa-sb;var fa=Math.max(macT[a],op[p.id].t),fb=Math.max(macT[b],op[p.id].t);if(fa!==fb)return fa-fb;return (sabe[b]||0)-(sabe[a]||0)});return ms[0]};
    var lista=function(p){return pend.filter(function(j){return !hecho[j.k]&&puede(p,j)&&(!j.prev||hecho[j.prev.k]||j.prev.qty<=0)})};
    var listaH=function(p){return pend.filter(function(j){return !hecho[j.k]&&enCasa(p,j).length&&(!j.prev||hecho[j.prev.k]||j.prev.qty<=0)})};
    var quedaH=function(p){return pend.some(function(j){return !hecho[j.k]&&enCasa(p,j).length})};
    var asignar=function(p,j,m,t0){var P=op[p.id];var ca=macF[m]!==j.fmt;var dur=(ca?j.prep:0)+j.qty*j.seg/60;var r={j:j,m:m,ini:t0,fin:t0+dur,cambio:ca};P.rows.push(r);macT[m]=r.fin;macF[m]=j.fmt;hecho[j.k]=1;fin[j.k]=r.fin;if(ca)cambios++;return r};
    for(var guard=0;guard<5000;guard++){
      var libres=G.filter(function(p){return !op[p.id].bloq&&(listaH(p).length||quedaH(p)||lista(p).length)}).sort(function(a,b){return op[a.id].t-op[b.id].t});if(!libres.length)break;var p=libres[0];var P=op[p.id];
      /* en su puesto: si hay algo listo lo hace; si queda algo pero todavía no está listo (falta el paso anterior), espera; si no queda nada, hace otra cosa que sepa */
      var LH=listaH(p),fuera=false;if(!LH.length&&quedaH(p)&&(P.esp||0)<40){P.esp=(P.esp||0)+1;var otrosT=G.map(function(q){return op[q.id].t}).filter(function(t){return t>P.t+0.01});P.t=otrosT.length?Math.min.apply(null,otrosT):P.t+60;continue}
      if(!LH.length){LH=lista(p);fuera=true}P.esp=0;
      var L=LH.map(function(j){var m=maqPara(p,j);if(!m)return null;var rdy=j.prev&&fin[j.prev.k]!=null?fin[j.prev.k]:0;return {j:j,m:m,ini:Math.max(P.t,macT[m],rdy)}}).filter(Boolean);
      if(!L.length){P.bloq=true;continue}
      var t0=Math.min.apply(null,L.map(function(x){return x.ini}));var cand=L.filter(function(x){return x.ini<=t0+30});cand.sort(function(a,b){return mejor(a.j,b.j)});var top=cand[0];
      if(agrupar){var lim=addDays(top.j.pr.fecha.length===10?top.j.pr.fecha:today(),ADEL);var ok=function(x){return x.j.pr.tier<top.j.pr.tier||top.j.pr.tier===2||(x.j.pr.tier===top.j.pr.tier&&x.j.pr.fecha<=lim)};
        var mismo=L.filter(function(x){return macF[x.m]===x.j.fmt&&x.ini<=Math.max(P.t,t0)+30&&ok(x)});
        /* la máquina donde ya está el operario primero */
        mismo.sort(function(a,b){return (a.m===P.maq?0:1)-(b.m===P.maq?0:1)||mejor(a.j,b.j)});if(mismo.length)top=mismo[0]}
      var r=asignar(p,top.j,top.m,top.ini);if(fuera&&CASA[p.id].length)r.fuera=true;P.t=r.fin;P.maq=top.m;
      /* dos tornos: si una de las piezas tarda más de 120 s, la misma persona arranca el otro torno a la vez */
      if(top.j.tipo==='TO'){var otros=C.filter(function(c){return c.tipo==='TO'&&c.codigo!==top.m}).map(function(c){return c.codigo});
        var L2=(fuera?lista(p):listaH(p)).filter(function(j){return j.tipo==='TO'&&(j.seg>DOS_TO||top.j.seg>DOS_TO)&&(!j.prev||fin[j.prev.k]!=null&&fin[j.prev.k]<=r.ini+0.01||j.prev.qty<=0)});
        var m2=otros.find(function(m){return macT[m]<r.fin-30});if(m2)L2=L2.filter(function(j){return maqsRuta(j,C).indexOf(m2)>=0});if(L2.length&&m2){L2.sort(function(a,b){return (macF[m2]===a.fmt?0:1)-(macF[m2]===b.fmt?0:1)||mejor(a,b)});var r2=asignar(p,L2[0],m2,Math.max(r.ini,macT[m2]));r2.par=true;r.par=true;P.t=Math.max(r.fin,r2.fin)}}
    }
    var sinGente=pend.filter(function(j){return !hecho[j.k]});
    var total=0;G.forEach(function(p){op[p.id].rows.forEach(function(r){total=Math.max(total,r.fin)})});
    return {G:G,op:op,cambios:cambios,sinGente:sinGente,total:total,J:J}}

  /* ---------- pintura y armado (desde 2026-12-14) ----------
     Pintura: una cadena. Lo que entra: las órdenes de pintura abiertas + lo que falta pintar según el pendiente (juegos por artículo y color,
     menos órdenes de armado y de pintura abiertas). Cada pieza está lista para pintar cuando el taller la termina (según el plan del taller);
     si no tiene nada pendiente en taller, ya está. Artículos sin listado (E20, E24, E31, E112…) vienen de fasón: listos en la fecha de llegada cargada.
     Se agrupa por color con la misma regla (hasta 5 días de adelanto, sin pasar por delante de Cencosud/Falabella).
     Armado: una sola fila con toda la gente de armado. Cada código arranca cuando su artículo y color terminaron de pintarse. */
  var CAMBIO_COLOR=20,STD_PINT_DEF=400,STD_ARM_DEF=20;
  function lineaCal(area){var c={};try{c=cfgA(area)||{}}catch(e){}var ini=toMin(c.ini||'06:00'),fin=toMin(c.fin||'14:00');var len=Math.max(60,fin-ini-(+c.pausa||0));
    var n=new Date();var m=n.getHours()*60+n.getMinutes();var f=today();var d0=0;if(!hab(f)||m>=fin){f=nextHab(f)}else if(m>ini)d0=Math.min(0.999,(m-ini)/(fin-ini));return {f0:f,d0:d0,ini:ini,fin:fin,len:len}}
  function dCal(L,d,fin){var x=L.d0+d;if(fin&&x>0)x-=1e-6;var f=L.f0;while(x>=1){x-=1;f=nextHab(f)}var m=L.ini+x*(L.fin-L.ini);return {f:f,h:hhmm(m)}}
  function famColor(code){var V=S.M.vinculos&&S.M.vinculos.items||{};var fam=V[code]||null;var col=null;try{col=fam?(colorDeCodigo(code,fam)||'SIN PINTAR'):null}catch(e){}return {fam:fam,col:col}}
  function prioCodigos(codes,VT){var best=null;codes.forEach(function(c){(VT[c]||[]).forEach(function(p){var k={tier:p.prio?0:1,fecha:p.fecha||'9999',orden:p.orden,cliente:p.cliente,code:c};if(!best||k.tier<best.tier||(k.tier===best.tier&&k.fecha<best.fecha))best=k})});return best}
  /* piezas que se pintan de cada artículo: las que tuvieron órdenes de pintura (que siguen existiendo en el maestro) */
  function piezasPint(){var P=S.M.productos&&S.M.productos.items||{};var R={};(S.opint||[]).forEach(function(o){var f=null;try{f=famOpint(o)}catch(e){}if(!f||o.armada)return;var pr=P[f];var k=String(o.key||'');
      if(pr){var ok=k.indexOf('C:')===0?(pr.piezas||[]).some(function(p){return nrm(p.codigo||'')===nrm(k.slice(2))}):(pr.piezas||[]).some(function(p){return nrm(p.pieza||'')===nrm(k.split('|').slice(1).join('|'))});if(!ok)return}
      var y=R[f]||(R[f]={});if(!y[k]){var cx=1;if(pr){var pz=(pr.piezas||[]).find(function(p){return k.indexOf('C:')===0?nrm(p.codigo||'')===nrm(k.slice(2)):nrm(p.pieza||'')===nrm(k.split('|').slice(1).join('|'))});cx=+(pz&&pz.cant)||1}y[k]={key:k,pieza:o.pieza,codigo:o.codigo||null,arts:o.arts||[f],cx:cx}}});return R}
  function planPintura(RT,VT,FS){var P=S.M.productos&&S.M.productos.items||{};var LP=lineaCal('pintura');var LT={len:DAYMIN};
    /* cuándo termina el taller cada pieza (en días hábiles desde ahora) */
    var tFin={},tLst={};RT.G.forEach(function(p){RT.op[p.id].rows.forEach(function(r){var l=r.j.l;var k=l.codigo?'C:'+l.codigo:r.j.o.articulo+'|'+l.pieza;var last=!(l.ops||[]).some(function(w){return w.seq>r.j.w.seq});if(!last)return;tFin[k]=Math.max(tFin[k]||0,r.fin/DAYMIN);(tLst[k]=tLst[k]||[]).push({d:r.fin/DAYMIN,q:r.j.qty})})});
    /* lista para pintar cuando el taller sacó del último paso la cantidad que hace falta (no cuando termina la última OP de esa pieza) */
    var rdyQ=function(k,q){var L=(tLst[k]||[]).slice().sort(function(a,b){return a.d-b.d});var acc=0;for(var i=0;i<L.length;i++){acc+=L[i].q;if(acc>=q)return L[i].d}return L.length?L[L.length-1].d:0};
    var fasonFam=function(f){return !P[f]};
    var listo=function(key,fam,q){if(fasonFam(fam)){var fs=FS[fam];if(fs&&fs.fecha&&fs.fecha>today()){var d=0,g=today();while(g<fs.fecha&&d<200){g=nextHab(g);d++}return {d:d,fason:true,fecha:fs.fecha}}return {d:0,fason:true,sinFecha:!(fs&&fs.fecha)}}return {d:rdyQ(key,q||0),sinOP:!(key in tFin)}};
    var J=[];var PZ=piezasPint();
    /* 1) órdenes de pintura abiertas */
    var cub={};(typeof opintAbiertas==='function'?opintAbiertas():[]).forEach(function(o){var q=+o.falta;if(!(q>0))q=+o.cant||0;if(!(q>0))return;var f=null;try{f=famOpint(o)}catch(e){}
      var codes=Object.keys(S.M.vinculos.items||{}).filter(function(c){var fc=famColor(c);return fc.fam===f&&nrm(fc.col||'')===nrm(o.color||'')});var pr=prioCodigos(codes,VT)||{tier:2,fecha:o.fecha_req||'9999',orden:'',cliente:'sin pedido pendiente'};
      var ls=listo(o.key,f,q);J.push({id:o.id,o:o,key:o.key,fam:f,color:o.color||'',pieza:o.pieza,qty:q,pr:pr,rdy:ls.d,ls:ls,std:stdPint(o.key)||0,nueva:false,armada:!!o.armada,txt:(o.numero||'')+' '+(o.pieza||'')});
      var ck=o.key+'§'+nrm(o.color||'');cub[ck]=(cub[ck]||0)+q});
    /* 2) lo que falta pintar según el pendiente: juegos por artículo y color */
    var need={};(S.P.pendiente&&S.P.pendiente.items||[]).forEach(function(r){var q=-(+r.pron||0);if(!(q>0))return;var fc=famColor(r.code);if(!fc.fam||!fc.col||fc.col==='SIN PINTAR')return;var k=fc.fam+'§'+fc.col;var y=need[k]||(need[k]={fam:fc.fam,col:fc.col,q:0,codes:[]});y.q+=q;y.codes.push(r.code)});
    (typeof oarmAbiertas==='function'?oarmAbiertas():[]).forEach(function(o){var k=(o.fam||'')+'§'+(o.color||'');if(need[k])need[k].q-=Math.max(0,+o.falta||0)});
    Object.values(need).forEach(function(y){if(!(y.q>0))return;var pzs=PZ[y.fam]?Object.values(PZ[y.fam]):[];if(!pzs.length)return;var pr=prioCodigos(y.codes,VT)||{tier:2,fecha:'9999',orden:'',cliente:'sin pedido pendiente'};
      pzs.forEach(function(pz){var q=Math.ceil(y.q*pz.cx)-(cub[pz.key+'§'+nrm(y.col)]||0);if(!(q>0))return;var ls=listo(pz.key,y.fam,q);
        J.push({id:'n-'+pz.key+'§'+y.col,o:null,key:pz.key,fam:y.fam,color:y.col,pieza:pz.pieza,pz:pz,qty:q,pr:pr,rdy:ls.d,ls:ls,std:stdPint(pz.key)||0,nueva:true,txt:(pz.pieza||pz.key)})})});
    /* 3) secuencia de la cadena */
    var t=0,col=null,rows=[],cambios=0,hecho={};
    for(var g=0;g<2000;g++){var rest=J.filter(function(j){return !hecho[j.id]});if(!rest.length)break;
      var t0=Math.min.apply(null,rest.map(function(j){return Math.max(t,j.rdy)}));var cand=rest.filter(function(j){return Math.max(t,j.rdy)<=t0+0.05});cand.sort(mejorP);var top=cand[0];
      var lim=addDays(top.pr.fecha.length===10?top.pr.fecha:today(),ADEL);var mismo=cand.filter(function(j){return nrm(j.color)===nrm(col||'')&&(top.pr.tier===2||j.pr.tier===top.pr.tier&&j.pr.fecha<=lim)});if(mismo.length){mismo.sort(mejorP);top=mismo[0]}
      var ini=Math.max(t,top.rdy);var ca=col!==null&&nrm(top.color)!==nrm(col);var std=top.std||STD_PINT_DEF;var min=(ca?CAMBIO_COLOR:0)+top.qty/std*60;var fin=ini+min/LP.len;
      rows.push({j:top,ini:ini,fin:fin,cambio:ca,sinStd:!top.std});if(ca)cambios++;col=top.color;t=fin;hecho[top.id]=1}
    return {rows:rows,cambios:cambios,L:LP,tFin:tFin}}
  function mejorP(a,b){return a.pr.tier!==b.pr.tier?a.pr.tier-b.pr.tier:(a.pr.fecha<b.pr.fecha?-1:a.pr.fecha>b.pr.fecha?1:(a.o&&!b.o?-1:!a.o&&b.o?1:0))}
  function planArmado(RT,RP,VT){var LA=lineaCal('armado');var gente=(S.M.personal&&S.M.personal.items||[]).filter(function(p){if(p.activo===false)return false;try{return areaDe(p.id,today())==='armado'}catch(e){return p.area==='armado'}});var hs=0;gente.forEach(function(p){var h=null;try{h=S.horas?estadoHoras(p.id,today()):null}catch(e){}if(!(h&&h.aus))hs++});var pers=Math.max(1,hs);
    var pFin={};RP.rows.forEach(function(r){var k=(r.j.fam||'')+'§'+nrm(r.j.color||'');pFin[k]=Math.max(pFin[k]||0,r.fin)});
    var tFam={};RT.G.forEach(function(p){RT.op[p.id].rows.forEach(function(r){tFam[r.j.o.articulo]=Math.max(tFam[r.j.o.articulo]||0,r.fin/DAYMIN)})});
    var rdy=function(fam,col){var k=(fam||'')+'§'+nrm(col||'');return Math.max(pFin[k]||0,!col||col==='SIN PINTAR'?(tFam[fam]||0):0)};
    var J=[];var oa={};(typeof oarmAbiertas==='function'?oarmAbiertas():[]).forEach(function(o){var q=Math.max(0,+o.falta||0);if(!q)return;var pr=prioCodigos([o.code],VT)||{tier:2,fecha:o.fecha_req||'9999',orden:'',cliente:'sin pedido pendiente'};
      J.push({id:o.id,o:o,code:o.code,fam:o.fam,color:o.color,qty:q,pr:pr,rdy:rdy(o.fam,o.color),std:stdArm(o.code)||0,nueva:false});oa[o.code]=(oa[o.code]||0)+q});
    (S.P.pendiente&&S.P.pendiente.items||[]).forEach(function(r){var q=-(+r.pron||0)-(oa[r.code]||0);if(!(q>0))return;var fc=famColor(r.code);if(!fc.fam)return;var pr=prioCodigos([r.code],VT)||{tier:2,fecha:'9999',orden:'',cliente:'sin pedido pendiente'};
      J.push({id:'n-'+r.code,o:null,code:r.code,fam:fc.fam,color:fc.col,qty:q,pr:pr,rdy:rdy(fc.fam,fc.col),std:stdArm(r.code)||0,nueva:true})});
    var t=0,rows=[],hecho={};for(var g=0;g<3000;g++){var rest=J.filter(function(j){return !hecho[j.id]});if(!rest.length)break;var t0=Math.min.apply(null,rest.map(function(j){return Math.max(t,j.rdy)}));var cand=rest.filter(function(j){return Math.max(t,j.rdy)<=t0+0.05});cand.sort(mejorP);var top=cand[0];
      var ini=Math.max(t,top.rdy);var std=top.std||STD_ARM_DEF;var fin=ini+(top.qty/(std*pers)*60)/LA.len;rows.push({j:top,ini:ini,fin:fin,sinStd:!top.std});t=fin;hecho[top.id]=1}
    return {rows:rows,L:LA,pers:pers}}
  async function fason(){try{var s=await S.db.doc('planificacion/fason').get();return s&&s.exists?(s.data().items||{}):{}}catch(e){return {}}}

  /* ---------- ventana de la propuesta: Taller · Pintura · Armado ---------- */
  async function abrir(tab){if(!S.canPlan){toast('Solo planificación');return}var m=document.createElement('div');m.className='modal';m.innerHTML='<div class="dlg" style="width:min(1150px,100%)"><p class="note">Armando el plan…</p></div>';document.body.appendChild(m);m.onclick=function(e){if(e.target===m||e.target.hasAttribute('data-x'))m.remove()};
    var VT;try{VT=await ventas()}catch(e){m.querySelector('.dlg').innerHTML='<p class="note">'+E(e.message)+'</p><button class="btn" data-x>Cerrar</button>';return}
    var FS=await fason();var PS=await puestosGuardados();
    var R=planificar(VT,true,PS),R0=planificar(VT,false,PS);var RP=planPintura(R,VT,FS);var RA=planArmado(R,RP,VT);PT.res=R;PT.resP=RP;PT.resA=RA;var CI=calIni();PT.tab=tab||PT.tab||'taller';
    var finTxt=function(t){var c=toCal(CI,t,true);return diaTxt(c.f)+' '+c.h};var iniTxt=function(t){var c=toCal(CI,t,false);return diaTxt(c.f)+' '+c.h};
    var dTxt=function(L,d,f){var c=dCal(L,d,f);return diaTxt(c.f)+' '+c.h};
    var tierTxt=function(pr){return pr.tier===0?'<span class="pill lamp">'+E(/FALAB/i.test(pr.cliente)?'Falabella':/CENCO/i.test(pr.cliente)?'Cencosud':pr.cliente)+'</span> ':''};
    var prTxt=function(pr){return pr.orden?E(pr.orden)+' del '+E(fmtD(pr.fecha))+(pr.tier===0?'':' · '+E(pr.cliente)):'sin pedido'+(pr.fecha&&pr.fecha!=='9999'?' · req. '+E(fmtD(pr.fecha)):'')};
    var horas=0;R.G.forEach(function(p){R.op[p.id].rows.forEach(function(r){horas+=r.fin-r.ini})});
    /* pedidos de Cencosud/Falabella: cuándo termina cada etapa */
    var cen={};var addC=function(pr,et,fin,ref){if(pr.tier!==0)return;var k=pr.orden||ref;var y=cen[k]||(cen[k]={pr:pr,t:null,p:null,a:null});y[et]=y[et]==null?fin:Math.max(y[et],fin)};
    R.G.forEach(function(p){R.op[p.id].rows.forEach(function(r){addC(r.j.pr,'t',r.fin/DAYMIN,'OP '+r.j.o.numero)})});RP.rows.forEach(function(r){addC(r.j.pr,'p',r.fin,r.j.key)});RA.rows.forEach(function(r){addC(r.j.pr,'a',r.fin,r.j.code)});
    var cenL=Object.values(cen).sort(function(a,b){return a.pr.fecha<b.pr.fecha?-1:1});
    var dia=function(L,d){return d==null?'–':dTxt(L,d,true)};var LT={f0:CI.f0,d0:CI.w0/DAYMIN,ini:360,fin:840};
    var h='<div class="dlg" style="width:min(1150px,100%);max-height:92vh;display:flex;flex-direction:column"><div class="pzh" style="align-items:center;flex:0 0 auto"><h2 style="margin:0">Plan automático · propuesta</h2><button class="btn link" data-x>Cerrar</button></div><div style="overflow:auto;min-height:0;flex:1 1 auto;padding-right:6px">'+
      '<p class="note">Prioridad: Cencosud y Falabella, después el pedido de venta más antiguo. Se adelanta hasta '+ADEL+' días lo que no requiere cambio (misma matriz en taller, mismo color en pintura). Tiempos a estándar (100%). Cada sector se confirma por separado, con el botón de arriba de su pestaña; nada cambia hasta confirmarlo.</p>'+
      (cenL.length?'<h3 style="margin-bottom:4px">Cencosud / Falabella</h3><div class="tw"><table><tr><th>Pedido</th><th>Fecha</th><th>Taller termina</th><th>Pintura termina</th><th>Armado termina</th></tr>'+cenL.map(function(y){return '<tr><td>'+tierTxt(y.pr)+E(y.pr.orden)+'</td><td>'+E(fmtD(y.pr.fecha))+'</td><td>'+E(dia(LT,y.t))+'</td><td>'+E(dia(RP.L,y.p))+'</td><td>'+E(dia(RA.L,y.a))+'</td></tr>'}).join('')+'</table></div>':'')+
      '<div class="tabs ptabs" style="margin-top:12px"><button data-ptt="taller">Taller</button><button data-ptt="pintura">Pintura</button><button data-ptt="armado">Armado</button></div><div id="ptB"></div></div></div>';
    m.innerHTML=h;
    var B=m.querySelector('#ptB');
    var vTaller=function(){var s='<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="kpi"><b>'+R.cambios+'</b><span>cambios de formato (solo por prioridad serían '+R0.cambios+')</span></div><div class="kpi"><b>'+E(finTxt(R.total))+'</b><span>termina todo el taller</span></div><div class="kpi"><b>'+R.J.length+'</b><span>pasos, '+N(horas/60)+' h, '+R.G.length+' operarios</span></div><div class="kpi"><b>'+R.sinGente.length+'</b><span>pasos sin operario que sepa hacerlos</span></div></div>'+
        '<p class="note">Cada operario en las máquinas que manejó en los últimos 90 días. Dos tornos por persona solo si una pieza tarda más de '+DOS_TO+' s. Cambio de formato con la preparación de la ruta ('+PREP_DEF+' min si no tiene).</p>';
      R.G.slice().sort(function(a,b){return a.nombre.localeCompare(b.nombre,'es')}).forEach(function(p){var rows=R.op[p.id].rows;if(!rows.length)return;var ms=[];rows.forEach(function(r){if(r.m&&ms.indexOf(r.m)<0)ms.push(r.m)});
        var nf2=rows.filter(function(r){return r.fuera}).length;s+='<details style="margin:6px 0"><summary><b>'+E(p.nombre)+'</b> · puesto <b>'+E(p.puesto||'sin definir')+'</b> <span class="note">('+E(p.puestoSrc)+')</span> <button class="btn link" data-ptpu="'+E(p.id)+'" style="padding:0 4px;font-size:12px">cambiar</button> · '+rows.length+' tareas · '+E(ms.join(', '))+(nf2?' · <span class="pill lamp">'+nf2+' fuera de su puesto</span>':'')+' · '+rows.filter(function(r){return r.cambio}).length+' cambios · hasta '+E(finTxt(rows[rows.length-1].fin))+'</summary><div class="tw"><table><tr><th>Máquina</th><th>Tarea</th><th class="n">Cant.</th><th>Pedido</th><th>Inicio</th><th>Fin</th><th></th></tr>'+
          rows.map(function(r){return '<tr><td><b>'+E(r.m||'–')+'</b></td><td>'+tierTxt(r.j.pr)+E(r.j.txt)+(r.j.mx?' <span class="note">matriz '+E(r.j.mx)+'</span>':'')+'</td><td class="n">'+N(r.j.qty)+'</td><td class="note">'+prTxt(r.j.pr)+'</td><td>'+E(iniTxt(r.ini))+'</td><td>'+E(finTxt(r.fin))+'</td><td>'+(r.sigue?'<span class="pill ok">en curso</span>':r.cambio?'<span class="pill bad">cambio '+N(r.j.prep)+' min</span>':'<span class="pill">mismo formato</span>')+(r.par?' <span class="pill lamp">2 tornos</span>':'')+(r.fuera?' <span class="pill lamp">fuera de su puesto</span>':'')+'</td></tr>'}).join('')+'</table></div></details>'});
      if(R.sinGente.length)s+='<h3>Sin operario que sepa hacerlos</h3><div class="note">'+R.sinGente.map(function(j){return E(j.txt)+' ('+N(j.qty)+')'}).join('<br>')+'</div>';
      s+='<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn sec" id="ptXls">Bajar Excel</button><button class="btn" id="ptApl">Confirmar taller: pasar a la fila de cada operario</button></div>';return s};
    var famsFason=function(){var P=S.M.productos&&S.M.productos.items||{};var f={};RP.rows.forEach(function(r){if(r.j.ls&&r.j.ls.fason)f[r.j.fam]=1});return Object.keys(f).sort()};
    var vPint=function(){var nv=RP.rows.filter(function(r){return r.j.nueva}).length;var fin=RP.rows.length?RP.rows[RP.rows.length-1].fin:0;
      var s='<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="kpi"><b>'+RP.rows.length+'</b><span>tandas ('+(RP.rows.length-nv)+' órdenes abiertas, '+nv+' por crear)</span></div><div class="kpi"><b>'+RP.rows.filter(function(r){return r.j.nueva&&r.j.ls&&r.j.ls.sinOP}).length+'</b><span>nuevas sin OP en taller (se toman con stock)</span></div><div class="kpi"><b>'+RP.cambios+'</b><span>cambios de color</span></div><div class="kpi"><b>'+E(RP.rows.length?dTxt(RP.L,fin,true):'–')+'</b><span>termina la cadena</span></div></div>'+
        '<p class="note">Una cadena. Lo que falta pintar sale del pendiente (juegos por artículo y color, menos órdenes de armado y de pintura abiertas). Cada pieza entra cuando el taller la termina según su plan; si no tiene nada pendiente en taller, ya está. Cambio de color: '+CAMBIO_COLOR+' min. Sin estándar de pintura se usa '+STD_PINT_DEF+'/h.</p>';
      var ff=famsFason();if(ff.length)s+='<div class="panel" style="margin:8px 0"><b>Fasón</b> <span class="note">Artículos sin listado en el maestro: las piezas vienen de afuera. Cargá cuándo llegan; sin fecha se toman como disponibles.</span><div class="row" style="gap:10px;flex-wrap:wrap;margin-top:6px">'+ff.map(function(f){var v=(FS[f]&&FS[f].fecha)||'';return '<label class="f" style="flex:0 0 170px">'+E(f)+' llega<input type="date" data-pfs="'+E(f)+'" value="'+E(v)+'"></label>'}).join('')+'</div></div>';
      s+='<div class="tw"><table><tr><th>#</th><th>Pieza</th><th>Color</th><th class="n">Cant.</th><th>Pedido</th><th>Lista</th><th>Inicio</th><th>Fin</th><th></th></tr>'+RP.rows.map(function(r,i){var j=r.j;var lista=j.ls&&j.ls.fason?(j.ls.fecha?'fasón '+fmtD(j.ls.fecha):'<span class="pill bad">fasón sin fecha</span>'):(j.rdy>0?'taller '+E(dTxt(RP.L,j.rdy,true)):(j.nueva&&j.ls&&j.ls.sinOP?'<span class="pill lamp" title="No hay OP en taller para esta pieza: se toma como que hay stock. Si no hay, lanzá la OP desde Planificación.">sin OP en taller</span>':'ya'));
          return '<tr><td>'+(i+1)+'</td><td>'+tierTxt(j.pr)+(j.o?'<b>'+E(j.o.numero)+'</b> ':'<span class="pill">nueva</span> ')+E(j.fam||'')+' · '+E(j.pieza||j.key)+(j.armada?' <span class="pill lamp">sale armada</span>':'')+'</td><td>'+E(j.color)+'</td><td class="n">'+N(j.qty)+'</td><td class="note">'+prTxt(j.pr)+'</td><td class="note">'+lista+'</td><td>'+E(dTxt(RP.L,r.ini))+'</td><td>'+E(dTxt(RP.L,r.fin,true))+'</td><td>'+(r.cambio?'<span class="pill bad">cambio de color</span>':'')+(r.sinStd?' <span class="pill bad">sin estándar</span>':'')+'</td></tr>'}).join('')+'</table></div>'+
        '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><label class="note" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="ptPN" style="width:auto"> crear también las órdenes nuevas que empiezan en los próximos 3 días</label><button class="btn" id="ptPApl">Confirmar pintura: ordenar la línea</button></div>';return s};
    var vArm=function(){var nv=RA.rows.filter(function(r){return r.j.nueva}).length;var fin=RA.rows.length?RA.rows[RA.rows.length-1].fin:0;
      var s='<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div class="kpi"><b>'+RA.rows.length+'</b><span>códigos ('+(RA.rows.length-nv)+' órdenes abiertas, '+nv+' por crear)</span></div><div class="kpi"><b>'+RA.pers+'</b><span>personas de armado hoy</span></div><div class="kpi"><b>'+E(RA.rows.length?dTxt(RA.L,fin,true):'–')+'</b><span>termina todo armado</span></div></div>'+
        '<p class="note">Una sola fila con toda la gente de armado. Cada código arranca cuando su artículo y color terminan de pintarse (o el taller, si no se pinta). Sin estándar de armado se usa '+STD_ARM_DEF+'/h por persona. Las órdenes nuevas se crean desde el plan de armado, como siempre.</p>'+
        '<div class="tw"><table><tr><th>#</th><th>Código</th><th>Color</th><th class="n">Cant.</th><th>Pedido</th><th>Listo para armar</th><th>Inicio</th><th>Fin</th><th></th></tr>'+RA.rows.map(function(r,i){var j=r.j;return '<tr><td>'+(i+1)+'</td><td>'+tierTxt(j.pr)+(j.o?'<b>'+E(j.o.numero)+'</b> ':'<span class="pill">nueva</span> ')+'<b>'+E(j.code)+'</b> <span class="note">'+E(j.fam||'')+'</span></td><td>'+E(j.color||'')+'</td><td class="n">'+N(j.qty)+'</td><td class="note">'+prTxt(j.pr)+'</td><td class="note">'+(j.rdy>0?E(dTxt(RA.L,j.rdy,true)):'ya')+'</td><td>'+E(dTxt(RA.L,r.ini))+'</td><td>'+E(dTxt(RA.L,r.fin,true))+'</td><td>'+(r.sinStd?'<span class="pill bad">sin estándar</span>':'')+'</td></tr>'}).join('')+'</table></div>'+
        '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn" id="ptAApl">Confirmar armado: ordenar la línea</button></div>';return s};
    var show=function(){m.querySelectorAll('[data-ptt]').forEach(function(b){b.classList.toggle('on',b.dataset.ptt===PT.tab)});B.innerHTML=PT.tab==='pintura'?vPint():PT.tab==='armado'?vArm():vTaller();
      /* el botón de confirmar de cada pestaña queda arriba y fijo, así se ve sin bajar */
      var bar=B.lastElementChild;if(bar&&bar.classList.contains('row')){bar.style.cssText+=';position:sticky;top:0;z-index:2;background:var(--panel,#fff);padding:8px 0;margin:0 0 10px;border-bottom:1px solid var(--line,#ddd)';B.insertBefore(bar,B.firstChild)}bindT()};
    m.querySelectorAll('[data-ptt]').forEach(function(b){b.onclick=function(){PT.tab=b.dataset.ptt;show()}});
    var bindT=function(){
      var x1=B.querySelector('#ptXls');if(x1)x1.onclick=function(){var A=[['Operario','Máquina','OP','Artículo','Pieza','Paso','Cantidad','Prioridad','Pedido','Cliente','Fecha pedido','Inicio','Fin','Cambio de formato','Matriz']];R.G.forEach(function(p){R.op[p.id].rows.forEach(function(r){var a=toCal(CI,r.ini),b=toCal(CI,r.fin,true);A.push([p.nombre,r.m||'',r.j.o.numero,r.j.o.articulo,r.j.l.pieza,r.j.w.op,r.j.qty,r.j.pr.tier===0?'Cencosud/Falabella':r.j.pr.tier===1?'Pedido':'Sin pedido',r.j.pr.orden||'',r.j.pr.cliente||'',r.j.pr.fecha!=='9999'?r.j.pr.fecha:'',a.f+' '+a.h,b.f+' '+b.h,r.cambio?'Sí':'',r.j.mx||''])})});
        var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(A),'Taller');
        var AP=[['#','Orden','Artículo','Pieza','Color','Cantidad','Pedido','Cliente','Fecha pedido','Inicio','Fin','Cambio de color']];RP.rows.forEach(function(r,i){var a=dCal(RP.L,r.ini),b=dCal(RP.L,r.fin,true);AP.push([i+1,r.j.o?r.j.o.numero:'nueva',r.j.fam||'',r.j.pieza||r.j.key,r.j.color,r.j.qty,r.j.pr.orden||'',r.j.pr.cliente||'',r.j.pr.fecha!=='9999'?r.j.pr.fecha:'',a.f+' '+a.h,b.f+' '+b.h,r.cambio?'Sí':''])});XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(AP),'Pintura');
        var AA=[['#','Orden','Código','Artículo','Color','Cantidad','Pedido','Cliente','Fecha pedido','Inicio','Fin']];RA.rows.forEach(function(r,i){var a=dCal(RA.L,r.ini),b=dCal(RA.L,r.fin,true);AA.push([i+1,r.j.o?r.j.o.numero:'nueva',r.j.code,r.j.fam||'',r.j.color||'',r.j.qty,r.j.pr.orden||'',r.j.pr.cliente||'',r.j.pr.fecha!=='9999'?r.j.pr.fecha:'',a.f+' '+a.h,b.f+' '+b.h])});XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(AA),'Armado');
        XLSX.writeFile(wb,'Plan '+today()+'.xlsx')};
      var x2=B.querySelector('#ptApl');if(x2)x2.onclick=async function(){if(!confirm('Se reemplaza la fila de tareas de los '+R.G.filter(function(p){return R.op[p.id].rows.length}).length+' operarios del plan por esta propuesta (las máquinas quedan las del plan). Los demás no se tocan. ¿Aplicar?'))return;
        try{var s=await S.db.doc('asignacion/cola').get();var d=s&&s.exists?JSON.parse(JSON.stringify(s.data())):{items:{}};d.items=d.items||{};var ts=new Date();var st=ts.toISOString().slice(0,10)+' '+String(ts.getHours()).padStart(2,'0')+':'+String(ts.getMinutes()).padStart(2,'0');
          R.G.forEach(function(p){var rows=R.op[p.id].rows;if(!rows.length)return;var x=d.items[p.id]||(d.items[p.id]={});var ms=[];rows.slice(0,2).forEach(function(r){if(r.m&&ms.indexOf(r.m)<0)ms.push(r.m)});if(rows[0]&&!rows[0].par)ms=ms.slice(0,1);x.maq=ms;
            x.tareas=rows.map(function(r){var t={id:newId(),ord:r.j.k,txt:r.j.txt,qty:r.j.qty,seg:r.j.seg,desde:st};if(r.m)t.maq=r.m;t.cm=r.cambio?r.j.prep:0;return t})});
          d.act=ts.toISOString();d.por=(S.perfil&&S.perfil.nombre)||'plan automático';d.plan={ts:d.act,cambios:R.cambios};await S.db.doc('asignacion/cola').set(d);toast('Plan aplicado a la fila de cada operario')}catch(e){console.error(e);toast('No se pudo aplicar')}};
      B.querySelectorAll('[data-ptpu]').forEach(function(b){b.onclick=async function(ev){ev.preventDefault();ev.stopPropagation();var p=R.G.find(function(x){return x.id===b.dataset.ptpu});var v=prompt((p?p.nombre:'')+': máquinas de su puesto, separadas por coma. Podés poner la máquina (SO4, LAS) o el tipo (PL, TO, BA, GU). Vacío = sale del historial.',p&&p.puestoSrc==='cargado'?p.puesto:(p?p.puesto:''));if(v===null)return;
        try{var s=await S.db.doc('planificacion/puestos').get();var d=s&&s.exists?s.data():{items:{}};d.items=d.items||{};if(v.trim())d.items[b.dataset.ptpu]=v.trim().toUpperCase();else delete d.items[b.dataset.ptpu];await S.db.doc('planificacion/puestos').set(d);toast('Puesto guardado: se recalcula');m.remove();abrir('taller')}catch(e){toast('No se pudo guardar')}}});
      B.querySelectorAll('[data-pfs]').forEach(function(i){i.onchange=async function(){try{var s=await S.db.doc('planificacion/fason').get();var d=s&&s.exists?s.data():{items:{}};d.items=d.items||{};d.items[i.dataset.pfs]={fecha:i.value||null,ts:new Date().toISOString()};await S.db.doc('planificacion/fason').set(d);toast('Fecha de fasón guardada: se recalcula');m.remove();abrir('pintura')}catch(e){toast('No se pudo guardar')}}});
      var x3=B.querySelector('#ptPApl');if(x3)x3.onclick=async function(){var crear=B.querySelector('#ptPN').checked;var ab=RP.rows.filter(function(r){return r.j.o});var nv=crear?RP.rows.filter(function(r){return !r.j.o&&r.ini<=3}):[];
        if(!confirm('Se ordena la línea de pintura según la propuesta ('+ab.length+' órdenes abiertas)'+(nv.length?' y se crean '+nv.length+' órdenes de pintura nuevas':'')+'. ¿Aplicar?'))return;
        try{for(var i=0;i<ab.length;i++){if(ab[i].j.o.seq!==i)await S.db.collection('opint').doc(ab[i].j.o.id).update({seq:i})}
          for(var k=0;k<nv.length;k++){var j=nv[k].j;var X={key:j.key,pieza:j.pz?j.pz.pieza:j.pieza,codigo:j.pz?j.pz.codigo:null,arts:j.pz?j.pz.arts:[j.fam]};var c=dCal(RP.L,nv[k].fin,true);
            await crearOrdenesPintura(X,[{c:j.color,q:j.qty}],{prioridad:j.pr.tier===0?'urgente':'normal',fecha_req:c.f,obs:'Plan automático'+(j.pr.orden?' · '+j.pr.orden:'')},null);await new Promise(function(r){setTimeout(r,1500)});
            var nn=(S.opint||[]).filter(function(o){return o.key===j.key&&nrm(o.color||'')===nrm(j.color)&&o.estado==='abierta'}).sort(function(a,b){return String(b.ts).localeCompare(String(a.ts))})[0];if(nn)await S.db.collection('opint').doc(nn.id).update({seq:ab.length+k})}
          toast('Línea de pintura ordenada'+(nv.length?' y '+nv.length+' órdenes creadas':''))}catch(e){console.error(e);toast('No se pudo aplicar')}};
      var x4=B.querySelector('#ptAApl');if(x4)x4.onclick=async function(){var ab=RA.rows.filter(function(r){return r.j.o});if(!confirm('Se ordena la línea de armado según la propuesta ('+ab.length+' órdenes abiertas). ¿Aplicar?'))return;
        try{for(var i=0;i<ab.length;i++){if(ab[i].j.o.seq!==i)await S.db.collection('oarm').doc(ab[i].j.o.id).update({seq:i})}toast('Línea de armado ordenada')}catch(e){toast('No se pudo aplicar')}}};
    show()}
  PT.abrir=abrir;PT.planificar=planificar;PT.ventasP=ventas;PT.planPintura=planPintura;PT.planArmado=planArmado;PT.fason=fason;PT.puestosGuardados=puestosGuardados;
})();
