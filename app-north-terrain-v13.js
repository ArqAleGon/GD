import {installTAR} from './tar-layer.js?v=20261201-tar4';
import {modelLoading,cancelModelLoads} from './model-loading.js?v=20261009-clock-r2';
import {DEFAULT_FLOW,flowConfig,stationFlowAt,clockLabel} from './station-flow.js?v=20261006-station-menus-r2';
import {stationMenu,stationSimulationContents,refreshStationFlowUi} from './station-management-ui.js?v=20261006-station-menus-r4';
import {createStationModelControls} from './station-model-controls.js?v=20261006-station-menus-r2';
import {loadMetroTrainModel,createMetroTrainCar} from './metro-train-model.js?v=20261005-train-obj-v3';
import {arrangeBimLabels} from './bim-label-layout.js?v=20261002-controls-v2';
import {COMPARISONS,comparisonLayers} from './e15-comparison.js';
import {RENDER_E15_CAMERA,renderE15Fov} from './render-e15-camera.js';
import {buildBogotaContext,cityPoint,METRES_TO_WORLD} from './bogota-context.js?v=20261006-ortho-5cm-tiles';
import { localizeInterface } from './interface-language.js';
import { loadUrbanMap, buildUrbanMap } from './urban-map-20260915-i16-e16.js?v=20261009-clock-r2';
import { networkLines } from './network-data.js?v=20260923-l1';
import {P6,P6_STATUS,stationOptions as p6Stations,workFrontOptions as p6WorkFronts,ueOptions as p6UEs,filterP6,summarizeP6,groupP6} from './p6-dashboard.js?v=20260923-multiue';
import {OBJECT_PROGRESS_STORAGE_KEY,appendProgressRecord,loadProgressRecords,recordsForObject,summarizeProgress} from './object-progress.js?v=20261006-ifc-instance-history';
import {isIfcPickGesture} from './ifc-picking.js?v=20260930-element-picking-v1';
import {ifcElementLabel} from './ifc-progress.js?v=20260929-element-progress-v1';
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import {CSS3DRenderer} from './vendor/CSS3DRenderer.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const safe=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const state={lang:'es',view:'network',geographic:false,seismic:true,volumes:true,aerial:true,renderCompare:false,comparisonMode:'ifc-render',renderImage:true,renderOpacity:.45,line:0,labels:true,heat:false,explode:false,level:'all',rotate:false,paused:false,doors:false,power:true,alarm:false,people:true,tour:false,wire:false,panels:false,t:0};
let stationFlow={...DEFAULT_FLOW},lastFlowMinute=-1;
const p6Selection={ues:[],station:'',workFront:''};
let objectProgressRecords=loadProgressRecords(),selectedProgressTarget=null;
const strings={
reference:["Reference",'Referencia'],top:["Top",'Planta'],front:["Front",'Frente'],side:["Side",'Lateral'],simulation:["DEMO · SIMULATED OPERATION",'DEMO · OPERACIÓN SIMULADA'],hint:["Drag to orbit · Scroll to zoom · Click to inspect",'Arrastra para orbitar · Rueda para acercar · Clic para inspeccionar'],
network:["Rail network",'Red ferroviaria'],events:["Operations",'Operación'],traffic:["Passenger flow",'Flujo de pasajeros'],dispatch:["Trains in service",'Trenes en circulación'],station:["3D station",'Estación 3D'],indoor:["Indoor walkthrough",'Recorrido interior'],security:["Cameras and security",'Cámaras y seguridad'],evacuation:["Emergencies",'Emergencias'],platform:["Platform and doors",'Andén y puertas'],equipment:["Equipment room",'Sala técnica'],railway:["Train tracking",'Seguimiento del tren'],maintenance:["Rail systems",'Sistemas ferroviarios'],
networkGroup:["Line tracking",'Seguimiento Líneas'],stationGroup:["Station management",'Gestión Estaciones'],vehicleGroup:["Train tracking",'Seguimiento Trenes'],all:["All",'Todas'],labels:["Text labels",'Etiquetas'],aerial:["Aerial photo",'Aerofotografía'],heat:["Heat map",'Mapa de calor'],home:["Initial view",'Vista inicial'],reset:["Reset",'Restablecer'],pause:["Pause",'Pausar'],play:["Resume",'Reanudar'],floorAll:["All levels",'Todos los niveles'],floorUpper:["Concourse",'Vestíbulo'],floorLower:["Platform",'Andén'],explode:["Separate levels",'Separar niveles'],tour:["Automatic tour",'Recorrido automático'],people:["Passengers",'Pasajeros'],alarm:["Activate alarm",'Activar alarma'],ack:["Acknowledge",'Reconocer'],exit:["Exit walkthrough",'Salir del recorrido'],doors:["Open doors",'Abrir puertas'],power:["Power",'Energía'],wire:["Transparency",'Transparencia'],follow:["Follow train",'Seguir tren'],enter:["Enter station",'Entrar a la estación'],inspect:["Inspect",'Inspeccionar'],normal:["Operational",'Operativo'],close:["Close",'Cerrar'],camera:["Camera",'Cámara'],stationTitle:["Equipment in service",'Equipos en servicio'],flowTitle:["Passenger flow",'Flujo de pasajeros'],systemTitle:["System status",'Estado de sistemas'],faultTitle:["Incidents",'Incidencias'],workTitle:["Work orders · simulated",'Órdenes · simuladas'],buildTitle:["Network status",'Estado de la red'],netTitle:["Network indicators",'Indicadores de red'],runTitle:["Efficiency · simulated",'Eficiencia · simulada'],statsTitle:["Statistics · simulated",'Estadísticas · simuladas'],riders:["Passengers",'Pasajeros'],temperature:["Temperature",'Temperatura'],humidity:["Humidity",'Humedad'],voltage:["Voltage",'Voltaje'],status:["Status",'Estado'],device:["Equipment",'Equipo'],location:["Location",'Ubicación'],speed:["Speed",'Velocidad'],opened:["Open",'Abierto'],closed:["Closed",'Cerrado'],modelNote:["Main view: Bogotá cadastral reference from MapaBaseBogota. The full Line 1 alignment, its stations and the 3D buildings within 100 m on each side come from the supplied SHP files. Building, viaduct and station heights use one horizontal-to-vertical metric scale; one floor equals 3 m. The Eastern Hills relief uses CNiAltura from CNiv.shp at 1:1 scale. Future Metro and Regiotram corridors remain planning references. Trains and operational indicators are simulated.",'Vista principal: referencia catastral de Bogotá tomada de MapaBaseBogota. El trazado completo de la Línea 1, sus estaciones y las edificaciones 3D ubicadas hasta 100 m a cada lado provienen de los SHP suministrados. Edificios, viaducto y estaciones usan una sola escala métrica horizontal y vertical; un piso equivale a 3 m. El relieve de los Cerros Orientales usa CNiAltura de CNiv.shp a escala 1:1. Los corredores futuros de Metro y Regiotram se mantienen como referencias de planeación. Los trenes e indicadores operativos son simulados.']};
Object.assign(strings,{lineOne:['Focus Line 1','Enfocar Línea 1'],futureLines:['Future lines','Líneas futuras'],ifcE15:['IFC E15','IFC E15'],ifcI16:['IFC I16','IFC I16'],ifcE16:['IFC E16','IFC E16'],patioOverview:['Restore every BIM model','Restablecer todos los modelos'],ifc102:['102 · Administration','102 · Administración'],ifc103:['103 · Control booth','103 · Caseta de Control'],ifc104:['104 · Train sheds','104 · Cocheras'],ifc105:['105 · Technical rooms','105 · Locales Técnicos'],ifc106:['106 · Train wash','106 · Máquina de Lavado'],ifc107:['107 · Maintenance building','107 · Edificio de Mantenimiento'],ifc108:['108 · Heavy maintenance','108 · Mantenimiento Mayor'],ifc109:['109 · Tank','109 · Tanque'],ifc110:['110 · WWTP','110 · PTAR'],ifc111:['111 · Control center','111 · Puesto de Mando'],ifc112:['112 · Underfloor lathe','112 · Torno en Foso'],volumes:['Building volumes','Volúmenes de edificaciones'],urban:['Integrated BIM Models','Modelos BIM Integrados'],predial:['Land management','Predial'],geoGroup:['Integrated BIM Models','Modelos BIM Integrados'],schematic:['Urban rail network','Red ferroviaria urbana'],seismic:['Seismic response','Respuesta sísmica'],fullSeismic:['Initial view','Vista inicial'],renderSpot:['E15 render spot','Spot · Render E15'],renderReference:['Hyperrealistic reference','Referencia hiperrealista'],showRender:['Show image','Mostrar imagen'],hideRender:['Hide image','Ocultar imagen'],renderOpacity:['Image opacity','Transparencia de imagen'],imageLabel:['Image','Imagen'],compareLabel:['Render E15 comparison','Comparación Render E15'],renderNote:['Visual reference; not a georeferenced orthophoto.','Referencia visual; no es una ortofoto georreferenciada.'],closeCompare:['Close comparison','Cerrar comparación'],modelMenu:['BIM models','Modelos BIM'],pov:['POV navigation','Navegación POV'],povExit:['Exit POV','Salir de POV']});
strings.ifcE01=['IFC E01','IFC E01'];
strings.ifcE02=['IFC E02','IFC E02'];
strings.ifcE03=['IFC E03','IFC E03'];
strings.ifcE04=['IFC E04','IFC E04'];
strings.ifcE05=['IFC E05','IFC E05'];
strings.ifcE06=['IFC E06','IFC E06'];
strings.ifcE07=['IFC E07','IFC E07'];
strings.ifcE08=['IFC E08','IFC E08'];
strings.ifcE14=['IFC E14','IFC E14'];
strings.ifcI01=['IFC I01','IFC I01'];
strings.ifcE09=['IFC E09','IFC E09'];
strings.ifcE10=['IFC E10','IFC E10'];
strings.ifcE11=['IFC E11','IFC E11'];
strings.ifcE12=['IFC E12','IFC E12'];
strings.ifcE13=['IFC E13','IFC E13'];
strings.ifcI02=['IFC I02','IFC I02'];
strings.ifcI03=['IFC I03','IFC I03'];
strings.ifcI04=['IFC I04','IFC I04'];
strings.ifcI05=['IFC I05','IFC I05'];
strings.ifcI06=['IFC I06','IFC I06'];
strings.ifcI07=['IFC I07','IFC I07'];
strings.ifcI08=['IFC I08','IFC I08'];
strings.ifcI09=['IFC I09','IFC I09'];
strings.ifcI10=['IFC I10','IFC I10'];
strings.ifcI11=['IFC I11','IFC I11'];
strings.ifcI12=['IFC I12','IFC I12'];
strings.ifcI13=['IFC I13','IFC I13'];
strings.ifcI14=['IFC I14','IFC I14'];
strings.ifcI15=['IFC I15','IFC I15'];
const ifcToolSections={ifcI15:'I15',ifcI14:'I14',ifcI13:'I13',ifcI12:'I12',ifcI11:'I11',ifcI10:'I10',ifcI09:'I09',ifcI08:'I08',ifcI07:'I07',ifcI06:'I06',ifcI05:'I05',ifcI04:'I04',ifcI03:'I03',ifcI02:'I02',ifcE13:'E13',ifcE12:'E12',ifcE11:'E11',ifcE10:'E10',ifcE09:'E09',ifcI01:'I01',ifcE14:'E14',ifcE08:'E08',ifcE07:'E07',ifcE06:'E06',ifcE05:'E05',ifcE04:'E04',ifcE03:'E03',ifcE02:'E02',ifcE01:'E01',ifcE15:'E15',ifcI16:'I16',ifcE16:'E16',ifc102:'PT102',ifc103:'PT103',ifc104:'PT104',ifc105:'PT105',ifc106:'PT106',ifc107:'PT107',ifc108:'PT108',ifc109:'PT109',ifc110:'PT110',ifc111:'PT111',ifc112:'PT112'};
const trackedStationCodes=[...new Set(Object.values(ifcToolSections).filter(code=>/^E\d{2}$/.test(code)))].sort();
const trackedStationName=code=>({E15:'E15 · Calle 63',E16:'E16 · Calle 72'}[code]||networkLines[0].stations.find(station=>station.code===code)?.name||code);
const stationSelectorOptions=()=>trackedStationCodes.map(code=>`<option value="${code}" ${activeStation.code===code?'selected':''}>${safe(trackedStationName(code))}</option>`).join('');
const tr=k=>strings[k]?.[state.lang==='en'?0:1]??k;
const viewDefs=[['networkGroup','♧',['network','events','traffic','dispatch']],['stationGroup','♙',['station','indoor','security','evacuation','platform','equipment']],['vehicleGroup','▣',['railway','maintenance']]];
let activeStation={line:0,code:'E15',name:'E15 · Calle 63'};
const stationName=()=>activeStation.name;
let toastTimer;function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2800)}
function updatePanelToggle(){$('#app').classList.toggle('panelHidden',!state.panels);const open=state.panels,label=state.lang==='en'?(open?'Hide dashboards':'Show dashboards'):(open?'Ocultar dashboards':'Mostrar dashboards');$('#panelToggle b').textContent=label;$('#panelToggle').title=label;$('#panelToggle').setAttribute('aria-expanded',String(open));$('#panelToggle').classList.toggle('active',!open);}
function updateHint(){$('#hint').textContent=isUrban()?(povMode?(state.lang==='en'?'POV · right-click or double-click an IFC element':'POV · clic derecho o doble clic en un elemento IFC'):(state.lang==='en'?'Right-click or double-click an IFC element · ◎ opens its building':(isolatedBimSection?'Selecciona un elemento para consultar o registrar · Volver restaura el encuadre':'Selecciona una etiqueta para consultar el modelo · Usa Modelos BIM para acercarte'))):tr('hint');}
function uiTranslate(){document.documentElement.lang=state.lang==='en'?'en':'es';$$('[data-i18n]').forEach(e=>e.textContent=tr(e.dataset.i18n));$('#language').textContent=state.lang==='en'?'ES':'EN';$('h1').textContent='Metro Digital';renderNav();renderPanels();renderToolbar();updateBadge();updatePanelToggle();updateRenderCompare();labels.forEach(l=>l.el.innerHTML=l.text());renderMapLegend();if(selectedInfo&&!$('#selection').hidden)selectInfo(selectedInfo);document.title='Metro Digital';localizeInterface(state.lang);updatePovUi();updateHint();}
function renderNav(){const groups=viewDefs.map(([key,icon,views])=>`<div class="navgroup"><button class="navgroupTitle" data-group="${key}" aria-expanded="false"><span class="ico">${icon}</span>${tr(key)}<span class="chev">›</span></button><div class="navchildren" hidden>${views.map(v=>`<button class="navitem ${state.view===v?'active':''}" data-view="${v}">${tr(v)}</button>`).join('')}</div></div>`).join('');$('#nav').innerHTML=`<div class="interactionTab" aria-hidden="true"><span>Interactividad</span></div><div class="interactionMenu">${groups}</div>`;$$('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));$$('[data-group]').forEach(b=>b.onclick=()=>{const e=b.nextElementSibling;e.hidden=!e.hidden;b.setAttribute('aria-expanded',String(!e.hidden));b.querySelector('.chev').textContent=e.hidden?'›':'⌄'});}
function updateBadge(){const group=viewDefs.find(g=>g[2].includes(state.view));$('#sectionName').textContent=isUrban()?tr('urban'):tr(group?.[0]||'networkGroup');const network=['network','events','traffic','dispatch'].includes(state.view),networkMode=state.line===-1?(state.lang==='en'?' · Bogotá urban network · future lines on':' · Bogotá urbana · líneas futuras activas'):(state.lang==='en'?' · Detailed Bogotá · Line 1':' · Bogotá detallada · Línea 1');$('#viewName').textContent=tr(state.view)+(isUrban()?(state.lang==='en'?' · Georeferenced models':' · Modelos georreferenciados'):network?networkMode:' · '+activeStation.name);}
const lineColors=networkLines.map(l=>l.color);
function panel(title,body,style=''){return `<section class="panel" style="${style}"><h2>${tr(title)}<small>···</small></h2>${body}</section>`;}
function progression(){return ['1','2','4','5'].map((n,i)=>`<div class="progressRow"><span>${state.lang==='en'?n:'L'+[1,2,4,5][i]}</span><div class="track"><i style="width:${88-i*13}%;background:linear-gradient(90deg,#1c334b,${lineColors[i]})"></i></div><b>${[48.1,36.5,33.5,26.4][i]}</b></div>`).join('');}
function p6Options(values,selected,prefix=''){return `<option value="">Todos</option>${values.map(value=>{const label=prefix&&/^UE/i.test(value)?value:prefix+value;return `<option value="${safe(value)}" ${value===selected?'selected':''}>${safe(label)}</option>`;}).join('')}`;}
function p6UESummary(){const count=p6Selection.ues.length;if(!count)return 'Todas';if(count===1){const value=p6Selection.ues[0];return /^UE/i.test(value)?value:`UE ${value}`;}return `${count} UE seleccionadas`;}
function p6UEPicker(){return `<details class="p6Multi"><summary>${safe(p6UESummary())}</summary><div class="p6MultiMenu"><input type="search" data-p6-ue-search placeholder="Buscar UE" aria-label="Buscar unidad de ejecución"><div class="p6UEOptions">${p6UEs.map(value=>{const label=/^UE/i.test(value)?value:`UE ${value}`;return `<label data-p6-ue-option><input type="checkbox" value="${safe(value)}" ${p6Selection.ues.includes(value)?'checked':''}><span>${safe(label)}</span></label>`;}).join('')}</div><div class="p6MultiActions"><button data-p6-ue-clear>Limpiar</button><button data-p6-ue-apply>Aplicar</button></div></div></details>`;}
function p6Stack(counts){const total=Object.values(counts).reduce((sum,value)=>sum+value,0)||1;return `<div class="p6Stack" aria-label="Distribución por estado">${Object.entries(P6_STATUS).map(([key,status])=>`<i class="${key}" title="${status.label}: ${counts[key]||0}" style="--state:${status.color};width:${(counts[key]||0)/total*100}%"></i>`).join('')}</div>`;}
function p6GroupRows(tasks,key){const groups=groupP6(tasks,key);if(!groups.length)return '<p class="p6Empty">No hay actividades con este código para la selección.</p>';return `<div class="p6Rank">${groups.map(group=>`<button data-p6-group="${key}" data-p6-value="${safe(group.name)}" title="Filtrar por ${safe(group.name)}"><span><b>${safe(group.name)}</b><small>${group.tasks.length.toLocaleString('es-CO')} actividades</small></span>${p6Stack(group.counts)}<em>${Math.round(group.actual)}%</em></button>`).join('')}</div>`;}
function p6Panels(){
 const tasks=filterP6(p6Selection),summary=summarizeP6(tasks),pct=value=>`${Math.round(value)} %`,date=new Date(P6.meta.cutoff+'T12:00:00').toLocaleDateString('es-CO');
 const filters=`<div class="p6Filters"><label class="p6UELabel">UE${p6UEPicker()}</label><label>Estación<select data-p6-filter="station">${p6Options(p6Stations,p6Selection.station)}</select></label><label>WorkFront<select data-p6-filter="workFront">${p6Options(p6WorkFronts,p6Selection.workFront)}</select></label><button data-p6-reset>Restablecer</button></div><div class="p6SelectionCount"><b>${tasks.length.toLocaleString('es-CO')}</b> de ${P6.meta.activityCount.toLocaleString('es-CO')} actividades</div><p class="sourceNote" title="Fuente: ${safe(P6.meta.source)}. Estación: Activity ID EM01–EM16 o referencia explícita en Activity Name. WorkFront: Activity ID WF1–WF6.">Corte ${date} · Estación: EM01–EM16 · WorkFront: WF1–WF6</p>`;
 const status=`<div class="p6StateGrid">${Object.entries(P6_STATUS).map(([key,item])=>`<div class="p6State ${key}" style="--state:${item.color}"><i></i><span>${item.label}</span><b>${summary.counts[key].toLocaleString('es-CO')}</b></div>`).join('')}</div><div class="p6Progress"><div><span>Planificado</span><b>${pct(summary.planned)}</b></div><div class="p6Track"><i style="width:${summary.planned}%"></i></div><div><span>Ejecutado</span><b>${pct(summary.actual)}</b></div><div class="p6Track actual"><i style="width:${summary.actual}%"></i></div></div>`;
 return {a:panel('Programa Primavera P6',filters)+panel('Estado por estación',p6GroupRows(tasks,'station')),b:panel('Estado de actividades',status),tasks};
}
function bindP6Panels(){
 $$('[data-p6-filter]').forEach(select=>select.onchange=()=>{const key=select.dataset.p6Filter;p6Selection[key]=select.value;if(key==='station'&&select.value)p6Selection.workFront='';if(key==='workFront'&&select.value)p6Selection.station='';renderPanels();});
 $('[data-p6-ue-search]')?.addEventListener('input',event=>{const query=event.target.value.trim().toLocaleLowerCase('es');$$('[data-p6-ue-option]').forEach(option=>option.hidden=query&&!option.textContent.toLocaleLowerCase('es').includes(query));});
 $('[data-p6-ue-apply]')?.addEventListener('click',()=>{p6Selection.ues=$$('[data-p6-ue-option] input:checked').map(input=>input.value);renderPanels();});
 $('[data-p6-ue-clear]')?.addEventListener('click',()=>{p6Selection.ues=[];renderPanels();});
 $('[data-p6-reset]')?.addEventListener('click',()=>{Object.assign(p6Selection,{ues:[],station:'',workFront:''});renderPanels();});
 $$('[data-p6-group]').forEach(button=>button.onclick=()=>{const key=button.dataset.p6Group;p6Selection[key]=p6Selection[key]===button.dataset.p6Value?'':button.dataset.p6Value;if(key==='station'&&p6Selection.station)p6Selection.workFront='';if(key==='workFront'&&p6Selection.workFront)p6Selection.station='';renderPanels();});
}
function executionPanels(){
 const summary=summarizeProgress(objectProgressRecords),percent=value=>`${Math.round(value)} %`;
 const overview=summary.objects?`<div class="executionOverview"><div class="executionRing" style="--progress:${summary.average*3.6}deg"><span><b>${Math.round(summary.average)}</b><small>%</small></span></div><div class="executionKpis"><div><b>${summary.objects}</b><small>Objetos</small></div><div><b>${summary.totalRecords}</b><small>Registros</small></div><div><b>${summary.completed}</b><small>Terminados</small></div></div></div><div class="executionStates"><span><i class="completed"></i>Terminado <b>${summary.completed}</b></span><span><i class="started"></i>Iniciado <b>${summary.inProgress}</b></span><span><i class="pending"></i>No iniciado <b>${summary.notStarted}</b></span></div>`:'<p class="executionEmpty">Aún no hay registros. Abre la vista aislada de un edificio y selecciona un elemento para registrar avances.</p>';
 const sections=summary.sections.length?`<div class="executionBars">${summary.sections.slice(0,8).map(section=>`<div><span><b>${safe(section.name)}</b><small>${section.count} objeto${section.count===1?'':'s'}</small></span><i><em style="width:${Math.max(0,Math.min(100,section.progress))}%"></em></i><strong>${percent(section.progress)}</strong></div>`).join('')}</div>`:'<p class="executionEmpty">Los modelos aparecerán aquí cuando tengan avances registrados.</p>';
 const recent=summary.recent.length?`<div class="executionRecent">${summary.recent.map(record=>`<article><span><b>${safe(record.objectTitle)}</b><small>${safe(record.userName)} · ${safe(new Date(record.date+'T12:00:00').toLocaleDateString('es-CO'))}</small></span><strong>${safe(record.progress)} %</strong></article>`).join('')}</div>`:'<p class="executionEmpty">Sin movimientos recientes.</p>';
 return {overview:panel('Avance registrado',overview),sections:panel('Avance por modelo',sections),recent:panel('Últimos registros',recent)};
}
function renderPanels(){
 const network=['network','events','traffic','dispatch'].includes(state.view),urban=isUrban();
 $('#app').classList.toggle('noDataDashboards',!network&&!urban);
 if(!network&&!urban){$('#panels').replaceChildren();return;}
 const dashboard=network?p6Panels():executionPanels();
 const a=network?dashboard.a:dashboard.overview+dashboard.sections,b=network?dashboard.b:dashboard.recent;
 const source=network?`PRIMAVERA P6 · ${P6.meta.activityCount.toLocaleString('es-CO')} ACTIVIDADES · DATOS POR UE`:`CONTROL DE EJECUCIÓN · ${objectProgressRecords.length.toLocaleString('es-CO')} REGISTROS · ALMACENAMIENTO LOCAL DEL NAVEGADOR`;
 $('#panels').innerHTML=`<div class="dashboardSource ${network?'p6Source':''}">${source}</div><div class="panelCol">${a}</div><div class="panelCol">${b}</div>`;
 if(network)bindP6Panels();
}
function button(key,active=false,extra=''){return `<button data-tool="${key}" class="${active?'active':''}" ${extra}>${tr(key)}</button>`}
function networkModeButton(key,active,swatch){return `<button data-tool="${key}" class="networkModeBtn ${active?'active':''}" aria-pressed="${active}"><i class="lineSwatch ${swatch}"></i>${tr(key)}</button>`}
const bimModelTools=['patioOverview','ifcE01','ifcE02','ifcE03','ifcE04','ifcE05','ifcE06','ifcE07','ifcE08','ifcE09','ifcE10','ifcE11','ifcE12','ifcE13','ifcE14','ifcE15','ifcE16','ifcI01','ifcI02','ifcI03','ifcI04','ifcI05','ifcI06','ifcI07','ifcI08','ifcI09','ifcI10','ifcI11','ifcI12','ifcI13','ifcI14','ifcI15','ifcI16','ifc102','ifc103','ifc104','ifc105','ifc106','ifc107','ifc108','ifc109','ifc110','ifc111','ifc112'];
function bimModelMenu(){
 const groups=[['Estaciones',key=>/^ifcE/.test(key)],['Interestaciones',key=>/^ifcI/.test(key)],['Patio Taller',key=>/^ifc[0-9]/.test(key)]];
 return `<details class="bimModelMenu"><summary class="bimMenuToggle" aria-haspopup="menu">☰ ${tr('modelMenu')}</summary><div class="bimModelMenuPanel" role="menu" aria-label="${tr('modelMenu')}">${button('patioOverview',!activeIfcFocus)}${groups.map(([name,accept])=>`<div class="bimMenuGroup"><strong>${name}</strong>${bimModelTools.filter(accept).map(key=>button(key,ifcToolSections[key]===activeIfcFocus,`aria-pressed="${ifcToolSections[key]===activeIfcFocus}"`)).join('')}</div>`).join('')}</div></details>`;
}
function bimPrimaryTools(){
 const context=isolatedBimSection?'':`<details class="bimContextMenu"><summary>${state.lang==='en'?'Layers and comparison':'Capas y comparación'}</summary><div>${button('seismic',state.seismic,`aria-pressed="${state.seismic}"`)}${button('volumes',state.volumes,`aria-pressed="${state.volumes}"`)}${button('renderSpot',state.renderCompare,`aria-pressed="${state.renderCompare}"`)}</div></details>`;
 return bimModelMenu()+button('labels',state.labels,`aria-pressed="${state.labels}"`)+button('pov',povMode,`aria-pressed="${povMode}"`)+(isolatedBimSection?bimTypeTools()+'<button data-tool="returnFromIsolation">Volver</button>':`<button data-tool="fullSeismic">${state.lang==='en'?'Overview':'Vista general'}</button>`)+context;
}
function bimTypeLabel(type){const extra={IfcFurnishingElement:['Mobiliario','Furnishing'],IfcFooting:['Cimentación','Footing'],IfcPile:['Pilote','Pile']};if(extra[type])return extra[type][state.lang==='en'?1:0];return type==='GroupedGeometry'?(state.lang==='en'?'Grouped geometry':'Geometría agrupada'):type==='UnknownIfcType'?(state.lang==='en'?'Unclassified IFC element':'Tipo IFC no conservado'):type==='IfcBuildingElementProxy'?(state.lang==='en'?'Generic IFC element':'Elemento genérico IFC'):ifcElementLabel(type);}
function bimTypeTools(){
 const summary=urbanScene?.getIfcTypeSummary(isolatedBimSection);if(!summary)return '';
 const number=n=>n.toLocaleString(state.lang==='en'?'en-US':'es-CO');
 return `<details class="bimTypeMenu"><summary>${state.lang==='en'?'Types and quantities':'Tipologías y cantidades'}</summary><section class="bimTypePanel" aria-label="${state.lang==='en'?'IFC type filters and counts':'Filtros y cantidades IFC'}"><header><b>${safe(isolatedBimSection)}</b><span id="bimTypeTotal" role="status">${state.lang==='en'?'Visible elements':'Elementos visibles'}: ${number(summary.visible)} / ${number(summary.total)}</span></header><div class="bimTypeActions"><button type="button" data-ifc-types="all">${state.lang==='en'?'Show all':'Mostrar todos'}</button><button type="button" data-ifc-types="none">${state.lang==='en'?'Hide all':'Ocultar todos'}</button></div><div class="bimTypeRows">${summary.types.map(row=>`<div class="bimTypeRow"><label><input type="checkbox" data-ifc-type="${safe(row.type)}" ${row.enabled?'checked':''}><span><b>${safe(bimTypeLabel(row.type))}</b><small>${safe(row.grouped?'Sin identidad IFC individual':row.type)}</small></span></label><strong data-ifc-type-count="${safe(row.type)}">${number(row.visible)} / ${number(row.total)}${row.grouped?' grupos':''}</strong><button type="button" data-ifc-type-only="${safe(row.type)}">${state.lang==='en'?'Only':'Solo'}</button></div>`).join('')}</div><p>${state.lang==='en'?'Consolidated IFC instance counts across source files.':'Conteo consolidado de instancias IFC de todos los archivos fuente.'}${summary.groups?'<br>Geometría antigua agrupada: '+number(summary.groups)+' grupos sin identidad individual; excluidos del conteo IFC y del registro.':''}</p></section></details>`;
}
function bindBimTypeTools(){
 const panel=$('.bimTypePanel');if(!panel)return;
 const apply=types=>{
  const summary=urbanScene.filterIfcTypes(isolatedBimSection,types);if(!summary)return;
  hideObjectContextMenu();clearProgressHighlight();
  const number=n=>n.toLocaleString(state.lang==='en'?'en-US':'es-CO');
  $('#bimTypeTotal').textContent=(state.lang==='en'?'Visible elements: ':'Elementos visibles: ')+number(summary.visible)+' / '+number(summary.total);
  panel.querySelectorAll('[data-ifc-type]').forEach(input=>{const row=summary.types.find(row=>row.type===input.dataset.ifcType);input.checked=types===null||types.includes(row.type);});
  panel.querySelectorAll('[data-ifc-type-count]').forEach(count=>{const row=summary.types.find(row=>row.type===count.dataset.ifcTypeCount);count.textContent=number(row.visible)+' / '+number(row.total)+(row.grouped?' grupos':'');});
 };
 panel.querySelectorAll('[data-ifc-type]').forEach(input=>input.onchange=()=>apply([...panel.querySelectorAll('[data-ifc-type]:checked')].map(input=>input.dataset.ifcType)));
 panel.querySelectorAll('[data-ifc-types]').forEach(button=>button.onclick=()=>apply(button.dataset.ifcTypes==='all'?null:[]));
 panel.querySelectorAll('[data-ifc-type-only]').forEach(button=>button.onclick=()=>apply([button.dataset.ifcTypeOnly]));
}
function renderBimStatus(){const status=$('#bimLoadStatus');if(!status||!isUrban())return;status.textContent=isolatedBimSection?(state.lang==='en'?'Isolated view · ':'Vista aislada · ')+isolatedBimSection:(state.lang==='en'?'Models visible: ':'Modelos visibles: ')+(status.dataset.loaded||0)+'/'+(status.dataset.total||0);if(!isolatedBimSection&&status.dataset.failed)status.textContent+=(state.lang==='en'?' · Pending: ':' · Pendientes: ')+status.dataset.failed;}

function stationManagementTools(){
 const tools={base:'floorBase',upper:'floorUpper',lower:'floorLower',high:'floorHigh',roof:'floorRoof'};
 const levels=button('floorAll',state.level==='all')+(stationControls?.levelKeys||['base','upper','lower','roof']).map(key=>'<button data-tool="'+tools[key]+'" aria-pressed="'+(state.level===key)+'" class="'+(state.level===key?'active':'')+'">'+safe(stationControls?.levelLabels[key]||key)+'</button>').join('')+button('explode',state.explode);
 return stationMenu('levels','Niveles',levels)+stationMenu('cameras','Cámaras',[0,1,2,3].map(n=>'<button data-cctv="'+n+'">CAM 0'+(n+1)+'</button>').join(''))+stationMenu('visibility','Visibilidad',button('home')+button('tour',state.tour)+button('wire',state.wire))+stationMenu('alarms','Alarmas',button('alarm',state.alarm)+button('ack'))+stationMenu('simulations','<span data-flow-badge>Simulaciones</span>',stationSimulationContents(stationFlow));
}
function bindStationManagementTools(){
 const toolbar=$('#toolbar'),menus=[...toolbar.querySelectorAll('.stationMenu')];
 menus.forEach(menu=>menu.addEventListener('toggle',()=>{if(menu.open)menus.forEach(other=>{if(other!==menu)other.open=false;});}));
 toolbar.onkeydown=event=>{if(event.key==='Escape'){const open=menus.find(m=>m.open);if(open){open.open=false;open.querySelector('summary').focus();}}};
 if(!menus.length)return;
 toolbar.querySelectorAll('[data-flow-scenario]').forEach(button=>button.onclick=()=>{stationFlow.scenario=button.dataset.flowScenario;stationFlow.playing=false;updateStationSimulation(0,state.t,true);});
 toolbar.querySelectorAll('[data-flow-config]').forEach(input=>{
  const update=normalize=>{
   const key=input.dataset.flowConfig,value=input.type==='time'?input.value.split(':').reduce((total,n,i)=>total+Number(n)*(i===0?60:1),0):Number(input.value);
   if(Number.isFinite(value)&&input.value)stationFlow=flowConfig({...stationFlow,[key]:value,playing:false});
   if(normalize)toolbar.querySelectorAll('[data-flow-config]').forEach(e=>e.value=e.type==='time'?clockLabel(stationFlow[e.dataset.flowConfig]):stationFlow[e.dataset.flowConfig]);
   updateStationSimulation(0,state.t,true);
  };
  input.oninput=()=>update(false);input.onchange=()=>update(true);
 });
 toolbar.querySelector('[data-flow-time]').oninput=event=>{stationFlow.minute=Number(event.target.value);stationFlow.playing=false;updateStationSimulation(0,state.t,true);};
 toolbar.querySelector('[data-flow-play]').onclick=()=>{if(stationFlow.minute>=stationFlow.end)stationFlow.minute=stationFlow.start;stationFlow.playing=!stationFlow.playing;updateStationSimulation(0,state.t,true);};
 toolbar.querySelector('[data-flow-clear]').onclick=()=>{stationFlow.scenario=null;stationFlow.playing=false;updateStationSimulation(0,state.t,true);};
 refreshStationFlowUi(toolbar,stationFlow);
}
function updateStationSimulation(dt,time,force=false){
 if(!stationControls)return;
 if(stationFlow.playing){stationFlow.minute=Math.min(stationFlow.end,stationFlow.minute+dt*2);if(stationFlow.minute>=stationFlow.end)stationFlow.playing=false;}
 stationControls.setFlow(stationFlow.scenario?stationFlowAt(stationFlow):null,time);
 const minute=Math.floor(stationFlow.minute);
 if(force||minute!==lastFlowMinute){lastFlowMinute=minute;refreshStationFlowUi($('#toolbar'),stationFlow);}
}

function renderToolbar(){renderBimStatus();updateHint();let s='';if(hasRealStation()&&stationViews.has(state.view)){s=stationManagementTools();}else if(['network','events','traffic','dispatch','urban'].includes(state.view)){s=(isUrban()?bimPrimaryTools():networkModeButton('lineOne',state.line===0,'lineOneSwatch')+networkModeButton('futureLines',state.line===-1,'futureSwatch')+button('aerial',state.aerial,`aria-pressed="${state.aerial}"`))}else if(state.view==='equipment'){s=button('home')+button('power',state.power)+button('wire',state.wire)+button('alarm',state.alarm)}else if(state.view==='railway'||state.view==='maintenance'){s=button('home')+button('follow',following)+button('doors',state.doors)+button('wire',state.wire)+button(state.paused?'play':'pause')+button('power',state.power)}else if(state.view==='indoor'){s=button('tour',state.tour)+[0,1,2,3].map(n=>`<button data-cctv="${n}">CAM 0${n+1}</button>`).join('')+button('exit')}else{s=button('floorAll',state.level==='all')+button('floorUpper',state.level==='upper')+button('floorLower',state.level==='lower')+button('explode',state.explode)+button('people',state.people)+button('tour',state.tour)+button('alarm',state.alarm)+button('doors',state.doors)}if(trackingViews.has(state.view))s='<label class="stationModelSelector">Estación <select id="trackingStation" aria-label="Estación de seguimiento">'+stationSelectorOptions()+'</select></label>'+s;$('#toolbar').innerHTML=s;$('#trackingStation')?.addEventListener('change',event=>{const code=event.target.value;activeStation={line:0,code,name:trackedStationName(code)};setView(state.view);});$$('[data-tool]').forEach(b=>b.onclick=async()=>{const tool=b.dataset.tool,wrapper=b.closest('.bimModelMenu');wrapper?.removeAttribute('open');$('#app').dataset.lastTool=tool;delete $('#app').dataset.toolError;try{await action(tool)}catch(error){console.error(error);$('#app').dataset.toolError=error?.message||String(error);toast(state.lang==='en'?'The requested action could not be completed':'No se pudo completar la acción solicitada')}});$$('[data-cctv]').forEach(b=>b.onclick=()=>cameraView(+b.dataset.cctv));bindBimTypeTools();bindStationManagementTools();}

// Escena y geometría WebGL reconstruida; no se usan fotogramas como fondo 3D.
const canvas=$('#world');let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}catch(e){$('#loader').innerHTML='<p>WebGL no está disponible en este navegador.</p><small>Abre la aplicación con aceleración gráfica habilitada.</small>';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.localClippingEnabled=true;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
const cssRenderer=new CSS3DRenderer();cssRenderer.setSize(innerWidth,innerHeight);cssRenderer.domElement.id='nativeAerialRenderer';cssRenderer.domElement.setAttribute('aria-hidden','true');$('#app').insertBefore(cssRenderer.domElement,canvas);
const scene=new THREE.Scene();scene.background=null;
const camera=new THREE.PerspectiveCamera(44,innerWidth/innerHeight,.15,2200);
const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.065;controls.maxPolarAngle=Math.PI*.49;controls.minDistance=5;controls.maxDistance=650;controls.enablePan=true;controls.autoRotateSpeed=.4;
scene.add(new THREE.HemisphereLight(0xc7e1f3,0x31343a,2));const sunlight=new THREE.DirectionalLight(0xe3edf5,2.8);sunlight.position.set(-40,100,30);scene.add(sunlight);const fillLight=new THREE.DirectionalLight(0x77a9dd,.6);fillLight.position.set(40,30,-50);scene.add(fillLight);
let root=new THREE.Group();scene.add(root);let labels=[],pickables=[],animatedTrains=[],persons=[],doors=[],levelUpper,levelLower,roof,evacGroup,heatGroup,aerialLayer,aerialController,routeGroups=[],racks=[],following=false,tween=null,walk=false,walkYaw=0,walkPitch=0,walkDrag=null,flyTime=0,povMode=false,povYaw=0,povPitch=0,povPivotDistance=8;
const cube=new THREE.BoxGeometry(1,1,1), cylinder=new THREE.CylinderGeometry(1,1,1,12),sphere=new THREE.SphereGeometry(1,10,8),mats=new Map();
function mat(color,opts={}){const k=color+JSON.stringify(opts);if(!mats.has(k))mats.set(k,new THREE.MeshStandardMaterial({color,roughness:.72,metalness:.15,...opts}));return mats.get(k)}
function box(g,x,y,z,w,h,d,color,opts={}){const m=new THREE.Mesh(cube,mat(color,opts));m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m;}
function cyl(g,x,y,z,r,h,color,opts={}){const m=new THREE.Mesh(cylinder,mat(color,opts));m.position.set(x,y,z);m.scale.set(r,h,r);g.add(m);return m;}
function ball(g,x,y,z,r,color,opts={}){const m=new THREE.Mesh(sphere,mat(color,opts));m.position.set(x,y,z);m.scale.setScalar(r);g.add(m);return m;}
function wireBox(m,color='#647887',opacity=.25){const eg=new THREE.EdgesGeometry(cube);const e=new THREE.LineSegments(eg,new THREE.LineBasicMaterial({color,transparent:true,opacity}));m.add(e);return m;}
function path(g,pts,color,width=.14){const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),false,'centripetal');const geom=new THREE.TubeGeometry(curve,Math.max(16,pts.length*10),width,5,false);const mesh=new THREE.Mesh(geom,mat(color,{emissive:color,emissiveIntensity:.3}));g.add(mesh);return {curve,mesh};}
function straight(g,pts,color,opacity=1){const geo=new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(...p)));const l=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity}));g.add(l);return l;}
function progressObjectFromInfo(info={}){
 const raw=info.id||info.code||info.name||'objeto',title=info.name||info.id||info.code||'Objeto 3D';
 const kind=info.kind==='station'?'Estación':info.kind==='train'?'Tren':info.kind==='camera'?'Cámara':'Equipo';
 return {id:`scene:${info.kind||'object'}:${raw}`,title,kind,section:info.line!=null?`Línea ${Number(info.line)+1}`:(info.type||state.view),parameters:{Identificador:raw,Tipo:info.type||kind,Código:info.code||'',Línea:info.line!=null?`Línea ${Number(info.line)+1}`:'',Escena:tr(state.view)}};
}
function register(mesh,data){mesh.userData.info=data;mesh.userData.progressObject=progressObjectFromInfo(data);pickables.push(mesh);return mesh;}
function label(pos,text,fn,cls=''){const el=document.createElement(cls.includes('bimProgressSpot')?'div':'button');el.className='sceneLabel '+cls;el.innerHTML=text();el.onclick=e=>{e.stopPropagation();fn?.(e)};$('#sceneLabels').append(el);const l={pos:new THREE.Vector3(...pos),text,el};labels.push(l);return l;}
let seed=1741;function rnd(){seed=(seed*16807)%2147483647;return(seed-1)/2147483646;}
function clearScene(){cancelModelLoads();stationFlow={...DEFAULT_FLOW};lastFlowMinute=-1;urbanScene?.disposePending?.();stationControls?.dispose();stationControls=null;stationCameraLabels=[];stationModelBounds=null;stationRailMotion=null;stationSceneReady=false;railTrain=null;restoreBimContext();hideObjectContextMenu();selectedProgressTarget=null;scene.remove(root);root.traverse(o=>{if(o.isCSS3DObject)o.element.remove();if(o.geometry&&!o.userData.sharedTrainAsset&&!o.userData.sharedStationGeometry&&!['BoxGeometry','CylinderGeometry','SphereGeometry'].includes(o.geometry.type))o.geometry.dispose();if(o.material?.isLineBasicMaterial)o.material.dispose();});root=new THREE.Group();scene.add(root);labels.forEach(l=>l.el.remove());labels=[];pickables=[];animatedTrains=[];persons=[];doors=[];routeGroups=[];racks=[];levelUpper=levelLower=roof=evacGroup=heatGroup=aerialLayer=aerialController=null;$('#selection').hidden=true;$('#aerialCredit').hidden=true;seed=1741;}
function city(g,size=400,count=1150,night=false){box(g,0,-1.5,0,size,2,size,night?'#080f1b':'#0c141d');const geometry=new THREE.BoxGeometry(1,1,1),material=mat(night?'#152337':'#17202b');const inst=new THREE.InstancedMesh(geometry,material,count);const dummy=new THREE.Object3D();for(let i=0;i<count;i++){let x=(rnd()-.5)*size*.92,z=(rnd()-.5)*size*.92;const riverX=-60+Math.sin(z*.012)*15;if(Math.abs(x-riverX)<13){x+=35}let h=1+rnd()*6;if(night)h*=1.8;dummy.position.set(x,h/2-.5,z);dummy.scale.set(2+rnd()*6,h,2+rnd()*5);dummy.rotation.set(0,0,0);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);}g.add(inst);
for(let i=-size/2;i<size/2;i+=13){straight(g,[[i,.01,-size/2],[i,.01,size/2]],night?'#22374d':'#202d3a',.45);straight(g,[[-size/2,.01,i],[size/2,.01,i]],night?'#22374d':'#202d3a',.45)}
const shape=new THREE.Shape();for(let z=-size/2;z<=size/2;z+=10){let x=-60+Math.sin(z*.012)*15;if(z===-size/2)shape.moveTo(x-12,z);else shape.lineTo(x-12,z);}for(let z=size/2;z>=-size/2;z-=10)shape.lineTo(-60+Math.sin(z*.012)*15+10,z);shape.closePath();const river=new THREE.Mesh(new THREE.ShapeGeometry(shape),mat('#051321',{roughness:.2,metalness:.5}));river.rotation.x=-Math.PI/2;river.position.y=.2;g.add(river);}
const NETWORK_GROUND_Y=-.38,metres=value=>value*METRES_TO_WORLD;
function alignToRoute(mesh,tangent){mesh.rotation.y=-Math.atan2(tangent.z,tangent.x);return mesh;}
function closestRouteTangent(route,point){
 let best=Infinity,tangent=new THREE.Vector3(1,0,0);
 for(let index=1;index<route.length;index++){
  const a=route[index-1],b=route[index],dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;if(!length)continue;
  const progress=THREE.MathUtils.clamp(((point[0]-a[0])*dx+(point[1]-a[1])*dy)/length,0,1),x=a[0]+dx*progress,y=a[1]+dy*progress,distance=(point[0]-x)**2+(point[1]-y)**2;
  if(distance<best){best=distance;tangent.set(dx,0,dy).normalize();}
 }
 return tangent;
}
function metroTrainBadge(id){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const context=canvas.getContext('2d');
 context.fillStyle='#071019e8';context.fillRect(0,0,512,128);context.strokeStyle='#ed1400';context.lineWidth=8;context.strokeRect(4,4,504,120);context.fillStyle='#ffffff';context.font='700 58px Arial';context.textAlign='center';context.textBaseline='middle';context.fillText(`Tren ${id}`,256,66);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const badge=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}));badge.scale.set(5.4,1.35,1);badge.position.y=2.55;badge.renderOrder=26;return badge;
}
function makeNetworkMetroTrain(id){
 const train=new THREE.Group();train.name=`Tren Metro de Bogotá ${id}`;
 const car=createMetroTrainCar(1.95*4,{kind:'train',id,line:0},register,doors);train.add(car);
 const badge=metroTrainBadge(id);badge.position.y+=1.1;train.add(badge);return train;
}

