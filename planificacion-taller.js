/* Spotsline · Plan del día por persona en Taller (v3 2026-12-01: semana por persona y arrastre del plan anterior)
   Se agrega al panel con:  <script src="planificacion-taller.js"></script>  antes de </body> (después de reporte.js si está).
   Amplía Planificación → Asignación: a cada persona se le cargan las tareas del día (orden, pieza, operación, cantidad)
   y va sumando las horas contra la jornada (7 h 35 min netas + horas extra planificadas). */
(function(){
  var JOR=455, INI=6*60, DES_I=10*60+25, DES_F=10*60+50; // jornada neta, inicio, desayuno
  function hm(min){min=Math.round(min);var h=Math.floor(min/60),m=min%60;return h+':'+String(m).padStart(2,'0')}
  function reloj(min){min=Math.round(min);return String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0')}
  function fin(desde,dur){var t=desde;if(t<DES_I&&t+dur>DES_I){dur-=DES_I-t;t=DES_F}else if(t>=DES_I&&t<DES_F)t=DES_F;return t+dur}
  function diaCorto(f){var d=new Date(f+'T12:00:00');return ['dom','lun','mar','mié','jue','vie','sáb'][d.getDay()]+' '+String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')}
  function nfx(x){return typeof nf==='function'?nf(x):Math.round(x).toLocaleString('es-AR')}
  function escx(s){return typeof esc==='function'?esc(s):String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

  function wo(key){var p=key.split('|');var o=(S.ordenes||[]).find(function(z){return z.id===p[0]});var l=o&&o.lineas.find(function(z){return z.pieza===p[1]});var w=l&&l.ops.find(function(z){return z.seq==p[2]});return {o:o,l:l,w:w}}
  function txtDe(key){var r=wo(key);return r.o&&r.l&&r.w?('OP '+r.o.numero+' '+r.o.articulo+' · '+r.l.pieza+' · paso '+r.w.op):key}
  /* cambio de matriz / preparación antes de una tarea (2026-12-09): el de la ruta de la orden, si no el del listado de operaciones, si no el del tipo de máquina; en cada tarea se puede corregir */
  function prepDe(key){var r=wo(key);if(!r.w)return 0;var v=+r.w.prep;if(!(v>0)){try{var mo=typeof opsMaestroLinea==='function'?opsMaestroLinea(r.o,r.l):null;var mw=mo&&(mo.find(function(x){return x.seq==r.w.seq&&x.op===r.w.op})||mo.find(function(x){return x.op===r.w.op}));v=+(mw&&mw.prep)||0}catch(e){v=0}}
    if(!(v>0)){var TT=(S.M.centros&&S.M.centros.tipos)||{};v=+((TT[r.w.tipo]||{}).prep)||0}return v>0?v:0}
  function cmDe(z){return z.cm!=null&&z.cm!==''?Math.max(0,+z.cm||0):prepDe(z.ord)}
  function faltaDe(key){var r=wo(key);if(!r.w)return 0;var p=S.prog&&S.prog.get?S.prog.get(woKey(r.o.id,r.l.pieza,r.w.seq)):null;return Math.max(0,r.l.cant-(p?p.qty:0))}

  function init(){
    if(typeof ASG==='undefined'||ASG.__plan) return !!(typeof ASG!=='undefined');
    ASG.__plan=true;
    var render0=ASG.render, filas0=ASG.filas;

    ASG.tareas=function(pid){var x=this.it(pid);x.tareas=x.tareas||[];return x.tareas};
    /* paso anterior (2026-12-08): cada tarea necesita que la pieza ya haya pasado por la operación previa de su ruta, o que esa operación esté asignada antes (en días anteriores o en este plan, terminando antes que esta tarea) */
    ASG.planesPrevios=function(){var self=this,f=this.f;if(this._pp&&this._pp.f===f)return this._pp.d;this._pp={f:f,d:null};
      (async function(){var out=[];var d=today(),n=0;while(d<f&&n<10){try{var x=await self.leer(d);if(x)out.push(x)}catch(e){}d=self.proxHabil(d);n++}if(self._pp&&self._pp.f===f){self._pp.d=out;if(self.f===f&&document.getElementById('tpA'))self.render()}})();return null};
    ASG._tl=function(){if(this._tlc)return this._tlc;var self=this,por={},fin={};for(var pid in this.d.items){var x=this.d.items[pid];if(!x||x.aus||!(x.tareas||[]).length)continue;var SM=this.semana(pid);
        SM.segs.forEach(function(s){var sg=+s.z.seg||0;if(!sg)return;(por[s.z.ord]=por[s.z.ord]||[]).push({dia:s.dia,t:s.fin,q:(s.min-(s.pmin||0))*60/sg})});
        (x.tareas||[]).forEach(function(z,i){if(z._fin)fin[pid+'#'+i]={dia:z._fin.dia,t:z._fin.t}})}
      return this._tlc={por:por,fin:fin}};
    ASG.faltaPrevio=function(pid,i){var x=this.d.items[pid];var z=x&&(x.tareas||[])[i];if(!z||!(+z.qty>0))return null;var r=wo(z.ord);if(!r.w||!r.l)return null;
      var ops=r.l.ops.slice().sort(function(a,b){return a.seq-b.seq});var ix=-1;ops.forEach(function(w,j){if(w.seq==r.w.seq)ix=j});if(ix<=0)return null;var pw=ops[ix-1];
      var kP=r.o.id+'|'+r.l.pieza+'|'+pw.seq;var gP=S.prog.get(woKey(r.o.id,r.l.pieza,pw.seq)),gT=S.prog.get(woKey(r.o.id,r.l.pieza,r.w.seq));
      var disp=Math.max(0,(gP?gP.qty:0)-(gT?gT.qty:0));
      var ant=0;(this.planesPrevios()||[]).forEach(function(D){for(var k in (D.items||{})){if(D.items[k].aus)continue;(D.items[k].tareas||[]).forEach(function(t){if(t.ord===kP)ant+=+t.qty||0})}});ant=Math.min(ant,faltaDe(kP));
      var T=this._tl();var fz=T.fin[pid+'#'+i];if(!fz)return null;var antes=function(a){return a.dia<fz.dia||(a.dia===fz.dia&&a.t<=fz.t+0.5)};
      var plan=0,nec=0;(T.por[kP]||[]).forEach(function(s){if(antes(s))plan+=s.q});(T.por[z.ord]||[]).forEach(function(s){if(antes(s))nec+=s.q});
      plan=Math.round(plan);nec=Math.round(nec);if(nec<=disp+ant+plan)return null;return {op:pw.op,seq:pw.seq,disp:disp,ant:ant,plan:plan,necesita:nec}};
    /* quiénes más tienen asignada la misma tarea en este plan (2026-12-09) */
    ASG.quienOtros=function(key,pid,idx){var out=[];for(var k in this.d.items){var x=this.d.items[k];if(x.aus)continue;(x.tareas||[]).forEach(function(z,i){if(z.ord===key&&!(k===pid&&i===idx)&&(+z.qty||0)>0){var n=typeof persona==='function'?persona(k):k;out.push((k===pid?'esta misma persona':n)+' '+nfx(+z.qty))}})}return out.join(', ')};
    ASG.planOtros=function(key,pid,idx){var s=0;for(var k in this.d.items){var t=this.d.items[k].tareas||[];if(this.d.items[k].aus)continue;t.forEach(function(z,i){if(z.ord===key&&!(k===pid&&i===idx))s+=+z.qty||0})}return s};
    /* dos máquinas a la vez (ej. TO1 + TO2 con el mismo operario, desde 2026-12-07): las tareas se reparten entre las dos y corren en paralelo. Cada tarea va a la máquina de su tipo; si las dos sirven, a la que se libera primero. */
    ASG.lanes=function(pid){var self=this;var x=this.d.items[pid]||{};var ms=(x.maq||[]).filter(function(m){return m&&!self.esSec(m)});var T=x.tareas||[];/* a la vez solo en tornos (2026-12-09): con guillotina, balancín, etc. la persona hace una tarea atrás de la otra aunque tenga dos máquinas */if(ms.length<2||!ms.every(function(m){return centroTipo(m)==='TO'}))return {n:1,ms:ms,of:T.map(function(){return 0})};
      var tot=[0,0];var of=T.map(function(z){if(z.maq&&ms.indexOf(z.maq)>=0){var ix=ms.indexOf(z.maq);tot[ix]+=(+z.seg||0)*(+z.qty||0)/60+cmDe(z);return ix}var w=wo(z.ord).w;var tp=w&&w.tipo;var c=[0,1].filter(function(i){return !tp||centroTipo(ms[i])===tp});if(!c.length)c=[0,1];var l=c.length===1?c[0]:(tot[0]<=tot[1]?0:1);tot[l]+=(+z.seg||0)*(+z.qty||0)/60;return l});return {n:2,ms:ms,of:of}};
    ASG.calc=function(pid){var x=this.d.items[pid]||{};var T=x.tareas||[];var disp=JOR+(+x.hx||0)*60-(x.hx>0?25:0);var L=this.lanes(pid);var t=[INI,INI],u=[0,0];
      var rows=T.map(function(z,i){var l=L.of[i]||0;var seg=+z.seg||0;var cm=cmDe(z);var min=seg*(+z.qty||0)/60+cm;var a=t[l];t[l]=fin(t[l],min);u[l]+=min;return {z:z,min:min,cm:cm,ini:a,fin:t[l],lane:l,maq:L.n>1?L.ms[l]:null}});
      return {rows:rows,used:Math.max(u[0],u[1]),disp:disp,lanes:L.n}};

    /* proyección de la semana: las tareas en orden, una atrás de la otra; lo que no entra en el día pasa al día hábil siguiente (06:00 a 14:00, desayuno 10:25 a 10:50). Las horas extra cuentan solo el día planificado. */
    ASG.semana=function(pid){var x=this.d.items[pid]||{};var L=this.lanes(pid);var T=x.tareas||[];var dias=[this.f];var ST=[{di:0,t:INI},{di:0,t:INI}];var END=function(i){return 14*60+(i===0?(+x.hx||0)*60:0)};
      var neto=function(a,b){return Math.max(0,b-a-Math.max(0,Math.min(b,DES_F)-Math.max(a,DES_I)))};var segs=[];
      T.forEach(function(z,k){if(!((+z.qty||0)>0))return;var l=L.of[k]||0;var s=ST[l];var pr=cmDe(z),hecho=0;var rem=pr+(+z.seg||0)*(+z.qty||0)/60;
        while(rem>0.01){if(s.t>=END(s.di)-0.01){s.di++;if(!dias[s.di])dias[s.di]=ASG.proxHabil(dias[s.di-1]);s.t=INI}if(s.t>=DES_I&&s.t<DES_F)s.t=DES_F;
          var av=neto(s.t,END(s.di));if(av<=0.01){s.t=END(s.di);continue}var take=Math.min(rem,av);var e=fin(s.t,take);if(e>END(s.di))e=END(s.di);
          var pm=Math.min(take,Math.max(0,pr-hecho));hecho+=take;segs.push({k:k,z:z,lane:l,dia:dias[s.di],di:s.di,ini:s.t,fin:e,min:take,pmin:pm});rem-=take;s.t=e}
        z._fin={dia:dias[s.di],t:s.t,di:s.di}});
      return {segs:segs,dias:dias,lanes:L.n}};
    /* arrastre: si el día no tiene plan propio, se trae lo que quedaba del último plan guardado (lo que la proyección de ese plan ponía en este día o después), topeado por lo que todavía falta de cada orden */
    ASG.arrastre=async function(f){var f0=null,D=null;for(var i=1;i<=14&&!D;i++){var g=new Date(f+'T12:00:00');g.setDate(g.getDate()-i);var fs=g.toISOString().slice(0,10);var d=await this.leer(fs);if(d&&Object.values(d.items||{}).some(function(x){return (x.tareas||[]).some(function(z){return +z.qty>0})})){D=d;f0=fs}}
      if(!D)return null;var sd=this.d,sf=this.f;var items={},n=0;
      try{this.d=JSON.parse(JSON.stringify(D));this.f=f0;
        for(var pid in this.d.items){var x=this.d.items[pid];var it={maq:(x.maq||[]).slice(),obs:'',aus:false};
          if(!x.aus&&(x.tareas||[]).length){var S2=this.semana(pid);var rest={};var emp={};S2.segs.forEach(function(s){if(s.dia>=f)rest[s.k]=(rest[s.k]||0)+s.min-(s.pmin||0);else emp[s.k]=1});
            var T=(x.tareas||[]).filter(function(z){return (+z.qty||0)>0});var nt=[];
            T.forEach(function(z,k){if(!rest[k]||!(+z.seg>0))return;var q=Math.round(rest[k]*60/(+z.seg));var r=wo(z.ord);if(r.w)q=Math.min(q,faltaDe(z.ord));if(q>0){var nz={ord:z.ord,txt:z.txt||txtDe(z.ord),qty:q,seg:+z.seg};if(emp[k])nz.cm=0;else if(z.cm!=null)nz.cm=z.cm;if(z.maq)nz.maq=z.maq;nt.push(nz);n++}});
            if(nt.length)it.tareas=nt}
          if((it.maq||[]).some(Boolean)||it.tareas)items[pid]=it}}
      finally{this.d=sd;this.f=sf}
      return n?{fecha:f,items:items,arrastre:{desde:f0,tareas:n}}:null};
    var abrir0=ASG.abrir;
    ASG.abrir=async function(){if(!this.f)this.f=this.proxHabil(today());
      if(this.cargado!==this.f){var f=this.f;var d=await this.leer(f);var tiene=d&&Object.values(d.items||{}).some(function(x){return (x.tareas||[]).length});
        if(!tiene){var a=null;try{a=await this.arrastre(f)}catch(e){console.error(e)}
          if(a&&this.f===f){if(d)for(var k in d.items){var y=d.items[k];a.items[k]=Object.assign({},a.items[k]||{},{maq:(y.maq||[]).some(Boolean)?y.maq:((a.items[k]||{}).maq||[]),obs:y.obs||'',aus:!!y.aus})}
            this.cargado=f;this.d=a;this.sucio=true;this.render();return}}}
      return abrir0.apply(this,arguments)};

    ASG.render=function(){
      /* mantener el lugar de la página al re-dibujar (2026-12-07) */
      var _sy=window.scrollY,_sc=[],_e0=document.getElementById('tpA');for(var _n=_e0&&_e0.parentElement;_n;_n=_n.parentElement)if(_n.scrollTop>0)_sc.push([_n,_n.scrollTop]);
      var _rs=function(){if(Math.abs(window.scrollY-_sy)>2)window.scrollTo(0,_sy);_sc.forEach(function(a){a[0].scrollTop=a[1]})};setTimeout(_rs,0);requestAnimationFrame(_rs);
      render0.apply(this,arguments);
      var el=document.getElementById('tpA');if(!el||!this.d)return;
      this._tlc=null;var nFP=0;var self=this,f=this.f,ed=!!S.canPlan,P=this.gente(f).filter(function(p){var x=self.d.items[p.id];if(x&&x.aus)return false;return areaDe(p.id,f)==='taller'||!!(x&&(x.maq||[]).some(function(m){return m&&!self.esSec(m)}))});
      var tot={used:0,disp:0},html=P.map(function(p){
        var x=self.d.items[p.id]||{maq:[]};var maqs=(x.maq||[]).filter(function(m){return m&&!self.esSec(m)});
        var C=self.calc(p.id);tot.used+=C.used;tot.disp+=C.disp;var pct=C.disp?C.used/C.disp:0;
        var cls=pct>1.02?'bad':(pct>=0.9?'ok':'');
        var opts=[];maqs.forEach(function(m){workordersFor(centroTipo(m)).forEach(function(w){var k=w.o.id+'|'+w.l.pieza+'|'+w.w.seq;if(opts.some(function(o){return o.k===k}))return;
          var libre=Math.max(0,w.falta-self.planOtros(k,p.id,-1));if(!(libre>0))return;opts.push({k:k,t:m+' · OP '+w.o.numero+' '+w.o.articulo+' '+w.l.pieza+' paso '+w.w.op+' · faltan '+nfx(libre)+(w.w.seg?'':' · sin tiempo'),libre:libre,seg:w.w.seg||0})})});
        var filas=C.rows.map(function(r,i){var z=r.z;var falta=faltaDe(z.ord),otros=self.planOtros(z.ord,p.id,i);var sobra=(+z.qty||0)>Math.max(0,falta-otros);var fp=null;try{fp=self.faltaPrevio(p.id,i)}catch(e){console.error(e)}if(fp)nFP++;
          var SM=self.semana(p.id),zf=z._fin;var s0=SM.segs.filter(function(s){return s.z===z})[0];var hor=s0&&s0.di>0?diaCorto(s0.dia)+' '+reloj(s0.ini)+' → <b>'+diaCorto(zf.dia)+' '+reloj(zf.t)+'</b>':zf&&zf.di>0?reloj(r.ini)+' → <b>'+diaCorto(zf.dia)+' '+reloj(zf.t)+'</b>':reloj(r.ini)+'–'+reloj(r.fin);
          return '<tr'+(ed?' draggable="true" data-trow="'+escx(p.id)+'|'+i+'" title="Arrastrá para cambiar el orden o pasarla a otra persona"':'')+'><td class="note">'+(ed?'<span style="cursor:grab;opacity:.6;margin-right:4px">⋮⋮</span>':'')+(r.maq?'<b>'+escx(r.maq)+'</b> ':'')+hor+'</td><td>'+escx(wo(z.ord).w?txtDe(z.ord):(z.txt||z.ord))+(sobra?' <span class="pill lamp">más de lo que falta ('+nfx(Math.max(0,falta-otros))+')'+(otros>0?' · ya asignada a '+escx(self.quienOtros(z.ord,p.id,i)):'')+'</span>':'')+(fp?' <span class="pill bad" title="'+escx('Para esta tarea hacen falta '+nfx(fp.necesita)+' piezas que ya hayan pasado por el paso '+fp.op+'. Hay '+nfx(fp.disp)+' hechas esperando, '+nfx(fp.ant)+' asignadas en días anteriores y '+nfx(fp.plan)+' asignadas en este plan antes de que termine esta tarea.')+'">falta el paso '+escx(fp.op)+': alcanza para '+nfx(fp.disp+fp.ant+fp.plan)+' de '+nfx(fp.necesita)+'</span>':'')+'</td>'+
            '<td><input type="number" min="0" step="1" data-tq="'+escx(p.id)+'|'+i+'" value="'+(+z.qty||0)+'" '+(ed?'':'disabled')+' style="width:90px"></td>'+
            '<td>'+(z.seg?hm(r.min)+' h':'<span class="pill bad">sin tiempo</span>')+'<br><label class="note" style="white-space:nowrap" title="Cambio de matriz o preparación antes de esta tarea (sale de la ruta; se puede corregir)">cambio <input type="number" min="0" step="1" data-tc="'+escx(p.id)+'|'+i+'" value="'+Math.round(r.cm||0)+'" '+(ed?'':'disabled')+' style="width:52px;padding:2px 4px"> min</label>'+(self.lanes(p.id).n>1?'<br><select data-tm="'+escx(p.id)+'|'+i+'" '+(ed?'':'disabled')+' style="width:auto;padding:2px" title="En qué máquina va esta tarea; las de máquinas distintas corren a la vez"><option value="">máquina: auto</option>'+maqs.map(function(m){return '<option'+(z.maq===m?' selected':'')+'>'+escx(m)+'</option>'}).join('')+'</select>':'')+'</td><td>'+(ed?'<span class="ordb"><button class="btn" data-tu="'+escx(p.id)+'|'+i+'" title="Subir (hacer antes)">▲</button><button class="btn" data-td="'+escx(p.id)+'|'+i+'" title="Bajar (hacer después)">▼</button></span> <button class="btn link" data-tx="'+escx(p.id)+'|'+i+'">quitar</button>':'')+'</td></tr>'}).join('');
        var add=ed?(maqs.length?(opts.length?'<select data-ta="'+escx(p.id)+'" style="min-width:260px;max-width:520px"><option value="">+ Agregar tarea…</option>'+opts.map(function(o){return '<option value="'+escx(o.k)+'">'+escx(o.t)+'</option>'}).join('')+'</select>':'<span class="note">No hay órdenes pendientes para '+escx(maqs.join(' / '))+'</span>'):'<span class="note">Asignale primero una máquina</span>'):'';
        return '<div class="ptl"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b>'+escx(p.nombre)+'</b> <span class="note">'+escx(maqs.join(' + ')||'sin máquina')+'</span></div>'+
          '<div class="row" style="gap:10px;align-items:center"><label class="note" style="display:inline-flex;gap:4px;align-items:center">Horas extra <input type="number" min="0" max="6" step="1" data-th="'+escx(p.id)+'" value="'+(+x.hx||0)+'" '+(ed?'':'disabled')+' style="width:56px"></label>'+
          '<span class="pill '+cls+'" style="font-size:13px"><b>'+hm(C.used)+'</b> de '+hm(C.disp)+' h</span></div></div>'+
          '<div class="ptlbar"><i style="width:'+Math.min(100,pct*100).toFixed(1)+'%;background:'+(pct>1.02?'#c43f2c':pct>=0.9?'#1d8753':'#b07a00')+'"></i></div>'+
          (filas?'<table class="asg" data-tper="'+escx(p.id)+'" style="margin-top:6px"><tr><th>Horario</th><th>Tarea</th><th>Cantidad</th><th>Horas</th><th></th></tr>'+filas+'</table>':'')+
          '<div style="margin-top:6px">'+add+'</div></div>'}).join('');
      var box=document.createElement('div');box.className='panel';box.id='ptlBox';
      box.innerHTML='<style>.asg tr[draggable]{cursor:grab}.asg tr.dov td{border-top:3px solid #e0a800}.ptl{border:1px solid var(--line,#dedad0);border-radius:10px;padding:10px 12px;margin:8px 0}.ptlbar{height:8px;background:#ece8df;border-radius:5px;overflow:hidden;margin-top:6px}.ptlbar i{display:block;height:100%}</style>'+
        '<div class="row" style="justify-content:space-between;align-items:flex-end"><h3 style="margin:0">Plan del día por persona · Taller</h3><span class="note">Total planificado <b>'+hm(tot.used)+'</b> de '+hm(tot.disp)+' h ('+(tot.disp?Math.round(tot.used/tot.disp*100):0)+'%)</span></div>'+
        (nFP?'<p class="note" style="margin:6px 0;padding:8px 10px;border:1px solid #c43f2c;border-radius:6px"><b>'+nFP+(nFP===1?' tarea no tiene':' tareas no tienen')+' su paso anterior listo</b>: la pieza todavía no pasó por la operación previa de la ruta, ni esa operación está asignada antes. Están marcadas en rojo; pasá el mouse por la marca para ver el detalle.</p>':'')+(self.d.arrastre?'<p class="note" style="margin:6px 0;padding:8px 10px;border:1px solid var(--lamp,#e0a800);border-radius:6px"><b>Traído del plan del '+escx(diaCorto(self.d.arrastre.desde))+'</b>: este día no tenía plan propio, así que se cargó lo que ese plan dejaba para hoy en adelante ('+self.d.arrastre.tareas+' tareas), descontando lo que ya se hizo. Revisalo y tocá <b>Guardar</b> para dejarlo como plan del día.</p>':'')+
        '<p class="note" style="margin:6px 0">Elegí las tareas de cada persona en orden: la cantidad propuesta es todo lo que falta de la orden; si no entra en la jornada (7 h 35 min netas, de 06:00 a 14:00 con desayuno de 10:25 a 10:50) sigue los días hábiles siguientes, como se ve en la semana de abajo. Las horas salen del tiempo por pieza de la ruta. Si la persona maneja dos máquinas a la vez, las tareas se reparten entre las dos y corren en paralelo. Se guarda con el botón Guardar de arriba.</p>'+html;
      el.appendChild(box);
      /* Gantt de la semana: cada persona con sus tareas estiradas en los días que llevan */
      (function(){var G=P.map(function(p){return {p:p,S:self.semana(p.id)}}).filter(function(g){return g.S.segs.length});if(!G.length)return;
        var dias=[f];G.forEach(function(g){g.S.dias.forEach(function(d){if(dias.indexOf(d)<0)dias.push(d)})});dias.sort();while(dias.length<5)dias.push(ASG.proxHabil(dias[dias.length-1]));
        var pal=['#2f6fde','#e08a1e','#1d8753','#b04fc4','#c43f2c','#0f8f9c','#8a6d1f','#d14f8a','#4f5fc4','#5e8f1d'];var W=100/dias.length,SPAN=14*60-INI;
        var cab='<div class="gtr gth"><div class="gtn"></div><div class="gtd">'+dias.map(function(d,i){return '<div style="left:'+(i*W)+'%;width:'+W+'%">'+escx(diaCorto(d))+(d===f?' · <b>plan</b>':'')+'</div>'}).join('')+'</div></div>';
        var filas=G.map(function(g){var x=self.d.items[g.p.id]||{};var col={};var n=0;
          var bars=g.S.segs.map(function(s){var c=col[s.k]||(col[s.k]=pal[(n++)%pal.length]);var i=dias.indexOf(s.dia);var x0=i*W+W*Math.max(0,s.ini-INI)/SPAN,x1=i*W+W*Math.min(SPAN,s.fin-INI)/SPAN;
            var lb=(s.z.txt||txtDe(s.z.ord)).replace(/ · paso \d+ \(([^)]+)\)/,' $1');return '<i style="left:'+x0.toFixed(2)+'%;width:'+Math.max(.4,x1-x0).toFixed(2)+'%;background:'+c+(g.S.lanes>1?';top:'+(s.lane?'52%':'4px')+';bottom:'+(s.lane?'4px':'52%')+';line-height:14px;font-size:10px':'')+'" title="'+escx(lb+' · '+nfx(s.z.qty)+' u. · '+diaCorto(s.dia)+' '+reloj(s.ini)+'–'+reloj(s.fin))+'">'+escx(lb)+'</i>'}).join('');
          var ult=g.S.segs.reduce(function(a,s){return !a||s.di>a.di||(s.di===a.di&&s.fin>a.fin)?s:a},null);
          return '<div class="gtr"'+(g.S.lanes>1?' style="min-height:52px"':'')+'><div class="gtn"><b>'+escx(g.p.nombre)+'</b><span class="note">'+escx(((x.maq||[]).filter(function(m){return m&&!self.esSec(m)})).join(' + '))+' · termina '+escx(diaCorto(ult.dia))+' '+reloj(ult.fin)+'</span></div><div class="gtd">'+dias.map(function(d,i){return '<span class="gsep" style="left:'+(i*W)+'%"></span>'}).join('')+bars+'</div></div>'}).join('');
        var gb=document.createElement('div');gb.className='panel';gb.id='gtBox';
        gb.innerHTML='<style>#gtBox .gtr{display:flex;align-items:stretch;border-top:1px solid var(--line,#dedad0);min-height:34px}#gtBox .gth{border-top:0;min-height:22px;font-size:12px;color:var(--muted)}#gtBox .gtn{flex:0 0 190px;padding:4px 8px 4px 0;display:flex;flex-direction:column;justify-content:center;font-size:13px}#gtBox .gtn .note{font-size:11px}'+
          '#gtBox .gtd{position:relative;flex:1}#gtBox .gth .gtd div{position:absolute;top:2px;text-align:center}#gtBox .gtd i{position:absolute;top:6px;bottom:6px;border-radius:4px;color:#fff;font-style:normal;font-size:11px;line-height:22px;padding:0 4px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;box-sizing:border-box;border-right:1px solid rgba(255,255,255,.6)}#gtBox .gsep{position:absolute;top:0;bottom:0;border-left:1px dashed var(--line,#cfcac0)}</style>'+
          '<div class="row" style="justify-content:space-between;align-items:flex-end"><h3 style="margin:0">Semana por persona · Taller</h3><span class="note">Proyección del plan del '+escx(diaCorto(f))+': cada tarea sigue en los días hábiles siguientes hasta terminar (jornada de 06:00 a 14:00)</span></div>'+
          '<div class="tw" style="margin-top:8px"><div style="min-width:'+(190+dias.length*150)+'px">'+cab+filas+'</div></div>';
        el.appendChild(gb)})();
      var mark=function(){self.sucio=true};
      box.querySelectorAll('[data-ta]').forEach(function(s){s.onchange=function(){if(!s.value)return;var pid=s.dataset.ta,k=s.value;var r=wo(k);var C=self.calc(pid);var libre=Math.max(0,faltaDe(k)-self.planOtros(k,pid,-1));var seg=(r.w&&r.w.seg)||0;
        var q=libre;
        self.tareas(pid).push({ord:k,txt:txtDe(k),qty:q,seg:seg});mark();self.render()}});
      box.querySelectorAll('[data-tq]').forEach(function(i){i.onchange=function(){var a=i.dataset.tq.split('|');self.tareas(a[0])[+a[1]].qty=Math.max(0,Math.round(+i.value||0));mark();self.render()}});
            /* arrastrar tareas (2026-12-09): soltar sobre una fila la pone antes de esa fila; soltar en la tabla de otra persona la pasa a esa persona (al final si se suelta fuera de las filas) */
      var dragSrc=null;function moverT(a,b){if(!a||!b||a===b){dragSrc=null;return}var A=a.split('|'),B=b.split('|');var TA=self.tareas(A[0]);var z=TA.splice(+A[1],1)[0];if(!z){dragSrc=null;return}var TB=self.tareas(B[0]);var ib=B[1]==='end'?TB.length:+B[1];if(A[0]===B[0]&&B[1]!=='end'&&+A[1]<ib)ib--;if(A[0]!==B[0])delete z.maq;TB.splice(Math.max(0,Math.min(ib,TB.length)),0,z);dragSrc=null;mark();self.render()}
      box.querySelectorAll('tr[data-trow]').forEach(function(tr){tr.addEventListener('dragstart',function(ev){if(ev.target&&/INPUT|SELECT|BUTTON/.test(ev.target.tagName)){ev.preventDefault();return}dragSrc=tr.dataset.trow;ev.dataTransfer.effectAllowed='move';try{ev.dataTransfer.setData('text/plain',dragSrc)}catch(e){}tr.style.opacity='.45'});
        tr.addEventListener('dragend',function(){tr.style.opacity='';box.querySelectorAll('.dov').forEach(function(x){x.classList.remove('dov')});dragSrc=null});
        tr.addEventListener('dragover',function(ev){if(!dragSrc)return;ev.preventDefault();tr.classList.add('dov')});tr.addEventListener('dragleave',function(){tr.classList.remove('dov')});
        tr.addEventListener('drop',function(ev){ev.preventDefault();ev.stopPropagation();moverT(dragSrc,tr.dataset.trow)})});
      box.querySelectorAll('[data-tper]').forEach(function(tb){tb.addEventListener('dragover',function(ev){if(dragSrc)ev.preventDefault()});tb.addEventListener('drop',function(ev){if(!dragSrc)return;ev.preventDefault();moverT(dragSrc,tb.dataset.tper+'|end')})});
      box.querySelectorAll('[data-tc]').forEach(function(i){i.onchange=function(){var a=i.dataset.tc.split('|');self.tareas(a[0])[+a[1]].cm=Math.max(0,Math.round(+i.value||0));mark();self.render()}});
      box.querySelectorAll('[data-tm]').forEach(function(s){s.onchange=function(){var a=s.dataset.tm.split('|');var z=self.tareas(a[0])[+a[1]];if(s.value)z.maq=s.value;else delete z.maq;mark();self.render()}});
      box.querySelectorAll('[data-tx]').forEach(function(b){b.onclick=function(){var a=b.dataset.tx.split('|');self.tareas(a[0]).splice(+a[1],1);mark();self.render()}});
      box.querySelectorAll('[data-tu]').forEach(function(b){b.onclick=function(){var a=b.dataset.tu.split('|'),T=self.tareas(a[0]),i=+a[1];if(i>0){var z=T[i];T[i]=T[i-1];T[i-1]=z;mark();self.render()}}});
      box.querySelectorAll('[data-td]').forEach(function(b){b.onclick=function(){var a=b.dataset.td.split('|'),T=self.tareas(a[0]),i=+a[1];if(i<T.length-1){var z=T[i];T[i]=T[i+1];T[i+1]=z;mark();self.render()}}});
      if(!document.getElementById('ordbCss')){var cs=document.createElement('style');cs.id='ordbCss';cs.textContent='.ordb{display:inline-flex;gap:4px;vertical-align:middle}.ordb .btn{padding:2px 9px;min-width:30px;font-size:13px;line-height:20px}';document.head.appendChild(cs)}
      box.querySelectorAll('[data-th]').forEach(function(i){i.onchange=function(){self.it(i.dataset.th).hx=Math.max(0,Math.round(+i.value||0));mark();self.render()}});
    };

    ASG.guardar=async function(){if(busy('#asSave'))return;try{var items={};for(var k in this.d.items){var v=this.d.items[k];var T=(v.tareas||[]).filter(function(z){return z.ord&&(+z.qty||0)>0});
        if(v.aus||(v.maq||[]).some(Boolean)||v.obs||v.ord||T.length||v.hx){var it={maq:(v.maq||[]).filter(Boolean),obs:v.obs||'',aus:!!v.aus};if(v.ord){it.ord=v.ord;it.ordTxt=v.ordTxt||''}if(T.length)it.tareas=T.map(function(z){var o={ord:z.ord,txt:z.txt||'',qty:+z.qty,seg:+z.seg||0};if(z.cm!=null&&z.cm!=='')o.cm=+z.cm;if(z.maq)o.maq=z.maq;return o});if(+v.hx)it.hx=+v.hx;items[k]=it}}
      var doc={fecha:this.f,items:items,actualizado:new Date().toISOString(),por:(typeof quienSoy==='function'?((quienSoy()||{}).quien||''):'')};await S.db.doc('asignacion/'+this.f).set(doc);this.d=JSON.parse(JSON.stringify(doc));this.sucio=false;toast('Asignación guardada');this.render()}
      catch(e){toast('No se pudo guardar')}finally{done('#asSave')}};

    ASG.filas=function(){var self=this,P=this.gente(this.f),R=filas0.apply(this,arguments);
      return R.map(function(r){var p=P.find(function(z){return z.nombre===r.nombre});if(!p||r.aus)return r;var C=self.calc(p.id);if(!C.rows.length)return r;
        var t=C.rows.map(function(x){return reloj(x.ini)+'–'+reloj(x.fin)+' '+(x.z.txt||txtDe(x.z.ord)).replace(/ · paso \d+/,'')+' × '+nfx(x.z.qty)}).join(' / ');
        r.obs=[t,'Total '+hm(C.used)+' de '+hm(C.disp)+' h',r.obs||''].filter(Boolean).join(' · ');return r})};
    if(document.getElementById('tpA')&&ASG.d) ASG.render();
    return true;
  }
  if(!init()){var n=0,iv=setInterval(function(){if(init()||++n>60)clearInterval(iv)},500)}
})();
