import {escapeHtml,icon} from './ui.js';
import {matches} from './domain.js';

export function setupViews(people=()=>[],openPerson=()=>{}){
  const catalog=[
    ['Socio',['inicio','Inicio','inicio'],['familia','Mi familia','perfil'],['cuenta','Mi cuenta','cuenta'],['carnet','Mi carnet','carnet'],['pagos','Pagos','debito'],['comprobantes','Comprobantes','comprobantes'],['actividades','Actividades','actividades'],['inscripciones','Inscripciones','turnos'],['turnos','Turnos','turnos'],['eventos','Eventos','eventos'],['invitados','Invitados','invitados'],['beneficios','Beneficios','beneficios'],['noticias','Noticias','noticias'],['consultas','Consultas','consultas'],['asociarse','Hacete socio','asociarse'],['perfil','Mi perfil','perfil'],['avisos','Avisos','avisos']],
    ['Administración',['admin/panel','Resumen','inicio'],['admin','Socios','perfil'],['admin/operacion','Operación','avisos'],['admin/cobranza','Cobranza','cobranza'],['admin/solicitudes','Solicitudes','solicitudes'],['admin/consultas','Consultas','consultas'],['admin/comunicados','Comunicados','comunicados'],['admin/ingreso','Control de ingreso','ingreso'],['admin/actividades','Actividades','actividades'],['admin/eventos','Eventos','eventos'],['admin/reportes','Reportes','reportes'],['admin/auditoria','Auditoría','comprobantes']],
    ['Caja',['admin/turno','Turno y arqueo','turnos'],['admin/caja','Cobrar','cuenta'],['admin/recibos','Cobros','comprobantes']],
    ['Tesorería',['tesoreria','Resumen','inicio'],['tesoreria/conciliar','Conciliación','cuenta'],['tesoreria/cuotas','Cuotas','turnos'],['tesoreria/debitos','Débitos automáticos','debito'],['tesoreria/ajustes','Ajustes y recargos','ajustes'],['tesoreria/egresos','Egresos','egresos'],['tesoreria/cierres','Cierres','comprobantes']],
    ['Comisión',['comision','Indicadores','inicio'],['comision/resultado','Resultado','resultado'],['comision/categorias','Categorías','perfil'],['comision/proyeccion','Proyección','turnos'],['comision/saldos','Saldos','cuenta'],['comision/deportes','Deportes','actividades']]
  ];
  const find=s=>document.querySelector(s);
  const root=document.documentElement, rail=find('.rail'), compact=matchMedia('(max-width:850px)');
  root.classList.add('workbench');
  rail.id='views-rail';
  const tools=document.createElement('div');
  tools.className='view-tools';
  tools.innerHTML='<select id="workspace-view" aria-label="Cambiar vista">'+catalog.map(([label],i)=>'<option value="'+i+'">'+label+'</option>').join('')+'</select><button type="button" id="open-palette" title="Buscar (Ctrl + K)" aria-label="Buscar socios y pantallas (Ctrl + K)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg></button><button type="button" id="toggle-view" aria-controls="views-rail"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg></button>';
  find('.toolbar').after(tools);
  const picker=find('#workspace-view'),toggle=find('#toggle-view');
  const panel=document.createElement('nav');
  panel.id='management';
  rail.prepend(panel);
  const backdrop=document.createElement('button');
  backdrop.type='button';backdrop.className='view-backdrop';backdrop.tabIndex=-1;backdrop.setAttribute('aria-label','Cerrar menú');
  document.body.append(backdrop);
  let wide=true;
  try{wide=localStorage.getItem('ccba-panel')!=='closed';}catch{}
  function expand(open,remember=false){
    root.classList.toggle('rail-open',open);
    rail.inert=!open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.title=open?'Plegar menú':'Desplegar menú';
    toggle.setAttribute('aria-label',toggle.title);
    if(!compact.matches&&remember){
      wide=open;
      try{localStorage.setItem('ccba-panel',open?'open':'closed');}catch{}
    }
    if(compact.matches&&open)find('#management button')?.focus();
  }
  const close=()=>{expand(false,true);toggle.focus()};
  toggle.onclick=()=>expand(rail.inert,true);
  backdrop.onclick=close;
  compact.addEventListener('change',()=>expand(!compact.matches&&wide));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&compact.matches&&!rail.inert&&!find('dialog[open]')&&!event.target?.closest?.('input,textarea,select'))close();
    if(event.key==='Tab'&&compact.matches&&!rail.inert){
      const nodes=rail.querySelectorAll('button,a');
      if(nodes.length){
        if(event.shiftKey&&document.activeElement===nodes[0]){event.preventDefault();nodes[nodes.length-1].focus();}
        else if(!event.shiftKey&&document.activeElement===nodes[nodes.length-1]){event.preventDefault();nodes[0].focus();}
      }
    }
  });
  picker.onchange=()=>{
    location.hash=catalog[Number(picker.value)][1][0];
    expand(compact.matches?false:wide);
  };
  panel.onclick=event=>{
    if(event.target.closest('button'))close();
    else if(event.target.closest('a')&&compact.matches)close();
  };
  function draw(){
    const path=location.hash.slice(1).replace(/\/$/,'')||'inicio';
    const [page,detail]=path.split('/');
    let active=path;
    if(page==='tesoreria'&&detail&&!catalog[3].slice(1).some(([key])=>key===path))active='tesoreria/cierres';
    if(page==='admin'&&detail&&!catalog[1].slice(1).concat(catalog[2].slice(1)).some(([key])=>key===path)){
      active=detail==='recibos'?'admin/recibos':['consultas','eventos','cobranza'].includes(detail)?'admin/'+detail:'admin';
    }
    if(page==='comision'&&detail&&!catalog[4].slice(1).some(([key])=>key===path))active='comision';
    if(!['admin','tesoreria','comision'].includes(page))active=({buscar:'inicio',debito:'cuenta',libredeuda:'cuenta',contenido:'inicio'}[page]||page);
    const index=Math.max(0,catalog.findIndex(row=>row.slice(1).some(([key])=>key===active)));
    const [title,...links]=catalog[index];
    picker.value=String(index);
    root.dataset.area=String(index);
    panel.setAttribute('aria-label',title);
    panel.innerHTML='<div class="rail-heading"><span>'+title+'</span><button type="button" aria-label="Plegar menú">×</button></div>'+
      links.map(([key,label,symbol])=>'<a href="#'+key+'" '+(key===active?'aria-current="page"':'')+'>'+icon(symbol)+label+'</a>').join('')+
      '<small class="rail-caption">Modo de prueba</small>';
    find('.brand').href='#'+links[0][0];
    if(compact.matches)expand(false);
  }
  window.addEventListener('hashchange',draw);
  // Búsqueda rápida: pantallas de todas las vistas y socios del padrón.
  const palette=document.createElement('dialog');
  palette.className='palette';
  palette.setAttribute('aria-label','Búsqueda rápida');
  palette.innerHTML='<form method="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input id="palette-input" autocomplete="off" placeholder="Buscar socio, número o pantalla" aria-label="Buscar socio, número o pantalla" maxlength="60"><kbd>Esc</kbd></form><ul id="palette-results" role="listbox"></ul>';
  document.body.append(palette);
  const input=palette.querySelector('input'),results=palette.querySelector('ul');
  const screens=catalog.flatMap(([area,...links])=>links.map(([key,label,symbol])=>({href:'#'+key,label,detail:area,symbol})));
  let shown=[],cursor=0;
  function paint(){
    const query=input.value.trim();
    const members=query?people().filter(p=>matches(query,p.name,p.number,p.plan||'')).slice(0,8).map(p=>({member:p.id,label:p.name,detail:p.number+' · '+(p.active===false?'Baja':p.plan||'Socio'),symbol:'perfil'})):[];
    shown=members.concat(screens.filter(item=>!query||matches(query,item.label,item.detail)).slice(0,query?10:12));
    cursor=Math.min(cursor,Math.max(0,shown.length-1));
    results.innerHTML=shown.length?shown.map((item,index)=>'<li><a href="'+(item.href||'#cuenta')+'" data-index="'+index+'" role="option" aria-selected="'+(index===cursor)+'">'+icon(item.symbol)+'<span>'+escapeHtml(item.label)+'</span><small>'+escapeHtml(item.detail)+'</small></a></li>').join(''):'<li class="palette-empty">Sin resultados.</li>';
  }
  function choose(index){
    const item=shown[index];
    if(!item)return;
    palette.close();
    if(item.member)openPerson(item.member);else location.hash=item.href;
  }
  function openPalette(){input.value='';cursor=0;paint();palette.showModal();input.focus();}
  find('#open-palette').onclick=openPalette;
  input.addEventListener('input',()=>{cursor=0;paint();});
  input.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();cursor=(cursor+(event.key==='ArrowDown'?1:-1)+shown.length)%Math.max(1,shown.length);paint();results.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'});}
    if(event.key==='Enter'){event.preventDefault();choose(cursor);}
  });
  results.addEventListener('click',event=>{const link=event.target.closest('a');if(link){event.preventDefault();choose(Number(link.dataset.index));}});
  palette.addEventListener('click',event=>{if(event.target===palette)palette.close();});
  document.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();if(palette.open)palette.close();else if(!find('#dialog[open]'))openPalette();}
  });
  draw();expand(!compact.matches&&wide);
}