function buildSchematicNetwork(){
 const bogotaContext=buildBogotaContext(root,label,item=>{const pos=cityPoint(item.anchor);go([pos[0]+metres(520),Math.max(9,pos[1]+metres(420)),pos[2]+metres(720)],pos);$('#modalContent').innerHTML=`<h2>${item.name}</h2><p>${item.description}</p><p>Altura métrica a escala 1:1: CONNPISOS × 3 m.</p>`;$('#modal').showModal();});aerialController=bogotaContext.userData.aerial||null;aerialLayer=aerialController?.mesh||null;aerialController?.setVisible(state.aerial);$('#aerialCredit').hidden=!state.aerial;heatGroup=new THREE.Group();root.add(heatGroup);
 networkLines.forEach((line,i)=>{
  const g=new THREE.Group();root.add(g);routeGroups.push(g);
  const routeHeight=NETWORK_GROUND_Y+metres(i===0?14.2:5.5),world=([x,y],h=routeHeight)=>new THREE.Vector3(...cityPoint([x,y],h));
  const lineCurve=h=>{const c=new THREE.CurvePath();line.path.forEach((p,j)=>{if(j)c.add(new THREE.LineCurve3(world(line.path[j-1],h),world(p,h)))});return c;};
  const curve=lineCurve(routeHeight);
  if(i===0){
   const deckY=NETWORK_GROUND_Y+metres(12.4),deckThickness=metres(1.25),deckWidth=metres(10.8);
   line.path.forEach((point,index)=>{if(!index)return;const a=world(line.path[index-1],deckY),b=world(point,deckY),mid=a.clone().add(b).multiplyScalar(.5),length=Math.hypot(b.x-a.x,b.z-a.z),tangent=b.clone().sub(a);const slab=box(g,mid.x,deckY,mid.z,length,deckThickness,deckWidth,'#8b9698',{roughness:.92});alignToRoute(slab,tangent);});
   const pierTop=deckY-deckThickness/2,pierHeight=pierTop-NETWORK_GROUND_Y;
   for(let n=1;n<181;n++){const q=curve.getPointAt(n/181);cyl(g,q.x,NETWORK_GROUND_Y+pierHeight/2,q.z,metres(.75),pierHeight,'#7b878a',{roughness:.95});box(g,q.x,NETWORK_GROUND_Y+metres(.25),q.z,metres(2.8),metres(.5),metres(2.8),'#596569');}
   const rail=new THREE.Mesh(new THREE.TubeGeometry(lineCurve(NETWORK_GROUND_Y+metres(13.25)),Math.max(96,line.path.length*12),metres(.18),5,false),mat('#e8eef0',{metalness:.72,roughness:.22}));g.add(rail);
  }
  if(i===0){
   const halo=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(96,line.path.length*10),.22,10,false),new THREE.MeshBasicMaterial({color:line.color,transparent:true,opacity:.46,depthTest:false,depthWrite:false}));halo.renderOrder=20;g.add(halo);
   const tube=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(96,line.path.length*10),.105,10,false),new THREE.MeshBasicMaterial({color:line.color,transparent:true,opacity:1,depthTest:false,depthWrite:false}));tube.renderOrder=21;g.add(tube);
  }else{
    const halo=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(80,line.path.length*8),.78,8,false),new THREE.MeshBasicMaterial({color:line.color,transparent:true,opacity:.28,depthTest:false,depthWrite:false}));halo.renderOrder=18;g.add(halo);
    const core=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(80,line.path.length*8),.24,8,false),new THREE.MeshBasicMaterial({color:line.color,transparent:true,opacity:1,depthTest:false,depthWrite:false}));core.renderOrder=19;g.add(core);
  }
  line.stations.forEach(st=>{
   const q=world(st.xy), info={kind:'station',line:i,code:st.code,name:st.name||st.code};
   const pilot=i===0&&['E15','E16'].includes(st.code),tangent=closestRouteTangent(line.path,st.xy);
   if(i===0){
    const platform=box(g,q.x,NETWORK_GROUND_Y+metres(13.1),q.z,metres(135),metres(1.2),metres(24),'#a6afb1',{roughness:.9});alignToRoute(platform,tangent);
    const hall=box(g,q.x,NETWORK_GROUND_Y+metres(15.6),q.z,metres(112),metres(4.2),metres(19),'#95a4a8',{transparent:true,opacity:.68,roughness:.82});alignToRoute(hall,tangent);
    const roofVolume=box(g,q.x,NETWORK_GROUND_Y+metres(18.1),q.z,metres(118),metres(.55),metres(21),'#d3dbdc',{metalness:.18,roughness:.45});alignToRoute(roofVolume,tangent);
   }
   const ring=new THREE.Mesh(new THREE.TorusGeometry(metres(pilot?8:5),metres(.75),6,16),mat(pilot?'#ffffff':line.color,{emissive:line.color,emissiveIntensity:.6}));ring.rotation.x=Math.PI/2;ring.position.copy(q);g.add(ring);
   register(ball(g,q.x,q.y,q.z,metres(10),'#ffffff',{transparent:true,opacity:0,depthWrite:false}),info);
    if(i===0){const l=label([q.x,q.y+metres(23),q.z],()=>info.name,()=>selectInfo(info),`stationMapLabel${pilot?' pilotLabel':''}`);l.line=i;l.station=true;l.pilot=pilot;l.code=st.code;l.offsetY=pilot?(st.code==='E15'?-8:-40):(parseInt(st.code.slice(1))%2?-8:-26);}
   const disc=new THREE.Mesh(new THREE.RingGeometry(metres(5),metres(10),16),new THREE.MeshBasicMaterial({color:'#e3f260',transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}));disc.rotation.x=-Math.PI/2;disc.position.copy(q);disc.userData.line=i;heatGroup.add(disc);
  });
   if(i===0){[['10101',.12,false],['11306',.62,true]].forEach(([id,phase,reverse])=>{const train=makeNetworkMetroTrain(id);g.add(train);const trainInfo={kind:'train',id,line:0};const trainLabel=label([0,0,0],()=>`<span>🚇 ${id}</span><small>Tren L1</small>`,()=>selectInfo(trainInfo),'trainMapLabel');trainLabel.line=0;trainLabel.train=true;trainLabel.offsetY=reverse?-22:-8;animatedTrains.push({obj:train,curve,phase,reverse,label:trainLabel});});}
 });applyLineFilter();
}
let urbanAssets,urbanScene;
let stationModelBounds=null,stationRailMotion=null,stationSceneReady=false,stationControls=null,stationCameraLabels=[];
const stationViews=new Set(['station','indoor','security','evacuation','platform','equipment']);
const trackingViews=new Set([...stationViews,'railway','maintenance']);
function hasRealStation(){return trackingViews.has(state.view)&&trackedStationCodes.includes(activeStation.code);}
function stopTrainCamera(){following=false;state.tour=false;controls.autoRotate=false;state.rotate=false;renderToolbar();}
function fitBodyBounds(box,direction,targetBias=0,margin=1.15,instant=false){
 const target=box.getCenter(new THREE.Vector3());target.y+=box.getSize(new THREE.Vector3()).y*targetBias;
 direction.normalize();const right=new THREE.Vector3(direction.z,0,-direction.x).normalize(),up=new THREE.Vector3().crossVectors(direction,right);
 const tanV=Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5)/camera.zoom,tanH=tanV*Math.max(camera.aspect,.3);
 let distance=0;
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
  const offset=new THREE.Vector3(x,y,z).sub(target);
  distance=Math.max(distance,offset.dot(direction)+Math.max(Math.abs(offset.dot(right))/tanH,Math.abs(offset.dot(up))/tanV));
 }
 go(target.clone().addScaledVector(direction,distance*margin).toArray(),target.toArray(),instant);
}
function fitStationModel(instant=false){if(!stationModelBounds)return;fitBodyBounds(stationControls?.visibleBounds()||stationModelBounds,new THREE.Vector3(.65,.65,.8),0,1.15,instant);}
function isUrban(){return state.view==='urban'}
function buildNetwork(){
 if(isUrban()){
   urbanScene=buildUrbanMap(root,urbanAssets,label,selectInfo,openProgressActions,state.seismic,state.volumes);
  labels.forEach(l=>l.filterVisible=true);
 }else{urbanScene=null;buildSchematicNetwork()}
 renderMapLegend();
}
function fitUrban(full=false){
 if(!urbanScene)return;
 const box=urbanScene.overviewBounds||urbanScene.fullBounds;
 if(box&&!box.isEmpty()){camera.far=12000;camera.updateProjectionMatrix();fitBodyBounds(box,new THREE.Vector3(.1,.85,.72),0,1.18,true);return;}
 const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
 const distance=Math.max(size.z,size.x/Math.max(camera.aspect,.3))*(full?2.3:1.8);
 go([center.x+distance*.10,distance*(full?1:.72),center.z+distance*(full?.25:.72)],[center.x+distance*.10,0,center.z],true);
 controls.maxDistance=6000;camera.far=12000;camera.updateProjectionMatrix();
}
function updateRenderCompare(){
 const active=isUrban()&&state.renderCompare,overlay=$('#renderOverlay'),controlsEl=$('#renderCompareControls');
 if(!overlay||!controlsEl)return;
 $('#app').classList.toggle('render-comparing',active);
 if(urbanScene){urbanScene.seismic.visible=active?false:state.seismic;root.traverse(o=>{if(o.userData.renderComparisonHidden)o.visible=!active;});}
 const layers=comparisonLayers(state.comparisonMode,state.renderOpacity);
 controlsEl.hidden=!active;overlay.hidden=!active;overlay.style.opacity=String(layers.render);
 const progress=$('#progressOverlay');progress.hidden=!active;progress.style.opacity=String(layers.progress);
 $('#progressDate').hidden=!(active&&state.comparisonMode!=='ifc-render'&&layers.progress>0);
 $('#progressDate').textContent=state.lang==='en'?'Construction status as of August 31, 2026':'Estado de la obra al 31 de agosto de 2026';
 controls.enabled=!active;$$('#cameraDock button').forEach(button=>button.disabled=active);
 const toggle=$('#renderImageToggle'),slider=$('#renderOpacity'),output=$('#renderOpacityValue');
 const mode=COMPARISONS[state.comparisonMode],names=state.lang==='en'?mode.en:[mode.from,mode.to];
 toggle.textContent=names[0];toggle.setAttribute('aria-pressed',String(state.renderOpacity===0));
 $('#comparisonEnd').textContent=names[1];$('#comparisonEnd').setAttribute('aria-pressed',String(state.renderOpacity===1));
 $('#comparisonMode').value=state.comparisonMode;
 for(const option of $('#comparisonMode').options){const m=COMPARISONS[option.value];option.textContent=(state.lang==='en'?m.en:[m.from,m.to]).join(' ↔ ');}
 slider.value=String(Math.round(state.renderOpacity*100));slider.disabled=false;slider.setAttribute('aria-label',names.join(' ↔ '));slider.setAttribute('aria-valuetext',Math.round(state.renderOpacity*100)+' % '+names[1]);
 output.textContent=Math.round(state.renderOpacity*100)+' %';controlsEl.setAttribute('aria-label',state.lang==='en'?'Compare E15':'Comparar E15');controlsEl.title=tr('renderNote');$('#renderCompareTitle').textContent=state.lang==='en'?'Compare E15':'Comparar E15';$('#renderRefit').textContent=state.lang==='en'?'Reset view':'Reencuadrar';$('#renderCompareClose').title=tr('closeCompare');$('#renderCompareClose').setAttribute('aria-label',tr('closeCompare'));
 canvas.style.background=active?'#8cb4cb':'transparent';
 sunlight.intensity=active?3.8:(['network','events','traffic','dispatch','railway','maintenance'].includes(state.view)?1.4:2.8);fillLight.intensity=active?1.15:.6;renderer.toneMappingExposure=active?1.28:1.15;
}
function positionRenderSpot(){
 if(!urbanScene?.ifcSections?.E15)return;
 const {position,target}=RENDER_E15_CAMERA;
 state.rotate=false;controls.autoRotate=false;
 camera.fov=renderE15Fov(camera.aspect);camera.updateProjectionMatrix();
 go(position,target,true);
 camera.position.fromArray(position);controls.target.fromArray(target);camera.lookAt(controls.target);
 controls.enabled=false;
}
let activeIfcFocus=null;
function applyIfcFocus(sceneRef,section){sceneRef?.setIfcSectionVisibility?.(section||null);const app=$('#app');if(app){if(section)app.dataset.ifcFocus=section;else delete app.dataset.ifcFocus;}labels.forEach(label=>{if(label.ifcSection)label.el.classList.toggle('ifcGhostLabel',Boolean(section&&label.ifcSection!==section))});}
async function loadIfcSection(section,focus=true){
 if(!isUrban()||!urbanScene?.ensureIfcSection)return null;
 const activeScene=urbanScene,previousFocus=activeIfcFocus;activeIfcFocus=section;toast(state.lang==='en'?`Loading ${section}…`:`Cargando ${section}…`);
 try{
  const box=await activeScene.ensureIfcSection(section);if(urbanScene!==activeScene||!isUrban())return null;if(trackedStationCodes.includes(section))activeStation={line:0,code:section,name:trackedStationName(section)};if(focus&&povMode)setPovMode(false,false);applyIfcFocus(activeScene,section);
  if(focus)fitBodyBounds(box,new THREE.Vector3(.24,.52,.72),.12,section==='PT111'?1.25:1.15);
  toast(state.lang==='en'?`${section} loaded on demand`:`${section} cargado bajo demanda`);return box;
 }catch(error){activeIfcFocus=previousFocus;applyIfcFocus(activeScene,previousFocus);toast(error?.code==='no-geometry'?(state.lang==='en'?'Source IFC contains no geometry':'El IFC fuente no contiene geometría'):(state.lang==='en'?'Model unavailable':'Modelo no disponible'));return null;}
}
const patioSections=['PT102','PT103','PT104','PT105','PT106','PT107','PT108','PT109','PT111','PT112'];
let patioOverviewPromise=null;
function fitPatioOverview(box){
 if(povMode)setPovMode(false,false);
 const c=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
 const distance=Math.max(size.z,size.x/Math.max(camera.aspect,.3),size.y*2)*1.45;
 go([c.x+distance*.34,c.y+distance*.58,c.z+distance*.76],[c.x,c.y+size.y*.12,c.z],true);
}
async function loadPatioOverview(focus=true){
 if(!isUrban()||!urbanScene?.ensureOverview)return null;
 const activeScene=urbanScene;
 if(focus){activeIfcFocus=null;applyIfcFocus(activeScene,null);fitUrban();}
 if(!patioOverviewPromise){
  const sections=[...activeScene.sectionDefinitions].filter(([,entry])=>entry.definitions.some(d=>d.file&&d.status!=='no-geometry')).map(([name])=>name).sort((a,b)=>Number(Boolean(urbanAssets.overviews?.[b]?.file))-Number(Boolean(urbanAssets.overviews?.[a]?.file)));
  let next=0,loaded=0;const failed=[];const clock=modelLoading($('#world'),'Modelos BIM · Vista general');
  const show=()=>{if(urbanScene!==activeScene||!isUrban())return;const status=$('#bimLoadStatus');status.hidden=false;clock.progress(`Modelos visibles: ${loaded} de ${sections.length}${failed.length?' · '+failed.length+' sin cargar':''}`,{loaded:loaded+failed.length,total:sections.length});
   status.dataset.loaded=loaded;status.dataset.total=sections.length;status.dataset.failed=failed.join(', ');renderBimStatus();};
  show();
  patioOverviewPromise=Promise.all(Array.from({length:2},async()=>{
   while(next<sections.length&&urbanScene===activeScene&&isUrban()){
    const section=sections[next++];
    try{await activeScene.ensureOverview(section);loaded++;}catch(error){failed.push(section);console.warn('BIM overview',section,error);}
    show();
   }
  })).then(()=>{show();clock.finish();if(failed.length&&urbanScene===activeScene)patioOverviewPromise=null;return {loaded,failed};});
 }
 return patioOverviewPromise;
}
async function openRenderSpot(){if(!isUrban()||!urbanScene)return;const box=urbanScene.ifcSections?.E15||await loadIfcSection('E15',false);if(!box)return;state.renderCompare=true;state.renderImage=true;state.renderOpacity=1;positionRenderSpot();updateRenderCompare();renderToolbar();toast(state.lang==='en'?'E15 · move the image slider to compare with IFC':'E15 · mueve el control de imagen para comparar con el IFC');}
function closeRenderCompare(){state.renderCompare=false;state.renderImage=false;camera.fov=44;camera.updateProjectionMatrix();updateRenderCompare();renderToolbar();}
function volumeSummary(){
 const d=urbanAssets?.volumesData;if(!d)return '';
 return state.lang==='en'?`500 m on each side · approximate five-block corridor.<br>${d.volumeCount.toLocaleString('en')} building volumes · floors × 3 m.<br>${d.missingFloors} records without usable floor counts: footprints only.<br>${d.parcelCount.toLocaleString('en')} parcel outlines · ${d.lotCodeCount.toLocaleString('en')} lot codes with constructions.<br>Estimated heights, not surveyed. Flat terrain assumed. Amber: corridor and parcels.`:`500 m a cada lado · aproximación de cinco cuadras.<br>${d.volumeCount.toLocaleString('es')} volúmenes · pisos × 3 m.<br>${d.missingFloors} registros sin pisos válidos: solo huella.<br>${d.parcelCount.toLocaleString('es')} linderos de predios · ${d.lotCodeCount.toLocaleString('es')} códigos de lote con construcciones.<br>Alturas estimadas, no medidas. Terreno plano supuesto. Ámbar: franja y predios.`;
}
function renderMapLegend(){const el=$('#gisLegend');el.hidden=true;el.innerHTML='';}
function applyLineFilter(){if(isUrban())return;const futuresOn=state.line===-1;routeGroups.forEach((g,i)=>g.visible=i===0||futuresOn);labels.forEach(l=>{l.filterVisible=Boolean(l.station||l.train)});if(heatGroup){heatGroup.visible=state.heat;heatGroup.children.forEach(o=>o.visible=o.userData.line===0||(futuresOn&&o.userData.line>0))}}
function floor(g,x,y,z,w,d){const base=box(g,x,y-.3,z,w,.6,d,'#8b9294',{roughness:.87});wireBox(base,'#c6d0d3',.7);for(let xx=x-w/2+2;xx<x+w/2;xx+=3)straight(g,[[xx,y+.01,z-d/2],[xx,y+.01,z+d/2]],'#626b70',.35);for(let zz=z-d/2+2;zz<z+d/2;zz+=3)straight(g,[[x-w/2,y+.01,zz],[x+w/2,y+.01,zz]],'#626b70',.35);return base;}
function wall(g,x,y,z,w,h,d){const m=box(g,x,y+h/2,z,w,h,d,'#d1d7d9',{roughness:.87});wireBox(m,'#444b54',.35);box(g,x,y+.18,z,w+.03,.35,d+.03,'#4d565b');return m;}
function sign(g,x,y,z,text,w=4,h=.8,rotation=0){const c=document.createElement('canvas');c.width=512;c.height=128;const ct=c.getContext('2d');ct.fillStyle='#152323';ct.fillRect(0,0,512,128);ct.fillStyle='#bce67d';ct.font='bold 48px Arial';ct.textAlign='center';ct.textBaseline='middle';ct.fillText(text,256,66);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));m.position.set(x,y,z);m.rotation.y=rotation;g.add(m);return m;}
function column(g,x,y,z){cyl(g,x,y+1.3,z,.5,2.6,'#8bd6a4',{roughness:.42});cyl(g,x,y+3.1,z,.48,1,'#c5cdcf');cyl(g,x,y+.12,z,.56,.25,'#414d50',{metalness:.8});}
function escalator(g,x,y,z,rotation=0){const eg=new THREE.Group();eg.position.set(x,y,z);eg.rotation.y=rotation;g.add(eg);for(let i=0;i<18;i++){box(eg,0,i*.18,-i*.42,3,.18,.45,'#52636e',{metalness:.65});}for(const side of [-1,1]){const rail=box(eg,side*1.55,2,-3.5,.13,1.1,8.2,'#92bbc5',{transparent:true,opacity:.45,metalness:.6});rail.rotation.x=.4;path(eg,[[side*1.6,1,0],[side*1.6,1.1,-.8],[side*1.6,4.1,-7.5]],'#283b45',.12);}return eg;}
function ticket(g,x,y,z){const m=box(g,x,y+.7,z,.55,1.4,2.2,'#bbc7cb',{metalness:.7});box(g,x,y+1.4,z-.3,.42,.04,.6,'#0c2535');box(g,x,y+1.43,z-.4,.15,.02,.2,'#4de1c3',{emissive:'#27efb6',emissiveIntensity:1});box(g,x+.65,y+.8,z,.8,.7,.08,'#67b3b3',{transparent:true,opacity:.65});register(m,{kind:'device',id:'AFC-'+String(pickables.length).padStart(2,'0'),type:'AFC'});}
function makeTrain(g,x,y,z,num=5,small=false){
 const train=new THREE.Group();train.position.set(x,y,z);g.add(train);
 for(let c=0;c<num;c++){
  const car=createMetroTrainCar(8.6,{kind:'train',id:'G102 / '+String(c+1).padStart(2,'0')},register,doors);
  car.position.x=c*9;if(c===num-1)car.rotation.y=Math.PI;train.add(car);
 }
 return train;
}
function platformDoors(g,y,z){for(let x=-34;x<=34;x+=3.4){const frame=box(g,x,y+1.4,z,.12,2.8,.15,'#b4c5cd',{metalness:.7});box(g,x,y+2.82,z,3.4,.18,.17,'#a6b7bd');const pane=box(g,x+1.6,y+1.4,z,3.1,2.7,.06,'#507f85',{transparent:true,opacity:.38,roughness:.16,metalness:.3});box(g,x+1.6,y+.8,z,3.1,.1,.08,'#78cba4',{emissive:'#4ca487',emissiveIntensity:.4});doors.push({obj:pane,base:x+1.6,dir:1,range:1.4});register(frame,{kind:'device',id:'PSD-'+Math.round((x+34)/3.4+1),type:'PSD'});}}
function person(g,x,y,z,i){const p=new THREE.Group();p.position.set(x,y,z);g.add(p);cyl(p,0,.8,0,.17,.7,['#455767','#738fa1','#3c5b6d','#8b7664'][i%4]);ball(p,0,1.34,0,.17,'#b9aaa0');for(let k of [-1,1])box(p,k*.085,.3,0,.11,.6,.14,'#34404b');persons.push({obj:p,x,z,phase:i*.7});return p;}
function buildStation(){levelUpper=new THREE.Group();levelUpper.position.y=6;root.add(levelUpper);levelLower=new THREE.Group();root.add(levelLower);
floor(levelLower,0,0,0,90,27);for(const z of [-12,12]){box(levelLower,0,.08,z,93,.12,3.7,'#283238');for(const zz of [-.9,.9])box(levelLower,0,.18,z+zz,94,.16,.1,'#a4b7c1',{metalness:.9});for(let x=-45;x<45;x+=1.1)box(levelLower,x,.06,z,.28,.14,3.1,'#4c575e');}floor(levelLower,0,.45,0,78,17);for(const z of [-7.8,7.8]){box(levelLower,0,.48,z,76,.02,.22,'#dfc15c');platformDoors(levelLower,.45,z>0?8.5:-8.5);}for(let x=-32;x<=32;x+=8)for(const z of [-4.8,4.8])column(levelLower,x,.45,z);makeTrain(levelLower,-29,.1,-12,6);makeTrain(levelLower,-12,.1,12,5);escalator(levelLower,-17,.45,2);escalator(levelLower,17,.45,-2,Math.PI);
floor(levelUpper,0,0,0,82,23);for(const x of [-31,31]){floor(levelUpper,x,0,-24,12,27);floor(levelUpper,x,0,24,12,27);wall(levelUpper,x-6,0,-25,.25,3,25);wall(levelUpper,x+6,0,-25,.25,3,25);wall(levelUpper,x-6,0,25,.25,3,25);wall(levelUpper,x+6,0,25,.25,3,25);for(let z=-36;z<36;z+=5)if(Math.abs(z)>13)wall(levelUpper,x,0,z,11.8,2.8,.15);}
for(const z of [-11.5,11.5]){wall(levelUpper,0,0,z,49,3.5,.3);wall(levelUpper,-39,0,z,4,3.5,.3);wall(levelUpper,39,0,z,4,3.5,.3);}wall(levelUpper,-41,0,0,.3,3.5,23);wall(levelUpper,41,0,0,.3,3.5,23);
for(let x=-34;x<=34;x+=8)for(const z of [-6,6])column(levelUpper,x,0,z);
for(let x=-35;x<=35;x+=2.2)box(levelUpper,x,.03,3,1.7,.015,.15,'#dfbf5c');box(levelUpper,0,.03,3,73,.015,.14,'#ddbd50');for(const x of [-25,25])box(levelUpper,x,.03,0,.14,.015,19,'#d2b849');
for(let x=-7;x<=7;x+=1.7){ticket(levelUpper,x,0,-2);ticket(levelUpper,x,0,4);}for(const x of [-23,23]){box(levelUpper,x,.01,0,4,.025,8,'#141d24');escalator(levelUpper,x,-3.2,3);}for(const x of [-16,16]){const elev=box(levelUpper,x,1.8,-7,3.5,3.6,3.3,'#73a0ae',{transparent:true,opacity:.26,metalness:.7});wireBox(elev,'#d2e1e4',.75);register(elev,{kind:'device',id:'ELV-'+(x<0?'01':'02'),type:'ELV'});box(levelUpper,x,1.2,-5.31,2,2.4,.05,'#677e88',{metalness:.8});}
for(const x of [-31,-15,0,15,31]){sign(levelUpper,x,2.8,0,'← A  SALIDA / EXIT →',4.5,.65);sign(levelLower,x,3.25,0,'← 1  ANDÉN / PLATFORM →',4.2,.6);}
for(const x of [-32,-16,0,16,32]){for(const z of [-11.3,11.3]){box(levelUpper,x,1.8,z,5,1.5,.05,'#183143');box(levelUpper,x,1.8,z+(z<0?.04:-.04),4.5,.9,.03,'#30516c',{emissive:'#26455c',emissiveIntensity:.3});}}
roof=new THREE.Group();levelUpper.add(roof);box(roof,0,4.1,0,81,.25,22.8,'#788489');for(let x=-40;x<40;x+=1.7)box(roof,x,3.8,0,.19,.5,22.3,'#a9b6ba');for(const z of [-8,0,8])box(roof,0,3.64,z,79,.045,.15,'#d3f1f7',{emissive:'#b4e7f2',emissiveIntensity:1.3});roof.visible=false;
for(let i=0;i<68;i++){const upper=i<44;person(upper?levelUpper:levelLower,(rnd()-.5)*70,upper?0:.45,(rnd()-.5)*(upper?17:13),i);}persons.forEach(p=>p.obj.visible=state.people);
for(const [i,x,z] of [[0,-29,7],[1,-8,-7],[2,13,7],[3,32,-7]]){const m=box(levelUpper,x,3.4,z,.7,.25,.3,'#e2e8e8');register(m,{kind:'camera',index:i,id:`CAM-0${i+1}`});if(state.view==='security')label([x,10,z],()=>`<em>◉</em>CAM-0${i+1}`,()=>cameraView(i));}
evacGroup=new THREE.Group();levelUpper.add(evacGroup);for(const signX of [-1,1])for(let i=0;i<7;i++){const arr=new THREE.Mesh(new THREE.ConeGeometry(.42,1,3),mat('#71efac',{emissive:'#27db89',emissiveIntensity:.7}));arr.rotation.z=signX<0?Math.PI/2:-Math.PI/2;arr.position.set(signX*(8+i*3.5),.1,7);evacGroup.add(arr);}const alertPlane=box(evacGroup,0,2,0,81,4,22,'#f03147',{transparent:true,opacity:.13,depthWrite:false});const beacon=ball(evacGroup,12,3.2,-5,.5,'#ff294c',{emissive:'#ff1233',emissiveIntensity:3});label([12,10,-5],()=>'<em>⚠</em> FAS-01',()=>selectInfo({kind:'device',id:'FAS-01',type:'FAS'}),'alert').alert=true;evacGroup.visible=state.alarm;applyFloors();}
function applyFloors(){if(stationControls){stationControls.setLevel(state.level,state.explode);const b=stationControls.visibleBounds(),l=modelSceneEntry(activeStation.code)?.labelObject;if(l){const c=b.getCenter(new THREE.Vector3());l.pos.set(c.x,b.max.y+.3,c.z);}return;}if(!levelUpper)return;levelUpper.visible=state.level!=='lower';levelLower.visible=state.level!=='upper';levelUpper.position.y=state.explode?15:6;if(roof)roof.visible=walk;}
function buildEquipment(){floor(root,0,0,0,40,29);wall(root,0,0,-14.5,40,6,.3);wall(root,-20,0,0,.3,6,29);wall(root,20,0,0,.3,4,29);wall(root,7,0,-5,.2,4,18);wall(root,7,0,11,.2,4,7);wall(root,13.5,0,2,13,4,.2);
for(let row=0;row<3;row++)for(let j=0;j<6;j++){const x=-15+j*3.1,z=-8+row*7;const rack=new THREE.Group();rack.position.set(x,0,z);root.add(rack);const body=box(rack,0,2,0,2.4,4,2.5,'#b8c6ce',{metalness:.65});box(rack,0,2,1.28,2.08,3.7,.08,'#273d51',{metalness:.5});for(let k=0;k<12;k++){box(rack,0,.4+k*.28,1.34,1.85,.04,.025,'#7692a2');box(rack,.7,.49+k*.28,1.35,.08,.06,.025,k%4===0?'#68b3ff':'#8adcad',{emissive:'#61cba8',emissiveIntensity:.7});}register(body,{kind:'device',id:`RACK-${String(row*6+j+1).padStart(2,'0')}`,type:'UPS'});racks.push(body);}
for(let x=11;x<=17;x+=3){const ups=box(root,x,1.3,-9,2.4,2.6,2,'#dde1e2');register(ups,{kind:'device',id:'UPS-'+x,type:'UPS'});box(root,x,1.8,-7.98,1.5,.6,.02,'#243f50');}for(let x=11;x<=17;x+=3){box(root,x,.85,7,2.5,.16,2,'#6a767a');box(root,x,1.3,6.5,1.4,.85,.1,'#142c42',{emissive:'#1f6d92',emissiveIntensity:.4});cyl(root,x,.43,8.5,.5,.7,'#273741');}
for(const z of [-12,12])path(root,[[-18,.18,z],[4,.18,z],[6,.18,z],[18,.18,z]],'#2ac7ec',.1);for(const x of [-18,5,18])path(root,[[x,.18,-12],[x,.18,12]],'#2ac7ec',.1);for(let row=0;row<3;row++)path(root,[[-18,.22,-8+row*7],[-18,4.8,-8+row*7],[1,4.8,-8+row*7]],'#5fa8c6',.05);sign(root,0,.1,15,'5G · SALA TÉCNICA / DATA CENTER',22,1.2);label([-8,5,0],()=>`<em>◈</em> RACK-08 · ${state.power?'ONLINE':'OFFLINE'}`,()=>selectInfo({kind:'device',id:'RACK-08',type:'UPS'}));}
let railTrain;
function buildRailway(){const track=new THREE.Group();root.add(track);box(track,0,9,0,270,.8,12,'#5b6c7c');for(const z of [-3,3]){for(const zz of [-.8,.8])box(track,0,9.5,z+zz,270,.13,.12,'#a2c2d4',{metalness:.8});for(let x=-135;x<135;x+=1.4)box(track,x,9.42,z,.24,.13,2.8,'#3b4d5b');}
for(let x=-130;x<135;x+=13){box(track,x,3.5,0,1.8,11,2.7,'#4f606e');for(const z of [-5.5,5.5]){box(track,x,12.6,z,.14,7,.14,'#809cae');box(track,x,16,z/2,.14,.12,5.5,'#799cae');}}
for(const z of [-3,3]){straight(track,[[-135,15.6,z],[135,15.6,z]],'#7498b7',.75);path(track,[[-135,9.9,z],[135,9.9,z]],'#427abb',.055);}for(const z of [-6,6]){box(track,0,10.4,z,270,.06,.06,'#94bcd0');box(track,0,10.8,z,270,.04,.04,'#7694a8');}
railTrain=makeTrain(root,-22,9.5,-3,6);makeTrain(root,65,9.5,3,5);floor(root,75,9,0,45,20);for(const x of [59,66,73,80,87])for(const z of [-9,9])box(root,x,13,z,.4,8,.4,'#8095a3');box(root,75,17,0,45,.4,23,'#53768b',{transparent:state.wire,opacity:state.wire?.25:1});wall(root,75,9,-13,46,13,.4);for(let x=54;x<98;x+=3)for(let y=11;y<21;y+=2)box(root,x,y,-12.7,1.8,1.3,.06,'#779d97',{emissive:'#457d7c',emissiveIntensity:.4});
label([75,24,0],()=>stationName(0),()=>setView('station'));label([-5,15,-3],()=>'<em>▰</em> G102 · '+(state.paused?'0':'72')+' km/h',()=>selectInfo({kind:'train',id:'G102'}));}


