/* Spotsline · El avance informado en la línea de armado suma US enseguida (v1 2026-12-16)
   Cuando en la línea se informa "cuántas llevan armadas", esas unidades suman al objetivo del día
   como provisorias. Al terminar la tarea, el registro de armado reemplaza al avance (la tarea se
   borra de la línea), así que no se cuenta dos veces. */
(function(){
  function instalar(){
    if(typeof GR==='undefined'||typeof LINA==='undefined'||!GR.lotes||GR.lotes.__avance)return false;
    var orig=GR.lotes;
    var nuevo=function(f,c){
      var A=orig.call(this,f,c);
      try{
        c=c||this.c();
        LINA.tareas().forEach(function(v){
          if(!v||v.fecha!==f||(v.tipo&&v.tipo!=='armado'))return;
          var q=v.parcial&&+v.parcial.qty;if(!(q>0))return;
          try{if(GR.sinPremio&&GR.sinPremio(v))return}catch(_){}
          var st=GR.std(String(v.code||'').toUpperCase());
          var h=v.parcial.hora||v.ini||'';
          A.push({code:v.code,qty:q,min:(typeof toMin==='function'?(toMin(h)||0):0),us:st?q*(st[0]+st[1]+st[2])/c.minUS:0,sin:!st,
            doc:null,id:null,mesa:v.mesa,oarm:(v.numero?v.numero+' · ':'')+'avance provisorio (tarea sin terminar)',hora:h,prov:true});
        });
        A.sort(function(a,b){return a.min-b.min});
      }catch(e){}
      return A;
    };
    nuevo.__avance=true;GR.lotes=nuevo;
    try{if(typeof GR.render==='function')GR.render()}catch(_){}
    return true;
  }
  if(!instalar()){var n=0,t=setInterval(function(){if(instalar()||++n>60)clearInterval(t)},500)}
})();
