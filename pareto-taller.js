/* Spotsline · Pareto semanal de paradas de Taller (v3.1 2026-12-11)
   v3: también se saca la ayuda que cubre la láser durante el refrigerio (hasta 45 min: entre 10:10 y 11:00, o a la misma hora que el refrigerio de quien está en la láser).
   v2: "Ayudante de otro puesto" que fue a Armado o Pintura (por la observación o porque figura en ese sector a la misma hora) se saca del Pareto: es planificado. Se muestra aparte como tiempo prestado.
   Se agrega al panel con:  <script src="pareto-taller.js"></script>  antes de </body>.
   Se muestra en Indicadores con el sector "Fábrica" (Taller). Semana del premio (jueves a miércoles).
   No cuenta el refrigerio (categoría "pausa"): ya está descontado en la jornada. */
(function(){
  var ID='spPareto', ws=null;
  function hh(m){return (Math.round(m/6)/10).toLocaleString('es-AR')}
  function es(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function ad(f,n){var d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)}
  function jue(f){var d=new Date(f+'T12:00:00');var k=(d.getDay()-4+7)%7;return ad(f,-k)}
  function fm(f){return f.slice(8)+'/'+f.slice(5,7)}
  function nom(id){var p=((S.M.personal||{}).items||[]).find(function(x){return x.id===id});return p?p.nombre:(id||'¿?')}
  var CAT={preparacion:'Cambios y puestas a punto',auxiliar:'Ayudas y tareas auxiliares',parada:'Paradas (mantenimiento, material)'};
  function tm(t){var a=String(t||'').split(':');return a.length<2?null:(+a[0])*60+(+a[1])}
  function cruza(e,L,campo){var a=tm(e.ini),b=tm(e.fin);if(a==null||b==null)return false;
    return L.some(function(x){if(x.fecha!==e.fecha||(x[campo]||[]).indexOf(e.operario)<0)return false;var c=tm(x.ini),d=tm(x.fin);return c!=null&&d!=null&&Math.min(b,d)-Math.max(a,c)>5})}
  function prestado(e,mo,A,P,RF){if(!/ayudante/i.test(mo.nombre||''))return '';var o=String(e.obs||'');
    if(/armad/i.test(o))return 'Armado';if(/pint/i.test(o))return 'Pintura';
    if(cruza(e,A,'personas'))return 'Armado';if(cruza(e,P,'pintores'))return 'Pintura';
    var a=tm(e.ini),b=tm(e.fin);if(a!=null&&b!=null&&b-a<=45){if(a>=610&&b<=660)return 'Láser en refrigerio';
      if(RF.some(function(x){return x.fecha===e.fecha&&x.operario!==e.operario&&x.centro==='LAS'&&Math.min(b,tm(x.fin))-Math.max(a,tm(x.ini))>5}))return 'Láser en refrigerio'}return ''}
  function datos(w){var f1=ad(w,6),E=entries().filter(function(e){return e.fecha>=w&&e.fecha<=f1});
    var A=[],P=[];try{A=entArm().filter(function(x){return x.tipo==='armado'&&x.fecha>=w&&x.fecha<=f1})}catch(_){}try{P=entPint().filter(function(x){return x.tipo==='tanda'&&x.fecha>=w&&x.fecha<=f1})}catch(_){}
    var RF=E.filter(function(e){if(e.tipo!=='parada')return false;var mo=motivo(e.motivo)||{};return mo.categoria==='pausa'||/refrigerio/i.test(mo.nombre||'')});
    var R={prod:0,par:0,mot:{},maq:{},per:{},cat:{},pres:{}};
    E.forEach(function(e){var m=+e.min||0;if(!m)return;
      if(e.tipo==='prod'){R.prod+=m;return}
      if(e.tipo!=='parada')return;var mo=motivo(e.motivo)||{};if(mo.categoria==='pausa'||/refrigerio/i.test(mo.nombre||''))return;
      var pr=prestado(e,mo,A,P,RF);if(pr){R.pres[pr]=(R.pres[pr]||0)+m;return}
      var n=mo.nombre||e.motivoTxt||'(sin motivo)';R.par+=m;R.mot[n]=(R.mot[n]||0)+m;var q=e.centro||'Sin máquina';R.maq[q]=(R.maq[q]||0)+m;
      var p=nom(e.operario);R.per[p]=(R.per[p]||0)+m;var c=CAT[mo.categoria]||'Otros';R.cat[c]=(R.cat[c]||0)+m});
    return R}
  function tabla(tit,o,tot){var L=Object.keys(o).map(function(k){return [k,o[k]]}).sort(function(a,b){return b[1]-a[1]});var ac=0;
    var rows=L.slice(0,10).map(function(x){ac+=x[1];var p=tot?x[1]/tot:0,c=tot?ac/tot:0;
      return '<tr><td>'+es(x[0])+'</td><td style="text-align:right;white-space:nowrap">'+hh(x[1])+' h</td><td style="width:42%"><div style="background:#f0ede6;border-radius:3px;height:12px;position:relative"><div style="background:'+(c<=0.8?'#c43f2c':'#d9a441')+';width:'+(p*100).toFixed(1)+'%;height:12px;border-radius:3px"></div></div></td><td style="text-align:right;color:#686458;white-space:nowrap">'+Math.round(c*100)+'%</td></tr>'}).join('');
    return '<div style="min-width:260px;flex:1"><h4 style="margin:6px 0">'+tit+'</h4><table style="width:100%;border-collapse:collapse;font-size:13px"><tr style="color:#686458;font-size:11px"><td></td><td style="text-align:right">horas</td><td></td><td style="text-align:right">acum.</td></tr>'+rows+'</table></div>'}
  function render(box){if(!ws)ws=jue(today());var R=datos(ws),P=datos(ad(ws,-7));var tot=R.prod+R.par,pct=tot?R.par/tot:0,pp=(P.prod+P.par)?P.par/(P.prod+P.par):0;
    var dif=R.par-P.par;var cats=Object.keys(CAT).map(function(k){return CAT[k]}).concat(['Otros']).filter(function(c){return R.cat[c]}).map(function(c){return '<span style="display:inline-block;margin:2px 10px 2px 0"><b>'+hh(R.cat[c])+' h</b> '+es(c)+'</span>'}).join('');
    box.innerHTML='<div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Pareto de paradas de Taller · semana del '+fm(ws)+' al '+fm(ad(ws,6))+'</h3>'+
      '<span><button class="btn sec sm" data-pw="-7">‹ Semana anterior</button> <button class="btn sec sm" data-pw="7">Semana siguiente ›</button></span></div>'+
      '<p style="margin:8px 0;font-size:15px"><b>'+hh(R.par)+' h no productivas</b> ('+Math.round(pct*100)+'% del tiempo registrado; '+hh(R.prod)+' h productivas). Semana anterior: '+hh(P.par)+' h ('+Math.round(pp*100)+'%) · <b style="color:'+(dif>0?'#c43f2c':'#1d8753')+'">'+(dif>0?'+':'−')+hh(Math.abs(dif))+' h</b></p>'+
      '<p class="note" style="margin:0 0 6px">'+cats+'</p>'+(function(){var k=Object.keys(R.pres);if(!k.length)return '';var t=k.reduce(function(s,x){return s+R.pres[x]},0);return '<p class="note" style="margin:0 0 6px;color:#686458">Aparte, no cuenta en el Pareto: <b>'+hh(t)+' h de ayudas planificadas</b> ('+k.map(function(x){return es(x)+' '+hh(R.pres[x])+' h'}).join(' · ')+').</p>'})()+
      '<div style="display:flex;gap:18px;flex-wrap:wrap">'+tabla('Por motivo',R.mot,R.par)+tabla('Por máquina',R.maq,R.par)+tabla('Por persona',R.per,R.par)+'</div>'+
      '<p class="note" style="margin:8px 0 0">No incluye el refrigerio (ya está descontado en la jornada). Rojo: los motivos que suman el 80% de las horas perdidas. El "Ayudante de otro puesto" que fue a Armado o Pintura, o que cubre la láser en el refrigerio, no se cuenta (se reconoce por la observación, porque la persona figura en ese sector a la misma hora, o por el horario del refrigerio). Si queda alguno acá, cargar en la observación a dónde fue.</p>';
    box.querySelectorAll('[data-pw]').forEach(function(b){b.onclick=function(){ws=ad(ws,+b.dataset.pw);render(box)}})}
  function tick(){try{if(typeof entries!=='function'||typeof S==='undefined'||!S.M)return;var on=/^#indicadores/.test(location.hash);var sel=[].slice.call(document.querySelectorAll('select')).find(function(s){return s.offsetParent&&[].some.call(s.options,function(o){return o.value==='taller'})&&[].some.call(s.options,function(o){return o.value==='pintura'})});
      var ok=on&&sel&&sel.value==='taller';var box=document.getElementById(ID);
      if(!ok){if(box)box.remove();return}
      if(!box){var anchor=sel.closest('.panel')||sel.parentElement;box=document.createElement('section');box.id=ID;box.className='panel';box.style.marginTop='12px';anchor.parentNode.insertBefore(box,anchor.nextSibling);render(box)}}catch(e){}}
  setInterval(tick,1500);
  window.SPPareto={datos:datos};
})();