async function buildTrackingStation(targetRoot,view,code){
 $('#app').dataset.stationModel='loading';toast('Cargando modelo IFC '+code+'…');
 await urbanLoad;if(root!==targetRoot||state.view!==view||activeStation.code!==code)return;
 if(!urbanAssets){$('#app').dataset.stationModel='error';toast('No se pudo cargar el modelo de '+code);return;}
 const modelScene=buildUrbanMap(targetRoot,urbanAssets,label,selectInfo,openProgressActions,false,false,code);urbanScene=modelScene;
 try{
  const bounds=await modelScene.ensureIfcSection(code);
  if(root!==targetRoot||urbanScene!==modelScene||state.view!==view||activeStation.code!==code)return;
  modelScene.isolateSection(code);stationModelBounds=bounds.clone();stationSceneReady=true;if(stationViews.has(view)){stationControls=createStationModelControls(targetRoot,modelScene.sectionDefinitions.get(code),code,bounds);modelScene.pickProgressElement=stationControls.pick;applyFloors();stationControls.setAlarm(state.alarm);}
  $('#app').dataset.stationModel=code;$('#aerialCredit').hidden=true;
  if(view==='railway'||view==='maintenance')buildStationTrain(targetRoot,code,bounds);
  fitStationModel(true);renderToolbar();updateBadge();
 }catch(error){if(root!==targetRoot)return;console.error('Station model '+code,error);$('#app').dataset.stationModel='error';$('#app').dataset.stationModelError=error?.message||String(error);toast('Modelo IFC de '+code+' no disponible');}
}
function buildStationTrain(targetRoot,code,bounds){
 const station=urbanAssets.data.stations.find(s=>s.code===code),center=bounds.getCenter(new THREE.Vector3());
 const reference=station?.center?new THREE.Vector3(station.center[0]*.06,0,-station.center[1]*.06):center.clone();
 const paths=urbanAssets.data.route.type==='LineString'?[urbanAssets.data.route.coordinates]:urbanAssets.data.route.coordinates;
 let closest=null;
 for(const path of paths)for(let i=1;i<path.length;i++){
  const a=new THREE.Vector3(path[i-1][0]*.06,0,-path[i-1][1]*.06),b=new THREE.Vector3(path[i][0]*.06,0,-path[i][1]*.06),ab=b.clone().sub(a);
  if(!ab.lengthSq())continue;const t=THREE.MathUtils.clamp(reference.clone().sub(a).dot(ab)/ab.lengthSq(),0,1),p=a.clone().addScaledVector(ab,t),distance=p.distanceToSquared(reference);
  if(!closest||distance<closest.distance)closest={distance,p,direction:ab.normalize()};
 }
 const nativeTrack=urbanAssets.placement.stationTracks?.[code],origin=urbanAssets.placement.gisOrigin;
 const direction=nativeTrack?new THREE.Vector3(nativeTrack.direction[0],0,-nativeTrack.direction[1]):closest?.direction||new THREE.Vector3(0,0,1);
 const base=nativeTrack?new THREE.Vector3((nativeTrack.center[0]-origin[0])*.06,0,-(nativeTrack.center[1]-origin[1])*.06):closest?.p||reference;
 // Track level is read from the station's physical IFC rails where available.
 const entry=modelSceneEntry(code),railBounds=new THREE.Box3();
 entry?.group.traverse(object=>{const parameters=object.userData.progressObject?.parameters,name=parameters?.['Nombre IFC']||object.name;if(object.isMesh&&!['IfcRailing','IfcFurnishingElement'].includes(parameters?.['Clase IFC'])&&!/HANDRAIL|RAILING|SIGN|FUR_/i.test(name)&&/(?:^|[_ :\-])(?:RAIL|RIEL|CARRIL|TRACK)(?:$|[_ :\-])|via ferrovi/i.test(name))railBounds.union(new THREE.Box3().setFromObject(object));});
 const nativeTOR=entry?.levelDefinitions.find(level=>/(?:_|\b)TOR(?:_|\b)/i.test(level.name))||entry?.levelDefinitions.find(level=>/_PL_02\.2(?:_|$)/i.test(level.name));
 base.y=railBounds.isEmpty()?(urbanAssets.placement.streetHeightInScene??.24)+(nativeTOR?(nativeTOR.elevation-entry.streetDatum)*.06:.72):railBounds.max.y;
 const normal=new THREE.Vector3(direction.z,0,-direction.x);base.addScaledVector(normal,.18);
 railTrain=new THREE.Group();targetRoot.add(railTrain);const carLength=1.95,gap=.11,total=6*carLength+5*gap;
 for(let index=0;index<6;index++){const car=createMetroTrainCar(carLength,{kind:'train',id:'G102 / '+String(index+1).padStart(2,'0'),station:code},register,doors);car.position.x=-total/2+carLength/2+index*(carLength+gap);if(index===5)car.rotation.y=Math.PI;railTrain.add(car);}
 railTrain.rotation.y=-Math.atan2(direction.z,direction.x)+Math.PI;railTrain.position.copy(base);
 const trainLabel=label(base.clone().add(new THREE.Vector3(0,1.2,0)).toArray(),()=>'<em>▰</em> G102 · '+(state.paused?'0':'72')+' km/h',()=>selectInfo({kind:'train',id:'G102'}));
 stationRailMotion={base:base.clone(),direction,range:Math.max(5,Math.max(bounds.getSize(new THREE.Vector3()).x,bounds.getSize(new THREE.Vector3()).z)),label:trainLabel};
}
function modelSceneEntry(code){return urbanScene?.sectionDefinitions.get(code);}

