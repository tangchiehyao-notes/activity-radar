import { startPwaUpdates } from './pwa-update.mjs?v=0611';
import {CATEGORIES,CITIES,taipeiDay,bounds,filter,clusters,displayCategory,categoryStyle} from './model.mjs';
const $=id=>document.getElementById(id);
let all=[], shown=[], type='', listMode=false, map, pins;
let dataState='loading', dataUpdated='', dataTimestamp='';
let openEventId=null;
const eventLink=row=>location.origin+location.pathname+'#/event/'+encodeURIComponent(row.id);
const eventIdFromHash=()=>{
  const m=location.hash.match(/^#\/event\/([^/?#]+)$/);
  if(!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
};
function clearEventHash(){
  if(eventIdFromHash()) history.pushState(null,'',location.pathname+location.search);
  openEventId=null;
}
function closeDrawer(push){
  $('drawer').hidden=true;
  if(push) clearEventHash(); else openEventId=null;
}
function showEvent(row,push){
  info(row);
  if(push) history.pushState(null,'','#/event/'+encodeURIComponent(row.id));
}
const localTime=value=>value?new Date(value).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
const link=(text,url)=>{const a=node('a',text);a.href=url;a.referrerPolicy='no-referrer';return a;};
function sourceActions(row){
  const group=node('div','','actions sourceActions');
  let url;
  try { url=new URL(row.source); } catch {}
  if(url?.protocol!=='https:' || !url.hostname || url.username || url.password){
    group.append(node('p','公告連結未公布或格式有誤。','meta'));
    return group;
  }

  const label=row.sourceKind==='ticket'?'官方售票':row.sourceKind==='host'?'官方公告':'來源頁面';
  const source=node('a',label);
  source.href=url.href;
  source.target='_blank';
  source.rel='noopener';
  source.referrerPolicy='no-referrer';

  const copy=node('button','複製公告網址');
  copy.type='button';
  const status=node('span','','meta');
  status.setAttribute('role','status');
  status.hidden=true;
  const manual=node('input');
  manual.type='url';
  manual.readOnly=true;
  manual.value=url.href;
  manual.setAttribute('aria-label','公告網址');
  manual.hidden=true;
  copy.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(url.href);
      status.textContent='已複製公告網址。';
      manual.hidden=true;
    }catch{
      status.textContent='無法自動複製，請長按網址後選擇複製。';
      manual.hidden=false;
      manual.focus();
      manual.select();
    }
    status.hidden=false;
  };
  group.append(source,copy,status,manual);
  return group;
}
function shareActions(row){
  const group=node('div','','actions');
  const url=eventLink(row);
  const copy=node('button','複製活動連結');
  copy.type='button';
  const status=node('span','','meta');
  status.setAttribute('role','status');
  status.hidden=true;
  const manual=node('input');
  manual.type='url';
  manual.readOnly=true;
  manual.value=url;
  manual.setAttribute('aria-label','活動連結');
  manual.hidden=true;
  copy.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(url);
      status.textContent='已複製活動連結。';
      manual.hidden=true;
    }catch{
      status.textContent='無法自動複製，請長按網址後選擇複製。';
      manual.hidden=false;
      manual.focus();
      manual.select();
    }
    status.hidden=false;
  };
  group.append(copy,status,manual);
  return group;
}
const range=event=>event.start===event.end?event.start:event.start+' ～ '+event.end;
function categoryMark(name, icon){
  const shape = {'煙火':'fireworks', '燈光秀':'light-show'}[name];
  const mark = node('span',shape?'':icon,'categoryMark');
  if(shape) mark.dataset.shape=shape;
  mark.setAttribute('aria-hidden','true');
  return mark;
}
function badge(name){
  const [icon,color]=categoryStyle(name);
  const e=node('span','','tag');
  e.style.setProperty('--tag',color);
  e.append(categoryMark(name,icon),document.createTextNode(' '+name));
  return e;
}
function info(row){
  openEventId=row.id;
  const panel=$('detail');
  panel.replaceChildren(badge(displayCategory(row,type)),node('h2',row.title,'title'),node('p',range(row)+'｜'+(row.time||'時間未公布'),'meta'));
  const nav=node('div','','actions');
  const hasEntrance=row.entranceVerified===true&&Number.isFinite(row.entranceLat)&&Number.isFinite(row.entranceLng);
  const destination=encodeURIComponent(hasEntrance?row.entranceLat+','+row.entranceLng:row.address||row.city+' '+row.venue);
  const navLabel=hasEntrance?'入口導航':row.address?'地址導航':'場地名稱導航';
  nav.append(link('Google Maps '+navLabel,'https://www.google.com/maps/dir/?api=1&destination='+destination),
    link('Apple 地圖 '+navLabel,'https://maps.apple.com/?daddr='+destination));
  panel.append(sourceActions(row),nav,shareActions(row));
  if(row.description) panel.append(node('p',row.description));
  if(row.poster){const im=node('img','','poster');im.alt=row.title+' 海報';im.src=row.poster;panel.append(im);}
  else panel.append(node('p','海報請查公告。','meta'));
  const dl=node('dl','','detailsMeta');
  const fields={'所有分類':row.categories.join('、'),'場地':[row.city,row.venue].filter(Boolean).join('・'),'地址':row.address,'地圖位置':row.locationPrecision==='approximate'?'場館約略位置':null,'費用':row.price,'主辦單位':row.organizer,
    '演出':row.categories.includes('歌手演出')?row.lineup||'尚未核實卡司':null,
    '分類依據':row.categoryVerified?'已核對公告':'來源資料或自動歸類，待核對',
    '煙火時間':row.categories.includes('煙火')?row.fireworksTime||'未公布':null,
    '資料狀態':({scheduled:'來源列為舉辦，異動請看公告',changed:'來源標有異動，請看公告',unconfirmed:'待主辦確認',cancelled:'已取消',postponed:'延期'})[row.status]||'未公布',
    '公告核對':localTime(row.verifiedAt)||'尚未逐筆核對','來源抓取':localTime(row.fetchedAt)||null};
  for(const [key,val] of Object.entries(fields)) if(val!==null) dl.append(node('dt',key),node('dd',val||'未公布'));
  panel.append(dl);
  if(row.sessions?.length){
    const details=node('details');details.append(node('summary','各場次'));
    for(const s of row.sessions) details.append(node('p',range(s)+' '+(s.time||'時間未公布'),'meta'));
    panel.append(details);
  }
  openDrawer();
}
function openDrawer(){ $('drawer').hidden=false;$('drawer').scrollTop=0; }
function listCard(row){
  const b=node('button','','listCard');b.type='button';
  b.append(badge(displayCategory(row,type)),node('span',row.title,'title'),node('span',[row.city,row.venue,range(row)].filter(Boolean).join('｜'),'meta'));
  b.onclick=()=>showEvent(row,true);
  const card=node('article','','eventCard');
  card.append(b,sourceActions(row));
  return card;
}
function markerIcon(rows){
  const group=rows.length>1;
  const category=group?'':displayCategory(rows[0],type);
  const [icon,color]=group?['','#174d45']:categoryStyle(category);
  const content=node('span',group?String(rows.length):'','pin');
  if(!group) content.append(categoryMark(category,icon));
  content.style.setProperty('--pin',color);
  content.style.width='100%';content.style.height='100%';
  return L.divIcon({className:'radar-marker',html:content,iconSize:group?[44,44]:[40,40]});
}
function drawMarkers(){
  if(!pins) return;
  pins.clearLayers();
  if(listMode) return;
  for(const rows of clusters(shown,map.getZoom(),r=>map.project([r.lat,r.lng]))){
    const center=rows.reduce((p,e)=>[p[0]+e.lat/rows.length,p[1]+e.lng/rows.length],[0,0]);
    const label=rows.length===1?rows[0].title:rows.length+' 項活動';
    const marker=L.marker(center,{icon:markerIcon(rows),title:label,alt:label}).addTo(pins);
    marker.getElement()?.setAttribute('aria-label',label);
    marker.on('click',()=>{
      if(rows.length===1){showEvent(rows[0],true);return;}
      const close=rows.every(e=>Math.abs(e.lat-center[0])<0.00012&&Math.abs(e.lng-center[1])<0.00012);
      if(map.getZoom()<15&&!close){map.setView(center,Math.min(15,map.getZoom()+2));return;}
      clearEventHash();
      $('detail').replaceChildren(node('h2','同一位置的活動','title'),...rows.map(listCard));openDrawer();
    });
  }
}
function render({recenter=false,fit=false,keepDrawer=false}={}){
  const now=taipeiDay(), date=bounds($('period').value,now,$('from').value,$('to').value), city=$('city').value;
  $('custom').hidden=$('period').value!=='custom';
  $('dates').textContent=date[0]===date[1]?date[0]:date.join(' ～ ');
  const includePast=$('period').value==='custom' && date[0]<now;
  shown=filter(all,{date,category:type,city,query:$('keyword').value,now,nowMs:Date.now(),includePast});
  $('dataStatus').textContent=dataState==='ready'?'資料更新 '+dataUpdated:dataState==='cached'?'離線快取｜資料更新 '+dataUpdated:'';
  $('resultHint').textContent=includePast?'歷史查詢｜包含已結束場次，限已留存資料':'';
  const unmapped=shown.filter(r=>r.lat==null||r.lng==null).length;
  $('summary').textContent=dataState==='loading'?'正在載入活動…':dataState==='error'?'資料載入失敗，請重試':!date[0]||!date[1]||date[1]<date[0]?'請選擇有效的日期區間':
    shown.length ? shown.length+' 項活動'+(unmapped?'・'+unmapped+' 項僅在清單':'') : '目前沒有符合條件的已收錄活動';
  $('list').replaceChildren(...shown.map(listCard));
  if(!shown.length) $('list').append(node('p',$('summary').textContent));
  $('retry').hidden=dataState!=='error';
  for(const c of $('chips').children) c.setAttribute('aria-pressed',String(c.dataset.category===type));
  if(!keepDrawer&&!$('drawer').hidden) closeDrawer(true);
  if(recenter && map) {
    if(city) map.setView(CITIES[city].slice(0,2),CITIES[city][2]);
    else map.setView([24,120.35],7);
  }
  if(fit && map){
    const points=shown.filter(row=>row.lat!=null&&row.lng!=null).map(row=>[row.lat,row.lng]);
    if(points.length){map.fitBounds(points,{padding:[36,38],maxZoom:13});}
    else if(shown.length&&!listMode) setView();
  }
  drawMarkers();
}
function setView(){
  listMode=!listMode;
  $('listPanel').hidden=!listMode;$('map').hidden=listMode;$('mapNotice').hidden=listMode;
  $('view').textContent=listMode?'顯示地圖':'顯示清單';if(!$('drawer').hidden) closeDrawer(true);
  if(!listMode && map){map.invalidateSize();drawMarkers();}
}
async function initMap(){
  if(!window.L){$('mapNotice').textContent='地圖暫時無法載入，可切換清單。';return;}
  map=L.map('map',{zoomControl:false,preferCanvas:true}).setView([24,120.35],7);
  L.control.zoom({position:'bottomright'}).addTo(map);
  map.attributionControl.setPrefix(false);
  pins=L.layerGroup().addTo(map);
  map.on('zoomend',drawMarkers);
  const resize=()=>{
    if(!listMode) map.invalidateSize({pan:false,debounceMoveend:true});
  };
  if(typeof ResizeObserver==='function') new ResizeObserver(resize).observe($('map'));
  window.addEventListener('pageshow',resize);

  const notice=$('mapNotice');
  notice.textContent='正在載入街道底圖…';
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19
  });
  let tileLoaded=false;
  tiles.on('loading',()=>{tileLoaded=false;notice.textContent='正在載入街道底圖…';});
  tiles.on('tileload',()=>{tileLoaded=true;notice.textContent='';});
  tiles.on('load',()=>{
    if(!tileLoaded) notice.textContent='街道底圖暫時無法載入，仍可使用活動標記或切換清單。';
  });
  map.getPane('tilePane').style.zIndex='420';
  tiles.addTo(map);
  render({recenter:true});

  try{
    const res=await fetch('./data-land.json');
    if(!res.ok) throw Error();
    const land=await res.json();
    L.polygon(land.map(r=>[r]),{interactive:false,weight:1,color:'#80a898',fillColor:'#e8efe1',fillOpacity:1,
      attribution:'<a href="https://www.naturalearthdata.com/">Natural Earth</a>'}).addTo(map);
  } catch {
    // The street layer and markers are usable independently of the outline file.
  }
}
async function loadEvents({ background=false, manual=false } = {}){
  const sourceSyncInfo = $('sourceSyncInfo');
  if (!background) { dataState='loading';render(); }
  try{
    const response=await fetch('./events.json',{cache:manual?'reload':'no-cache'});if(!response.ok)throw Error();
    const db=await response.json();
    if(!Array.isArray(db.events)||!db.events.length||!Number.isFinite(Date.parse(db.generatedAt)))throw Error();
    if(manual&&response.headers.get('X-PWA-Cache')==='stale')throw Error();
    if(background&&dataState==='ready'&&response.headers.get('X-Activity-Radar-Cache')==='stale')return;
    if(background&&dataState==='ready'&&dataTimestamp===db.generatedAt){ render({keepDrawer:true});return {changed:false,timestamp:dataTimestamp}; }
    dataTimestamp=db.generatedAt;
    all=db.events;
    dataUpdated=localTime(db.generatedAt);
    const delayedSources = Object.entries(db.sourceFreshness ?? {})
      .filter(([, info]) => info && info.status !== 'ok')
      .map(([name, info]) => {
        const label = {culture: '文化部', tourism: '觀光署'}[name] ?? name;
        return label + '（上次成功 ' + (localTime(info.lastSuccessAt) || '未有紀錄') + '）';
      });
    if (sourceSyncInfo) {
      sourceSyncInfo.textContent = delayedSources.length
        ? '自動來源同步待更新：' + delayedSources.join('、')
        : '';
    }
    dataState=response.headers.get('X-Activity-Radar-Cache')==='stale'?'cached':'ready';
    $('pendingInfo').textContent='待核對 '+(db.pendingCount ?? all.filter(row=>row.status==='unconfirmed').length)+' 項，保留於審查台帳。';
    $('syncInfo').textContent='資料包更新 '+localTime(db.generatedAt);
    render({keepDrawer:background});
    return {changed:true,timestamp:dataTimestamp};
  } catch {
    if(manual)throw new Error('Unable to refresh live events');
    if(background&&all.length)return;
    all=[];
    dataUpdated='';
    dataState='error';
    $('pendingInfo').textContent='';
    $('syncInfo').textContent='活動資料目前無法載入。';
    if (sourceSyncInfo) sourceSyncInfo.textContent = '';
    $('detail').replaceChildren();
  }
  render({keepDrawer:background});
}
async function start(){
  for(const city of Object.keys(CITIES)) $('city').add(new Option(city,city));
  for(const [name,[icon,color]] of [['',['','']],...Object.entries(CATEGORIES)]){
    const b=node('button'); b.type='button';b.dataset.category=name;
    const swatch=categoryMark(name,icon);swatch.classList.add('chipSwatch');swatch.style.setProperty('--tag',color);
    b.append(swatch,document.createTextNode(name||'全部'));
    b.onclick=()=>{type=name;render();};$('chips').append(b);
  }
  $('from').value=$('to').value=taipeiDay();
  $('city').onchange=()=>render({recenter:true});
  for(const id of ['period','from','to']) $(id).onchange=()=>render();
  $('search').onsubmit=event=>{event.preventDefault();render({fit:true});};
  $('reset').onclick=()=>{type='';$('city').value='';$('period').value='seven';$('keyword').value='';$('from').value=$('to').value=taipeiDay();render({recenter:true});};
  $('retry').onclick=loadEvents;
  $('keyword').onsearch=()=>render();
  $('view').onclick=setView;$('close').onclick=()=>closeDrawer(true);
  $('about').onclick=()=>$('sources').showModal();$('closeAbout').onclick=()=>$('sources').close();
  $('summary').textContent='正在載入已整理的活動…';
  void initMap();
  fetch('./release.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(release=>{
    $('versionBadge').textContent=release.version;
    $('version').textContent='開發預覽 '+release.version+'｜更新 '+new Date(release.releasedAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
  }).catch(()=>{});
  window.addEventListener('hashchange',()=>{
    const id=eventIdFromHash();
    if(id){
      if(id===openEventId) return;
      const row=all.find(r=>r.id===id);
      if(row) showEvent(row,false);
      else { $('drawer').hidden=true; openEventId=null; }
    }else{
      $('drawer').hidden=true;
      openEventId=null;
    }
  });
  await loadEvents();
  render();
  const deepId=eventIdFromHash();
  if(deepId){ const row=all.find(r=>r.id===deepId); if(row) showEvent(row,false); }
  startPwaUpdates({refreshData:({manual=false}={})=>loadEvents({background:true,manual})});
}
start();