const poses={network:[[75,490,220],[75,0,0]],networkL1:[[112,245,250],[62,2,0]],events:[[105,250,270],[45,0,0]],traffic:[[120,240,250],[45,0,0]],dispatch:[[70,150,170],[35,0,0]],station:[[78,68,84],[0,3,0]],security:[[62,56,68],[0,4,0]],evacuation:[[45,42,56],[0,4,0]],platform:[[30,17,28],[0,1,0]],equipment:[[38,37,44],[0,0,0]],railway:[[-76,51,94],[8,8,0]],maintenance:[[-36,31,53],[15,9,0]]};
function go(pos,target,instant=false){if(povMode)setPovMode(false,false);if(state.view!=='indoor')$('#app').classList.remove('panorama');walk=false;controls.enabled=true;controls.maxPolarAngle=Math.PI*.49;controls.minDistance=.8;controls.maxDistance=isUrban()?6000:650;camera.up.set(0,1,0);if(instant){camera.position.fromArray(pos);controls.target.fromArray(target);controls.update();tween=null;}else{tween={start:performance.now(),duration:1100,from:camera.position.clone(),to:new THREE.Vector3(...pos),a:controls.target.clone(),b:new THREE.Vector3(...target)};}}
function home(){stopTrainCamera();if(hasRealStation()){fitStationModel();return;}if(isUrban()){closeRenderCompare();setPovMode(false,false);activeIfcFocus=null;applyIfcFocus(urbanScene,null);fitUrban();renderToolbar();return;}state.tour=false;following=false;$('#app').classList.toggle('panorama',state.view==='indoor');if(state.view==='indoor'){enterWalk();return;}const isNetwork=['network','events','traffic','dispatch'].includes(state.view),p=isNetwork&&state.line===0?poses.networkL1:(poses[state.view]||poses.station);go(...p);if(roof)roof.visible=false;renderToolbar();}
function setView(v){if(v==='urban'&&!urbanAssets){toast('Cargando Modelos BIM Integrados…');urbanLoad.then(()=>{if(urbanAssets)setView('urban');else toast('No se pudieron cargar los Modelos BIM Integrados. La simulación sigue disponible.');});return;}setPovMode(false,false);activeIfcFocus=null;state.view=v;state.panels=false;updatePanelToggle();controls.enableDamping=!(isUrban()||trackingViews.has(v));$('#bimHeaderLink')?.toggleAttribute('hidden',isUrban());$('#app').classList.toggle('urbanControls',isUrban());$('#povControls').hidden=true;$('#bimLoadStatus').hidden=!isUrban();updateRenderQuality();camera.fov=44;camera.updateProjectionMatrix();state.renderCompare=false;state.renderImage=true;state.tour=false;state.rotate=false;following=false;controls.autoRotate=false;walk=false;state.explode=false;state.level=v==='platform'?'lower':'all';state.heat=v==='traffic';state.alarm=v==='evacuation';state.line=0;state.wire=false;state.doors=false;state.paused=false;state.power=true;state.t=0;clearScene();urbanScene=null;patioOverviewPromise=null;$('#gisLegend').hidden=true;$('#app').classList.toggle('panorama',v==='indoor');canvas.style.background='transparent';sunlight.intensity=['network','events','traffic','dispatch','railway','maintenance'].includes(v)?1.4:2.8;fillLight.intensity=.6;renderer.toneMappingExposure=1.15;
 delete $('#app').dataset.stationModel;if(hasRealStation()){void buildTrackingStation(root,v,activeStation.code);}else if(['network','events','traffic','dispatch','urban'].includes(v))buildNetwork();else if(v==='equipment')buildEquipment();else if(v==='railway'||v==='maintenance')buildRailway();else buildStation();if(hasRealStation()){tween=null;go(...poses.station,true);}else if(v==='indoor')enterWalk();else if(isUrban()){fitUrban();void loadPatioOverview(false);}else go(...(poses[v]||poses.station),true);$('#timeline').hidden=!['events','dispatch','railway','maintenance'].includes(v);renderNav();renderPanels();renderToolbar();updateRenderCompare();updateBadge();updateHint();$('#rotate').classList.remove('active');document.dispatchEvent(new CustomEvent('mockupscenechange',{detail:{view:v}}));}
function enterWalk(index=0){walk=true;tween=null;controls.enabled=false;state.level='upper';state.explode=false;applyFloors();if(roof)roof.visible=true;const ps=[[-32,7.75,7],[0,7.75,8],[30,7.75,-7],[-4,7.75,-8]];camera.position.fromArray(ps[index%4]);walkYaw=[-Math.PI/2,Math.PI,Math.PI/2,0][index%4];walkPitch=-.035;camera.rotation.order='YXZ';camera.rotation.set(walkPitch,walkYaw,0);$('#app').classList.add('panorama');}
function cameraView(i){if(stationControls){state.tour=false;following=false;stationControls.activateCamera(i);if(!stationCameraLabels.length){stationCameraLabels=Array.from({length:4},(_,index)=>{const l=label(stationControls.cameraPose(index).position.toArray(),()=>`◉ CAM-0${index+1}`,()=>cameraView(index),'cameraSpot');return l;});}updateCameraSpots();openCCTV(i);return;}if(!levelUpper){setView('security')}state.tour=false;enterWalk(i);if(state.view!=='indoor'){$('#app').classList.remove('panorama');}toast(`CAM-0${i+1} · ${state.lang==='en'?'Simulated view':'Vista simulada'}`);}
async function action(k){if(k==='returnFromIsolation'){returnFromIsolation();return;}if(k==='restoreContext'){restoreBimContext();applyIfcFocus(urbanScene,null);renderToolbar();return;}if(['patioOverview','fullSeismic','renderSpot','urban','schematic'].includes(k)||ifcToolSections[k])restoreBimContext();if(k==='renderSpot'){await openRenderSpot();return;}if(k==='patioOverview'){closeRenderCompare();activeIfcFocus=null;applyIfcFocus(urbanScene,null);await loadPatioOverview(true);renderToolbar();return;}if(ifcToolSections[k]&&urbanScene?.ensureIfcSection){closeRenderCompare();await loadIfcSection(ifcToolSections[k]);renderToolbar();return;}if(k==='pov'){setPovMode(!povMode);return;}if(k==='volumes'){state.volumes=!state.volumes;if(urbanScene)urbanScene.volumes.visible=state.volumes;renderToolbar();return;}if(k==='urban'||k==='schematic'){setView(k==='urban'?'urban':'network');return;}if(k==='seismic'){state.seismic=!state.seismic;if(urbanScene)urbanScene.seismic.visible=state.seismic;renderToolbar();renderMapLegend();return;}if(k==='fullSeismic'){closeRenderCompare();activeIfcFocus=null;applyIfcFocus(urbanScene,null);fitUrban();void loadPatioOverview(false);renderToolbar();return;}if(k==='lineOne'||k==='futureLines'){state.line=k==='lineOne'?0:(state.line===-1?0:-1);applyLineFilter();renderPanels();updateBadge();home();}else if(k==='all'){state.line=-1;applyLineFilter()}else if(k==='labels'){state.labels=!state.labels;applyLineFilter()}else if(k==='aerial'){state.aerial=!state.aerial;aerialController?.setVisible(state.aerial);$('#aerialCredit').hidden=!state.aerial}else if(k==='heat'){state.heat=!state.heat;if(heatGroup)heatGroup.visible=state.heat}else if(k==='home'||k==='reset'){home()}else if(k==='floorAll'||k==='floorUpper'||k==='floorLower'||k==='floorBase'||k==='floorHigh'||k==='floorRoof'){walk=false;controls.enabled=true;state.level={floorAll:'all',floorUpper:'upper',floorLower:'lower',floorBase:'base',floorHigh:'high',floorRoof:'roof'}[k];applyFloors();if(roof)roof.visible=false;home()}else if(k==='explode'){state.explode=!state.explode;state.level='all';walk=false;controls.enabled=true;applyFloors();if(stationControls){stopTrainCamera();fitStationModel();}else go([88,78,92],[0,7,0])}else if(k==='people'){state.people=!state.people;persons.forEach(p=>p.obj.visible=state.people)}else if(k==='tour'){state.tour=!state.tour;flyTime=0;if(state.tour){if(stationControls){walk=false;controls.enabled=true;following=false;tween=null;}else enterWalk();toast(state.lang==='en'?'Automatic tour started':'Recorrido automático iniciado')}else{home()}}else if(k==='exit'){setView('station')}else if(k==='alarm'){state.alarm=!state.alarm;if(evacGroup)evacGroup.visible=state.alarm;stationControls?.setAlarm(state.alarm);renderPanels();toast(state.alarm?(state.lang==='en'?'Simulated alarm · Evacuation routes activated':'Alarma simulada · Rutas de evacuación activadas'):tr('normal'))}else if(k==='ack'){state.alarm=false;if(evacGroup)evacGroup.visible=false;stationControls?.setAlarm(false);renderPanels();toast(state.lang==='en'?'Alarm acknowledged':'Alarma reconocida')}else if(k==='doors'){state.doors=!state.doors;toast(tr('doors')+' · '+tr(state.doors?'opened':'closed'))}else if(k==='power'){state.power=!state.power;renderPanels();toast('UPS · '+(state.power?'ONLINE':'OFFLINE'))}else if(k==='wire'){state.wire=!state.wire;root.traverse(o=>{if(o.isMesh&&o.visible&&o.material?.isMeshStandardMaterial){if(!o.userData.originalMaterial)o.userData.originalMaterial=o.material;if(state.wire){o.material=o.userData.originalMaterial.clone();o.material.transparent=true;o.material.opacity=.24;o.material.depthWrite=false;}else{if(o.material!==o.userData.originalMaterial)o.material.dispose();o.material=o.userData.originalMaterial;}}})}else if(k==='follow'){following=!following;if(following){walk=false;controls.enabled=true;state.tour=false;tween=null;}}else if(k==='pause'||k==='play'){state.paused=k==='pause';$('#playTimeline').textContent=state.paused?'▶':'Ⅱ'}renderToolbar();}
let selectedInfo=null;
function selectInfo(info){selectedInfo=info;const el=$('#selection');el.hidden=false;const st=info.kind==='station',train=info.kind==='train',cam=info.kind==='camera';el.innerHTML=`<button class="close" aria-label="Cerrar">×</button><h3>${st?info.name:info.id}</h3><dl><dt>${tr('status')}</dt><dd>${state.alarm&&info.type==='FAS'?'ALARM':tr('normal')}</dd><dt>${st?tr('networkGroup'):tr('device')}</dt><dd>${st?networkLines[info.line].name:train?(['network','events','traffic','dispatch'].includes(state.view)?'Tren simulado · 1 vagón':'Tren simulado · 6 coches'):cam?'CCTV':info.type}</dd><dt>${st?tr('riders'):train?tr('speed'):tr('temperature')}</dt><dd>${st?'4,462':train?(state.paused?'0':'72')+' km/h':'24.6 °C'}</dd><dt>${tr('location')}</dt><dd>${st?(info.geographic?'Modelos BIM Integrados · EPSG:6247':info.line===0?'Base catastral WGS 84 · geometría SHP':'Base catastral WGS 84 · corredor de referencia'):activeStation.name}</dd></dl><button class="action">${st?tr('enter'):cam?tr('camera'):train?tr('follow'):info.type==='PSD'?tr('doors'):info.type==='FAS'?tr('ack'):tr('inspect')}</button>`;el.querySelector('.close').onclick=()=>el.hidden=true;el.querySelector('.action').onclick=()=>{el.hidden=true;if(st){activeStation=info;setView('station');}else if(cam)openCCTV(info.index);else if(train){if(!['railway','maintenance'].includes(state.view))setView('railway');following=true;renderToolbar();}else if(info.type==='PSD')action('doors');else if(info.type==='FAS')action('ack');else{showDevice(info)}};}
function showDevice(info){const el=$('#modalContent');el.innerHTML=`<h2>${info.id}</h2><p>${tr('simulation')}</p><table><tr><td>${tr('device')}</td><td>${info.type}</td></tr><tr><td>${tr('status')}</td><td>${tr('normal')}</td></tr><tr><td>${tr('voltage')}</td><td>${state.power?'220':'0'} V</td></tr><tr><td>${tr('temperature')}</td><td>24.6 °C</td></tr><tr><td>${tr('humidity')}</td><td>45 %</td></tr><tr><td>${tr('location')}</td><td>B1 · ${stationName(0)}</td></tr></table>`;$('#modal').showModal();}
const povInputs=new Set(),povVelocity=new THREE.Vector3(),povForward=new THREE.Vector3(0,0,-1),povRight=new THREE.Vector3(),povDesired=new THREE.Vector3(),povEuler=new THREE.Euler(0,0,0,'YXZ');
const povStickValues={move:{x:0,y:0},look:{x:0,y:0}};
function resetPovSticks(){for(const value of Object.values(povStickValues)){value.x=0;value.y=0;}$$('[data-pov-stick]').forEach(stick=>{stick.style.setProperty('--stick-x','0px');stick.style.setProperty('--stick-y','0px');stick.classList.remove('pressed')});delete $('#app').dataset.povStick;}
function updatePovStick(stick,event){const pad=stick.closest('.povPad'),rect=pad.getBoundingClientRect(),radius=Math.max(24,Math.min(rect.width,rect.height)*.34);let x=(event.clientX-(rect.left+rect.width/2))/radius,y=(event.clientY-(rect.top+rect.height/2))/radius;const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}const value=povStickValues[stick.dataset.povStick];value.x=x;value.y=y;stick.style.setProperty('--stick-x',`${x*16}px`);stick.style.setProperty('--stick-y',`${y*16}px`);$('#app').dataset.povStick=`${stick.dataset.povStick}:${x.toFixed(2)},${y.toFixed(2)}`;$('#app').dataset.lastPovStick=$('#app').dataset.povStick;}
function updatePovUi(){const controlsEl=$('#povControls');if(!controlsEl)return;const en=state.lang==='en';const captions={move:en?'Movement joystick':'Joystick de movimiento',height:en?'Height':'Altura',look:en?'View joystick':'Joystick de mirada',pivot:povMode?(en?'Pivot centered in POV':'Pivote centrado en el POV'):(en?'Drag a joystick to enter POV':'Arrastra un joystick para entrar al POV')};$$('[data-pov-caption]').forEach(el=>el.textContent=captions[el.dataset.povCaption]||'');const names={forward:en?'Move forward':'Avanzar',backward:en?'Move backward':'Retroceder',strafeLeft:en?'Move left':'Mover a la izquierda',strafeRight:en?'Move right':'Mover a la derecha',ascend:en?'Move up':'Subir',descend:en?'Move down':'Bajar',turnLeft:en?'Turn left':'Girar a la izquierda',turnRight:en?'Turn right':'Girar a la derecha',lookUp:en?'Look up':'Mirar arriba',lookDown:en?'Look down':'Mirar abajo'};$$('[data-pov-action]').forEach(button=>{button.title=names[button.dataset.povAction];button.setAttribute('aria-label',names[button.dataset.povAction])});$$('[data-pov-stick]').forEach(stick=>{const isMove=stick.dataset.povStick==='move';stick.title=en?(isMove?'Drag to move':'Drag to look'):(isMove?'Arrastra para desplazarte':'Arrastra para mirar');stick.setAttribute('aria-label',stick.title)});$('#povExit').textContent=povMode?(en?'Exit POV':'Salir de POV'):(en?'Activate POV':'Activar POV');}
function syncPovTarget(){povEuler.set(povPitch,povYaw,0,'YXZ');camera.rotation.order='YXZ';camera.rotation.set(povPitch,povYaw,0,'YXZ');povForward.set(0,0,-1).applyEuler(povEuler).normalize();controls.target.copy(camera.position).addScaledVector(povForward,povPivotDistance);}
function updateRenderQuality(){renderer.setPixelRatio(Math.min(devicePixelRatio,povMode?1:isUrban()?1.2:1.6));renderer.setSize(innerWidth,innerHeight);}
function setPovMode(active,rerender=true){active=Boolean(active&&(isUrban()||stationControls||walk));povMode=active;povInputs.clear();resetPovSticks();povVelocity.set(0,0,0);if(active){walk=false;state.tour=false;tween=null;const direction=controls.target.clone().sub(camera.position),distance=direction.length();if(distance<1e-5)direction.set(0,0,-1);else direction.normalize();povPivotDistance=THREE.MathUtils.clamp(distance||8,2,18);povPitch=Math.asin(THREE.MathUtils.clamp(direction.y,-1,1));povYaw=Math.atan2(-direction.x,-direction.z);controls.enabled=false;syncPovTarget();}else{controls.enabled=true;}updateRenderQuality();$('#app').classList.toggle('povMode',active);$('#povControls').hidden=!active;$('#povReticle').hidden=!active;updatePovUi();updateHint();if(rerender)renderToolbar();}
function movePovCamera(dt){const pressed=name=>povInputs.has(name),analogMove=povStickValues.move,analogLook=povStickValues.look;const turn=((pressed('turnRight')||keys.has('arrowright'))?1:0)-((pressed('turnLeft')||keys.has('arrowleft'))?1:0)+analogLook.x,tilt=((pressed('lookUp')||keys.has('arrowup'))?1:0)-((pressed('lookDown')||keys.has('arrowdown'))?1:0)-analogLook.y;povYaw-=turn*dt*1.18;povPitch=THREE.MathUtils.clamp(povPitch+tilt*dt*.92,-1.42,1.42);syncPovTarget();povRight.crossVectors(povForward,camera.up).normalize();povDesired.set(0,0,0);povDesired.addScaledVector(povForward,((pressed('forward')||keys.has('w'))?1:0)-((pressed('backward')||keys.has('s'))?1:0)-analogMove.y);povDesired.addScaledVector(povRight,((pressed('strafeRight')||keys.has('d'))?1:0)-((pressed('strafeLeft')||keys.has('a'))?1:0)+analogMove.x);povDesired.y+=((pressed('ascend')||keys.has('e'))?1:0)-((pressed('descend')||keys.has('q'))?1:0);const speed=THREE.MathUtils.clamp(povPivotDistance*.32,1.4,7),magnitude=Math.min(1,povDesired.length());if(povDesired.lengthSq())povDesired.normalize().multiplyScalar(speed*magnitude);povVelocity.lerp(povDesired,1-Math.exp(-7*dt));camera.position.addScaledVector(povVelocity,dt);camera.position.y=Math.max(.15,camera.position.y);syncPovTarget();}
$$('[data-pov-action]').forEach(button=>{const actionName=button.dataset.povAction;const release=()=>{povInputs.delete(actionName);button.classList.remove('pressed')};button.addEventListener('pointerdown',event=>{event.preventDefault();if(!povMode)setPovMode(true);povInputs.add(actionName);button.classList.add('pressed');button.setPointerCapture?.(event.pointerId)});button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);});
$$('[data-pov-stick]').forEach(stick=>{const release=()=>{const value=povStickValues[stick.dataset.povStick];value.x=0;value.y=0;stick.style.setProperty('--stick-x','0px');stick.style.setProperty('--stick-y','0px');stick.classList.remove('pressed');delete $('#app').dataset.povStick;};stick.addEventListener('pointerdown',event=>{event.preventDefault();if(!povMode)setPovMode(true);stick.classList.add('pressed');stick.setPointerCapture?.(event.pointerId);updatePovStick(stick,event)});stick.addEventListener('pointermove',event=>{if(stick.hasPointerCapture?.(event.pointerId))updatePovStick(stick,event)});stick.addEventListener('pointerup',release);stick.addEventListener('pointercancel',release);stick.addEventListener('lostpointercapture',release);});
$('#povExit').onclick=()=>setPovMode(!povMode);
document.addEventListener('pointerdown',event=>{$$('.bimModelMenu[open],.bimContextMenu[open]').forEach(menu=>{if(!menu.contains(event.target))menu.removeAttribute('open')})});
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let pointerDown=null;
function visibleInScene(object){for(let current=object;current;current=current.parent)if(!current.visible)return false;return true;}
function progressTargetAt(event){
 const rect=canvas.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);
 const elementTarget=urbanScene?.pickProgressElement?.(raycaster);if(isolatedBimSection)return elementTarget||null;if(elementTarget)return elementTarget;
 const pool=[...pickables,...(urbanScene?.progressPickables||[])],hit=raycaster.intersectObjects(pool,false).find(result=>visibleInScene(result.object));if(!hit)return null;
 const descriptor=hit.object.userData.progressObject||(hit.object.userData.info?progressObjectFromInfo(hit.object.userData.info):null);return descriptor?{...descriptor,mesh:hit.object}:null;
}
let isolatedBimSection=null,isolatedReturnView=null;
function canRegisterIsolatedObject(target){return Boolean(isolatedBimSection&&target?.section===isolatedBimSection&&target.kind!=='Modelo IFC'&&target.mesh);}
function captureIsolationView(){return {position:camera.position.clone(),target:controls.target.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov,zoom:camera.zoom,focus:activeIfcFocus};}
function returnFromIsolation(){const saved=isolatedReturnView;if(!saved)return;restoreBimContext();activeIfcFocus=saved.focus;applyIfcFocus(urbanScene,saved.focus);tween=null;setPovMode(false,false);camera.position.copy(saved.position);controls.target.copy(saved.target);camera.quaternion.copy(saved.quaternion);camera.fov=saved.fov;camera.zoom=saved.zoom;camera.updateProjectionMatrix();controls.update();isolatedReturnView=null;clearProgressHighlight();renderToolbar();}
function restoreBimContext(){urbanScene?.isolateSection(null);isolatedBimSection=null;isolatedReturnView=null;hideObjectContextMenu();}
document.addEventListener('bimmodelaction',async event=>{
 const {section,action:requested}=event.detail,activeScene=urbanScene;if(!activeScene)return;
 try{
  toast(`Cargando ${section}…`);await activeScene.ensureIfcSection(section);if(activeScene!==urbanScene)return;
  const entry=activeScene.sectionDefinitions.get(section),target={...entry.progressProxy.userData.progressObject,mesh:entry.progressProxy};
  if(requested==='isolate'){const previous=isolatedReturnView||captureIsolationView();restoreBimContext();isolatedReturnView=previous;await loadIfcSection(section);activeScene.isolateSection(section);isolatedBimSection=section;renderToolbar();}
  else if(requested==='register')openObjectRegister(target);
  else openObjectConsult(target);
 }catch(error){toast('No se pudo cargar el modelo solicitado. Intenta nuevamente.');console.error(error);}
});
let progressHighlight=null;
function clearProgressHighlight(){if(progressHighlight){scene.remove(progressHighlight);progressHighlight.geometry?.dispose?.();progressHighlight.material?.dispose?.();progressHighlight=null;}}
function highlightProgressTarget(target){clearProgressHighlight();if(!target?.mesh)return;const bounds=new THREE.Box3().setFromObject(target.mesh,true);if(bounds.isEmpty())return;progressHighlight=new THREE.Box3Helper(bounds,0xf4c542);progressHighlight.material.depthTest=false;progressHighlight.renderOrder=999;scene.add(progressHighlight);}
function hideObjectContextMenu(preserveHighlight=false){const menu=$('#objectContextMenu');if(menu)menu.hidden=true;if(!preserveHighlight)clearProgressHighlight();}
function showObjectContextMenu(event,target){
 selectedProgressTarget=target;highlightProgressTarget(target);const menu=$('#objectContextMenu');$('#objectRegister').hidden=!canRegisterIsolatedObject(target);$('#objectContextTitle').textContent=target.title;menu.hidden=false;
 const width=230,height=132;menu.style.left=`${Math.max(8,Math.min(innerWidth-width-8,event.clientX))}px`;menu.style.top=`${Math.max(8,Math.min(innerHeight-height-8,event.clientY))}px`;
}
function openProgressActions(target,event){const rect=event?.currentTarget?.getBoundingClientRect?.();showObjectContextMenu({clientX:event?.clientX||rect?.right||innerWidth/2,clientY:event?.clientY||rect?.top||innerHeight/2},target);}
let lastProgressPickAt=0;
function openProgressAtEvent(event){const target=progressTargetAt(event);if(target){showObjectContextMenu(event,target);lastProgressPickAt=performance.now();return true;}hideObjectContextMenu();return false;}
function modalOpen(){const modal=$('#modal');if(!modal.open)modal.showModal();}
function parameterRows(target){return Object.entries(target.parameters||{}).filter(([,value])=>value!==''&&value!=null).map(([key,value])=>`<tr><th>${safe(key)}</th><td>${safe(value)}</td></tr>`).join('')||'<tr><td colspan="2">Sin parámetros descriptivos.</td></tr>';}
function openObjectConsult(target=selectedProgressTarget){
 if(!target)return;selectedProgressTarget=target;hideObjectContextMenu(true);const records=recordsForObject(objectProgressRecords,target.id),latest=records[0];
 const history=records.length?`<div class="objectHistory">${records.map(record=>`<article><strong>${safe(record.progress)} %</strong><span><b>${safe(record.userName)}</b><small>${safe(new Date(record.date+'T12:00:00').toLocaleDateString('es-CO'))}</small></span></article>`).join('')}</div>`:'<p class="executionEmpty">Este objeto aún no tiene registros de avance.</p>';
 $('#modalContent').innerHTML=`<div class="objectDialogHead"><span>Consultar objeto</span><h2>${safe(target.title)}</h2><p>${safe(target.kind)} · ${safe(target.section)}</p></div><div class="objectConsultGrid"><section><h3>Parámetros del objeto</h3><table class="objectParameterTable"><tbody>${parameterRows(target)}</tbody></table></section><section><h3>Control de ejecución</h3><div class="objectProgressGauge ${latest?'':'empty'}" style="--progress:${(latest?.progress||0)*3.6}deg"><span><b>${safe(latest?.progress??'—')}</b><small>${latest?'%':'Sin dato'}</small></span></div><h3>Historial · ${records.length}</h3>${history}</section></div><p class="storageNotice">Los registros de esta versión se conservan localmente en este navegador. No modifican los archivos IFC ni los datos Primavera P6.</p><div class="formActions">${canRegisterIsolatedObject(target)?'<button id="consultRegister">Registrar avance</button>':''}</div>`;
 if($('#consultRegister'))$('#consultRegister').onclick=()=>openObjectRegister(target);
 if(target.kind==='Modelo IFC'&&urbanScene?.sectionDefinitions.has(target.section)){
  const vitalKeys=['Sección BIM','Instancias IFC','Ancho aproximado','Largo aproximado','Altura aproximada'];
  const vital=Object.fromEntries(Object.entries(target.parameters||{}).filter(([key])=>vitalKeys.includes(key)));
  const technical=Object.fromEntries(Object.entries(target.parameters||{}).filter(([key])=>!vitalKeys.includes(key)));
  $('#modalContent').innerHTML=`<div class="objectDialogHead"><span>Consultar modelo</span><h2>${safe(target.title)}</h2><p>Selecciona Vista aislada para consultar y registrar elementos individuales.</p></div><table class="objectParameterTable"><tbody>${parameterRows({parameters:vital})}</tbody></table><details class="bimModelMetadata"><summary>Archivos fuente y datos técnicos</summary><table class="objectParameterTable"><tbody>${parameterRows({parameters:technical})}</tbody></table></details><div class="formActions"></div>`;
  const isolateButton=document.createElement('button');isolateButton.id='consultIsolate';isolateButton.textContent='Vista aislada';
  isolateButton.onclick=()=>{$('#modal').close();document.dispatchEvent(new CustomEvent('bimmodelaction',{detail:{section:target.section,action:'isolate'}}));};
  $('#modalContent .formActions').append(isolateButton);
 }
 modalOpen();
}
function bogotaToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function openObjectRegister(target=selectedProgressTarget){
 if(!canRegisterIsolatedObject(target))return;selectedProgressTarget=target;hideObjectContextMenu(true);
 $('#modalContent').innerHTML=`<div class="objectDialogHead"><span>Registrar avance</span><h2>${safe(target.title)}</h2><p>${safe(target.kind)} · ${safe(target.section)}</p></div><form id="objectProgressForm" class="objectProgressForm"><label>Nombre de usuario<input name="userName" required maxlength="100" autocomplete="name" placeholder="Nombre de quien registra"></label><label>Fecha<input name="date" type="date" required value="${bogotaToday()}"></label><label>Porcentaje de avance<div class="progressInput"><input name="progress" type="number" required min="0" max="100" step="0.01" inputmode="decimal"><span>%</span></div></label><p id="objectFormError" class="formError" role="alert"></p><p class="storageNotice">El nuevo registro quedará asociado a este objeto y actualizará inmediatamente los tableros de control.</p><div class="formActions"><button type="button" id="registerCancel">Cancelar</button><button type="submit">Guardar registro</button></div></form>`;
 const form=$('#objectProgressForm');$('#registerCancel').onclick=()=>openObjectConsult(target);form.onsubmit=event=>{event.preventDefault();const data=new FormData(form);try{const result=appendProgressRecord(localStorage,{objectId:target.id,objectTitle:target.title,kind:target.kind,section:target.section,userName:data.get('userName'),date:data.get('date'),progress:data.get('progress')});objectProgressRecords=result.records;renderPanels();window.dispatchEvent(new CustomEvent('objectprogresschange',{detail:{record:result.record,summary:summarizeProgress(result.records)}}));toast(`Avance de ${result.record.progress} % registrado`);openObjectConsult(target);}catch(error){$('#objectFormError').textContent=error?.message||'No fue posible guardar el registro.';}};modalOpen();setTimeout(()=>form.elements.userName.focus(),0);
}
canvas.addEventListener('contextmenu',event=>{event.preventDefault();if(performance.now()-lastProgressPickAt>250)openProgressAtEvent(event);});
canvas.addEventListener('dblclick',event=>{if(event.button!==0)return;event.preventDefault();openProgressAtEvent(event);});
$('#objectConsult').onclick=()=>openObjectConsult();$('#objectRegister').onclick=()=>openObjectRegister();
document.addEventListener('pointerdown',event=>{const menu=$('#objectContextMenu');if(!menu.hidden&&!menu.contains(event.target)&&event.button!==2)hideObjectContextMenu()});
window.addEventListener('storage',event=>{if(event.key===OBJECT_PROGRESS_STORAGE_KEY){objectProgressRecords=loadProgressRecords();renderPanels();}});
$('#modal').addEventListener('close',clearProgressHighlight);
canvas.addEventListener('pointerdown',e=>{pointerDown={x:e.clientX,y:e.clientY,button:e.button};if(walk||povMode){walkDrag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}});canvas.addEventListener('pointermove',e=>{if((walk||povMode)&&walkDrag){const dx=e.clientX-walkDrag.x,dy=e.clientY-walkDrag.y;if(povMode){povYaw-=dx*.0032;povPitch=THREE.MathUtils.clamp(povPitch-dy*.0032,-1.42,1.42);syncPovTarget();}else{walkYaw-=dx*.004;walkPitch=Math.max(-1.2,Math.min(1.2,walkPitch-dy*.004));state.tour=false;}walkDrag={x:e.clientX,y:e.clientY};}});canvas.addEventListener('pointerup',e=>{walkDrag=null;if(isolatedBimSection&&pointerDown?.button===0&&Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)<5){openProgressAtEvent(e);pointerDown=null;return;}if(isIfcPickGesture(pointerDown,e)){e.preventDefault();openProgressAtEvent(e);pointerDown=null;return;}if(pointerDown&&pointerDown.button===0&&Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)<5){pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(pickables,false).filter(h=>{let o=h.object;while(o){if(!o.visible)return false;o=o.parent}return true});if(hits[0])selectInfo(hits[0].object.userData.info);else $('#selection').hidden=true;}pointerDown=null;});canvas.addEventListener('wheel',e=>{if(walk||povMode){e.preventDefault();if(povMode){syncPovTarget();camera.position.addScaledVector(povForward,-Math.sign(e.deltaY)*1.2);camera.position.y=Math.max(.15,camera.position.y);syncPovTarget();}else{const v=new THREE.Vector3(0,0,-Math.sign(e.deltaY)*-1.3).applyAxisAngle(new THREE.Vector3(0,1,0),walkYaw);camera.position.add(v);clampWalk();}}},{passive:false});
const keys=new Set();window.addEventListener('keydown',e=>{if(e.key==='Escape')hideObjectContextMenu();if($('#modal').open||['INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;const key=e.key.toLowerCase();if(['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(key)&&(walk||povMode||isUrban())){keys.add(key);e.preventDefault();}if(e.key==='Escape'){if(state.renderCompare)closeRenderCompare();if(povMode)setPovMode(false);else if(walk){setView('station')}$('#selection').hidden=true;}if(e.key===' '){e.preventDefault();action(state.paused?'play':'pause');}if(key==='r')home();});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();povInputs.clear();povVelocity.set(0,0,0);hideObjectContextMenu()});
function clampWalk(){camera.position.x=THREE.MathUtils.clamp(camera.position.x,-39.5,39.5);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-10,10);camera.position.y=7.75;}
function moveUrbanCamera(dt){
 const forward=controls.target.clone().sub(camera.position);forward.y=0;if(forward.lengthSq()<1e-6)forward.set(0,0,-1);else forward.normalize();
 const right=new THREE.Vector3().crossVectors(forward,camera.up).normalize();
 const movement=new THREE.Vector3();
 movement.addScaledVector(forward,(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0));
 movement.addScaledVector(right,(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0));
 movement.y+=(keys.has('e')?1:0)-(keys.has('q')?1:0);
 if(movement.lengthSq()===0)return;
 const speed=THREE.MathUtils.clamp(camera.position.distanceTo(controls.target)*.18,1.8,28);
 movement.normalize().multiplyScalar(dt*speed);
 if(camera.position.y+movement.y<.6)movement.y=.6-camera.position.y;
 camera.position.add(movement);controls.target.add(movement);
}
$$('[data-camera]').forEach(b=>b.onclick=()=>{if(b.dataset.camera==='home'){home();return;}setPovMode(false,false);walk=false;stopTrainCamera();if(roof)roof.visible=false;controls.enabled=true;const target=controls.target.clone();const d=Math.max(camera.position.distanceTo(target),30);let p=b.dataset.camera==='top'?[target.x,.95*d+target.y,target.z+.01]:b.dataset.camera==='front'?[target.x,target.y+d*.16,target.z+d]:[target.x+d,target.y+d*.16,target.z];go(p,target.toArray());});$('#rotate').onclick=()=>{if(walk)home();state.rotate=!state.rotate;controls.autoRotate=state.rotate;$('#rotate').classList.toggle('active',state.rotate)};$('#zoomIn').onclick=()=>{if(walk){camera.position.add(new THREE.Vector3(0,0,-2).applyAxisAngle(new THREE.Vector3(0,1,0),walkYaw));clampWalk()}else camera.position.sub(controls.target).multiplyScalar(.82).add(controls.target)};$('#zoomOut').onclick=()=>{if(walk){camera.position.add(new THREE.Vector3(0,0,2).applyAxisAngle(new THREE.Vector3(0,1,0),walkYaw));clampWalk()}else camera.position.sub(controls.target).multiplyScalar(1.22).add(controls.target)};$('#panelToggle').onclick=()=>{state.panels=!state.panels;$('#app').classList.toggle('panelHidden',!state.panels);updatePanelToggle()};$('#language').onclick=()=>{state.lang=state.lang==='en'?'es':'en';uiTranslate()};$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast(state.lang==='en'?'This browser does not support fullscreen':'Este navegador no permite pantalla completa')}};
$('#renderImageToggle').onclick=()=>{state.renderOpacity=0;updateRenderCompare();};
$('#comparisonEnd').onclick=()=>{state.renderOpacity=1;updateRenderCompare();};
$('#comparisonMode').onchange=e=>{state.comparisonMode=e.target.value;state.renderOpacity=.5;updateRenderCompare();};
$('#progressOverlay img').onerror=()=>toast(state.lang==='en'?'Construction image could not be loaded. Reload to retry.':'No se pudo cargar la imagen de obra. Recarga para reintentar.');
$('#renderOpacity').oninput=e=>{state.renderOpacity=+e.target.value/100;updateRenderCompare();};
$('#renderRefit').onclick=()=>positionRenderSpot();
$('#renderCompareClose').onclick=closeRenderCompare;
$('#playTimeline').onclick=()=>action(state.paused?'play':'pause');$('#timeline input').oninput=e=>{state.t=+e.target.value*1.8;updateTime();};function updateTime(){const sec=Math.floor(state.t%180);$('#timeline span').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');$('#timeline input').value=sec/1.8;}
$('#reference').onclick=()=>{$('#modalContent').innerHTML=`<h2>Integración ferroviaria · Fuente suministrada</h2><img src='./assets/Integracion_Futuras.png' alt='Esquema de seis líneas de Metro y corredores regionales' style='width:100%;height:auto;background:white'><p>Trazados y ubicación de estaciones nuevas referenciales. Códigos no legibles omitidos; no se asignan nombres no documentados.</p><p>${tr('modelNote')}</p>`;$('#modal').showModal();};$('#help').onclick=()=>{$('#modalContent').innerHTML=`<h2>${state.lang==='en'?'Simulation controls':'Controles de la simulación'}</h2><table><tr><td>${state.lang==='en'?'Orbit':'Orbitar'}</td><td>${state.lang==='en'?'Left-button drag / one-finger drag':'Arrastrar con botón izquierdo / un dedo'}</td></tr><tr><td>${state.lang==='en'?'Pan':'Desplazar'}</td><td>${state.lang==='en'?'Right-button drag / two-finger drag':'Botón derecho / dos dedos'}</td></tr><tr><td>Zoom</td><td>${state.lang==='en'?'Scroll / pinch / + −':'Rueda / pellizcar / ＋ −'}</td></tr><tr><td>${state.lang==='en'?'Map movement':'Movimiento en mapa'}</td><td>W S · A D · Q E (${state.lang==='en'?'forward/back · lateral · down/up':'adelante/atrás · lateral · bajar/subir'})</td></tr><tr><td>${state.lang==='en'?'IFC element':'Elemento IFC'}</td><td>${state.lang==='en'?'Right-click or double-click · consult its parameters or register progress':'Clic derecho o doble clic · consultar sus parámetros o registrar avance'}</td></tr><tr><td>${state.lang==='en'?'IFC building':'Edificio IFC'}</td><td>${state.lang==='en'?'Select the ◎ marker · consult the model and open its isolated view':'Seleccionar el marcador ◎ · consultar el modelo y abrir su vista aislada'}</td></tr><tr><td>${tr('indoor')}</td><td>W A S D / ↑ ↓ ← → · ${state.lang==='en'?'Drag to look around':'Arrastra para mirar'}</td></tr><tr><td>${tr('home')}</td><td>R</td></tr><tr><td>${tr('pause')}</td><td>${state.lang==='en'?'Space':'Espacio'}</td></tr><tr><td>${tr('exit')}</td><td>Esc</td></tr></table><p>${tr('modelNote')}</p><p>${state.lang==='en'?'Visual reference: Hightopo · GIS and Digital Twin Solutions for Transportation.':'Referencia visual: Hightopo · GIS and Digital Twin Solutions for Transportation.'}</p>`;$('#modal').showModal();};$('#closeModal').onclick=()=>$('#modal').close();$('#modal').addEventListener('close',()=>{const v=$('#modal video');if(v)v.pause()});$('#modal').addEventListener('click',e=>{if(e.target===$('#modal')){const r=$('#modal').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#modal').close()}});
$('#reference').onclick=()=>{$('#modalContent').innerHTML=`<h2>Integración ferroviaria · Fuentes de referencia</h2><img src='./assets/Integracion_Futuras.png' alt='Esquema de seis líneas de Metro y corredores regionales' style='width:100%;height:auto;background:white'><p>La L1 se sustituyó por el trazado y las estaciones de MapaBaseBogota. Las líneas futuras conservan la estructura funcional del esquema suministrado y se ajustaron al marco territorial de la base catastral.</p><p>${tr('modelNote')}</p>`;$('#modal').showModal();};
function resize(){updateRenderQuality();camera.aspect=innerWidth/innerHeight;if(state.renderCompare)camera.fov=renderE15Fov(camera.aspect);camera.updateProjectionMatrix();cssRenderer.setSize(innerWidth,innerHeight)}window.addEventListener('resize',resize);
const compassNorth=new THREE.Vector3(0,0,-1),compassVector=new THREE.Vector3(),compassQuaternion=new THREE.Quaternion();let lastCompassHeading=null;
function updateSceneCompass(){compassVector.copy(compassNorth).applyQuaternion(compassQuaternion.copy(camera.quaternion).invert());const heading=(Math.atan2(compassVector.x,compassVector.y)*180/Math.PI+360)%360;if(lastCompassHeading===null||Math.abs(heading-lastCompassHeading)>.2){lastCompassHeading=heading;document.dispatchEvent(new CustomEvent('sceneheading',{detail:{degrees:heading}}));}}
const clock=new THREE.Clock();let lastUI=0;const v3=new THREE.Vector3();function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.06);if(!state.paused)state.t+=dt;const time=state.t;
if(tween){let t=Math.min(1,(performance.now()-tween.start)/tween.duration);t=t*t*(3-2*t);camera.position.lerpVectors(tween.from,tween.to,t);controls.target.lerpVectors(tween.a,tween.b,t);if(t===1)tween=null;}
if(walk){if(state.tour){flyTime+=dt;camera.position.set(Math.sin(flyTime*.08-Math.PI/2)*32,7.75,6+Math.sin(flyTime*.2)*1.5);walkYaw=(Math.cos(flyTime*.08-Math.PI/2)>=0?-Math.PI/2:Math.PI/2)+Math.sin(flyTime*.1)*.15;walkPitch=-.035;}else{const mv=new THREE.Vector3((keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),0,(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0));if(mv.lengthSq()>0){mv.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),walkYaw);camera.position.addScaledVector(mv,dt*7);clampWalk();}}camera.rotation.set(walkPitch,walkYaw,0,'YXZ');}else if(povMode){movePovCamera(dt);}else{if(state.renderCompare)camera.lookAt(controls.target);else{if(isUrban())moveUrbanCamera(dt);controls.update();}}
if(stationControls){updateStationSimulation(dt,time);stationControls.update(time);updateCameraSpots();if(state.tour&&!tween){const pose=stationControls.tourPose(time);camera.position.copy(pose.position);controls.target.copy(pose.target);controls.update();}}
aerialController?.update(camera,controls.target);
updateSceneCompass();
animatedTrains.forEach(({obj,curve,phase,reverse,label})=>{const progress=(time*.003+phase)%1,t=reverse?1-progress:progress;obj.position.copy(curve.getPointAt(t));const tangent=curve.getTangentAt(t),trackOffset=reverse?-1.18:1.18;obj.position.x+=tangent.z*trackOffset;obj.position.z-=tangent.x*trackOffset;obj.position.y+=1.05;obj.rotation.y=-Math.atan2(tangent.z,tangent.x)+(reverse?0:Math.PI);if(label)label.pos.set(obj.position.x,obj.position.y+3.35,obj.position.z);});
persons.forEach(p=>{if(!state.people)return;const x=p.x+Math.sin(time*.15+p.phase)*2;p.obj.position.x=state.alarm?Math.sign(p.x)*(8+((Math.abs(p.x)+time*1.2)%28)):x;p.obj.position.z=p.z+Math.cos(time*.12+p.phase)*.8;p.obj.rotation.y=Math.cos(time*.15+p.phase)>0?Math.PI/2:-Math.PI/2;});doors.forEach(d=>d.obj.position.x=THREE.MathUtils.damp(d.obj.position.x,d.base+(state.doors?d.dir*d.range:0),5,dt));
if(railTrain&&['railway','maintenance'].includes(state.view)){
 if(stationRailMotion){railTrain.rotation.y=-Math.atan2(stationRailMotion.direction.z,stationRailMotion.direction.x)+(Math.cos(time*.08)>=0?Math.PI:0);railTrain.position.copy(stationRailMotion.base).addScaledVector(stationRailMotion.direction,Math.sin(time*.08)*stationRailMotion.range);stationRailMotion.label.pos.copy(railTrain.position).add(new THREE.Vector3(0,1.2,0));if(following&&!tween){const target=railTrain.position.clone().add(new THREE.Vector3(0,.7,0));const side=new THREE.Vector3(stationRailMotion.direction.z,0,-stationRailMotion.direction.x);camera.position.lerp(target.clone().addScaledVector(side,9).add(new THREE.Vector3(0,6,0)),.03);controls.target.lerp(target,.03);}}
 else{railTrain.rotation.y=Math.cos(time*.08)>=0?Math.PI:0;railTrain.position.x=-28+Math.sin(time*.08)*48;if(following&&!tween){const x=railTrain.position.x+18;camera.position.lerp(new THREE.Vector3(x-28,29,36),.03);controls.target.lerp(new THREE.Vector3(x,11,-3),.03);}}
}
if(evacGroup&&state.alarm)evacGroup.children.forEach((o,i)=>{if(o.geometry.type==='ConeGeometry')o.position.x+=Math.sin(time*4+i)*dt*.2;});
const bimLabels=[];labels.forEach(l=>{let show=l.filterVisible!==false&&(!isUrban()||state.labels)&&(!isolatedBimSection||l.ifcSection===isolatedBimSection);if(l.cityMinor&&camera.position.distanceTo(controls.target)>300)show=false;if(l.alert)show=state.alarm;if(walk&&l.alert)show=false;v3.copy(l.pos).project(camera);if(v3.z>1||v3.z< -1||Math.abs(v3.x)>1||Math.abs(v3.y)>1)show=false;l.el.style.display=show?'block':'none';if(show){l.el.style.left=(v3.x*.5+.5)*innerWidth+'px';l.el.style.top=((-v3.y*.5+.5)*innerHeight+(l.offsetY||0))+'px';}if(isUrban()&&l.ifcSection)bimLabels.push({el:l.el,section:l.ifcSection,width:l.el.offsetWidth,height:l.el.offsetHeight,x:(v3.x*.5+.5)*innerWidth,y:(-v3.y*.5+.5)*innerHeight+(l.offsetY||0),distance:camera.position.distanceTo(l.pos),visible:show});});
if(bimLabels.length){const controlBoxes=['#toolbar','.bimTypePanel','#povControls','#panels','.dataSourceToggle','.compassControl'].map(selector=>$(selector)).filter(el=>el&&el.getBoundingClientRect().width&&getComputedStyle(el).visibility!=='hidden'&&!(el.id==='panels'&&$('#app').classList.contains('panelHidden'))).map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};});for(const item of arrangeBimLabels(bimLabels,{width:innerWidth,top:85,bottom:innerHeight-22,obstacles:controlBoxes},activeIfcFocus)){item.el.style.display=item.visible?'block':'none';item.el.style.setProperty('--label-scale',item.scale);}}


if(performance.now()-lastUI>1000){lastUI=performance.now();$('#clock').textContent=new Date().toLocaleString('sv-SE');updateTime();if($('#trainSpeed')){$('#trainSpeed').textContent=state.paused?'0':String(Math.round(72+Math.sin(time*.08)*3));$('#speedValue').textContent=$('#trainSpeed').textContent;}$('#rendererStatus').textContent='WebGL';}
// Modal dialogs suspend the obscured main viewport; CCTV keeps its own live view.
renderCCTV();if(!$('#modal').open){cssRenderer.render(scene,camera);renderer.render(scene,camera);}}
let cctvRenderer=null,cctvCamera=null,cctvFrame=0,cctvControls=null;
function updateCameraSpots(){if(stationControls)stationCameraLabels.forEach((l,index)=>l.pos.copy(stationControls.cameraPose(index).position).add(new THREE.Vector3(0,.12,0)));}
function openCCTV(index){
if(!levelUpper&&!stationControls)return;const mc=$('#modalContent');mc.innerHTML=`<h2>◉ CAM-0${index+1}</h2><canvas id="cctvCanvas" style="width:100%;aspect-ratio:16/9;display:block"></canvas><p>${tr('simulation')}</p><div class="chapters"><button id="enterCCTV">${tr('indoor')}</button><button id="locateCCTV">Ubicar cámara</button><button id="resetCCTV">Restablecer encuadre</button><span>Arrastra para mirar 360° desde esta posición · Rueda para ajustar el zoom</span></div>`;$('#modal').classList.add('cctv');$('#modal').showModal();cctvRenderer=new THREE.WebGLRenderer({canvas:$('#cctvCanvas'),antialias:true});cctvRenderer.setSize(960,540,false);cctvRenderer.localClippingEnabled=true;cctvRenderer.toneMapping=THREE.ACESFilmicToneMapping;cctvRenderer.toneMappingExposure=1.15;cctvCamera=new THREE.PerspectiveCamera(64,16/9,.1,200);const ps=[[-29,9.4,7],[-8,9.4,-7],[13,9.4,7],[32,9.4,-7]];const target=[[0,7,-1],[8,7,2],[-10,7,0],[0,7,0]];if(stationControls){const pose=stationControls.cameraPose(index);cctvCamera.position.copy(pose.position);cctvCamera.lookAt(pose.target);}else{cctvCamera.position.fromArray(ps[index]);cctvCamera.lookAt(new THREE.Vector3(...target[index]));}$('#enterCCTV').onclick=()=>{$('#modal').close();const pose=stationControls?stationControls.cameraPose(index):{position:new THREE.Vector3(...ps[index]),target:new THREE.Vector3(...target[index])};go(pose.position.toArray(),pose.target.toArray(),true);setPovMode(true);};
// Fixed optical center: rotate the viewing direction, never orbit or pan the camera.
const fixedPosition=cctvCamera.position.clone(),viewTarget=stationControls?stationControls.cameraPose(index).target.clone():new THREE.Vector3(...target[index]);
const cameraCanvas=$('#cctvCanvas');let cameraDrag=null;
const applyCameraLook=()=>{const direction=viewTarget.clone().sub(fixedPosition).normalize();cctvCamera.position.copy(fixedPosition);cctvCamera.lookAt(viewTarget);stationControls?.setCameraPose(index,fixedPosition,viewTarget);updateCameraSpots();};
const onCameraDown=e=>{if(e.button!==0)return;e.preventDefault();cameraDrag={x:e.clientX,y:e.clientY};cameraCanvas.setPointerCapture(e.pointerId);};
const onCameraMove=e=>{if(!cameraDrag)return;const direction=viewTarget.clone().sub(fixedPosition),distance=direction.length(),yaw=Math.atan2(direction.x,direction.z)-(e.clientX-cameraDrag.x)*.005,pitch=THREE.MathUtils.clamp(Math.asin(direction.y/distance)+(e.clientY-cameraDrag.y)*.005,-Math.PI/2+.01,Math.PI/2-.01);viewTarget.copy(fixedPosition).add(new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance));cameraDrag={x:e.clientX,y:e.clientY};applyCameraLook();};
const onCameraUp=()=>{cameraDrag=null;};
const onCameraWheel=e=>{e.preventDefault();cctvCamera.fov=THREE.MathUtils.clamp(cctvCamera.fov+Math.sign(e.deltaY)*4,25,100);cctvCamera.updateProjectionMatrix();};
const onCameraContext=e=>e.preventDefault();
cameraCanvas.style.touchAction='none';cameraCanvas.addEventListener('pointerdown',onCameraDown);cameraCanvas.addEventListener('pointermove',onCameraMove);cameraCanvas.addEventListener('pointerup',onCameraUp);cameraCanvas.addEventListener('pointercancel',onCameraUp);cameraCanvas.addEventListener('wheel',onCameraWheel,{passive:false});cameraCanvas.addEventListener('contextmenu',onCameraContext);
cctvControls={target:viewTarget,update:applyCameraLook,dispose(){cameraCanvas.removeEventListener('pointerdown',onCameraDown);cameraCanvas.removeEventListener('pointermove',onCameraMove);cameraCanvas.removeEventListener('pointerup',onCameraUp);cameraCanvas.removeEventListener('pointercancel',onCameraUp);cameraCanvas.removeEventListener('wheel',onCameraWheel);cameraCanvas.removeEventListener('contextmenu',onCameraContext);}};
$('#resetCCTV').onclick=()=>{const pose=stationControls?stationControls.resetCamera(index):{position:new THREE.Vector3(...ps[index]),target:new THREE.Vector3(...target[index])};cctvCamera.position.copy(pose.position);cctvControls.target.copy(pose.target);cctvCamera.fov=64;cctvCamera.updateProjectionMatrix();cctvControls.update();};
$('#locateCCTV').onclick=()=>{const pose=stationControls?stationControls.cameraPose(index):{position:new THREE.Vector3(...ps[index])};$('#modal').close();go(pose.position.clone().add(new THREE.Vector3(.8,.7,.8)).toArray(),pose.position.toArray());};

}
function renderCCTV(){if(!cctvRenderer||!$('#modal').open||performance.now()-cctvFrame<80)return;cctvFrame=performance.now();if(stationControls){cctvRenderer.render(scene,cctvCamera);return;}const visible=roof.visible,upperVisible=levelUpper.visible,y=levelUpper.position.y;roof.visible=true;levelUpper.visible=true;levelUpper.position.y=6;cctvRenderer.render(scene,cctvCamera);roof.visible=visible;levelUpper.visible=upperVisible;levelUpper.position.y=y;}
$('#modal').addEventListener('close',()=>{$('#modal').classList.remove('cctv');cctvControls?.dispose();cctvControls=null;if(cctvRenderer){cctvRenderer.dispose();cctvRenderer.forceContextLoss();cctvRenderer=null;cctvCamera=null;}});
const urbanLoad=loadUrbanMap().then(assets=>{urbanAssets=assets;}).catch(()=>{urbanAssets=null;});
function fitTARSelection(box){
 stopTrainCamera();walk=false;tween=null;controls.enabled=true;
 const damping=controls.enableDamping;controls.enableDamping=false;controls.update();
 camera.fov=44;camera.zoom=1;camera.far=16000;camera.up.set(0,1,0);camera.updateProjectionMatrix();
 controls.minDistance=.2;controls.maxDistance=12000;
 const target=box.getCenter(new THREE.Vector3()),direction=new THREE.Vector3(.1,.95,.31).normalize(),right=new THREE.Vector3(direction.z,0,-direction.x).normalize(),up=new THREE.Vector3().crossVectors(direction,right);
 const tanV=Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5),tanH=tanV*camera.aspect;
 let distance=0;for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const offset=new THREE.Vector3(x,y,z).sub(target);distance=Math.max(distance,offset.dot(direction)+Math.max(Math.abs(offset.dot(right))/tanH,Math.abs(offset.dot(up))/tanV));}
 controls.target.copy(target);camera.position.copy(target).addScaledVector(direction,Math.max(distance*1.38,1.2));camera.lookAt(target);controls.update();controls.enableDamping=damping;
}
installTAR({scene,camera,canvas,getView:()=>state.view,setView,fit:fitTARSelection});
await loadMetroTrainModel();
const initialParams=new URLSearchParams(location.search),initialStation=initialParams.get('station');if(trackedStationCodes.includes(initialStation))activeStation={line:0,code:initialStation,name:trackedStationName(initialStation)};const initialView=initialParams.get('view');setView(initialView==='urban'||viewDefs.some(group=>group[2].includes(initialView))?initialView:(trackedStationCodes.includes(initialStation)?'station':'network'));uiTranslate();frame();$('#loader').style.opacity='0';setTimeout(()=>$('#loader').remove(),550);


