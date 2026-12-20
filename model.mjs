export const CATEGORIES = {
  '市集':['▦','#8252af'],'特賣會':['％','#a94427'],'歌手演出':['♫','#246f9c'],'煙火':['✹','#b22b57'],
  '表演':['♫','#246f9c'],'燈光秀':['✧','#5444a8'],'地方節慶':['◆','#9c590e'],'展覽':['▤','#226851'],'美食':['●','#b03625'],'親子':['★','#135c91'],'休閒':['▲','#526b3f']
};
const PERFORMANCE_CATEGORIES = new Set(['表演', '歌手演出', '音樂', '演唱會', '舞蹈']);
const matchesCategory = (row, category) => category === '表演'
  ? row.categories.some(tag => PERFORMANCE_CATEGORIES.has(tag))
  : row.categories.includes(category);
export const categoryStyle = category => Object.hasOwn(CATEGORIES, category)
  ? CATEGORIES[category]
  : ['•', '#52606d'];

export const CITIES = {
  '台北市':[25.044,121.545,12],'新北市':[25.01,121.465,11],'基隆市':[25.13,121.74,12],'桃園市':[24.99,121.30,11],
  '新竹市':[24.804,120.968,12],'新竹縣':[24.834,121.011,11],'苗栗縣':[24.55,120.82,10],'台中市':[24.15,120.67,11],
  '彰化縣':[24.07,120.54,11],'南投縣':[23.90,120.77,10],'雲林縣':[23.71,120.47,11],'嘉義市':[23.48,120.45,12],
  '嘉義縣':[23.49,120.42,10],'台南市':[23.05,120.24,11],'高雄市':[22.65,120.32,11],'屏東縣':[22.65,120.50,10],
  '宜蘭縣':[24.72,121.77,10],'花蓮縣':[23.95,121.55,10],'台東縣':[22.80,121.12,10],'澎湖縣':[23.57,119.57,11],
  '金門縣':[24.45,118.37,11],'連江縣':[26.16,119.94,10]
};
const formatter = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});
export const taipeiDay = (d=new Date()) => formatter.format(d);
export const fold = val => String(val??'').normalize('NFKC').replace(/臺/g,'台').toLowerCase();
function shift(day, days){
  const d=new Date(day+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+days); return d.toISOString().slice(0,10);
}
export function bounds(period,day,from,to){
  const monday=shift(day,-(new Date(day+'T00:00:00Z').getUTCDay()+6)%7);
  switch(period){
    case 'seven': return [day,shift(day,6)];
    case 'today': return [day,day];
    case 'tomorrow': return [shift(day,1),shift(day,1)];
    case 'week': return [monday,shift(monday,6)];
    case 'next': return [shift(monday,7),shift(monday,13)];
    case 'month': { const d=new Date(day+'T00:00:00Z'); return [day.slice(0,7)+'-01',new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10)]; }
    default: return [from,to];
  }
}
export function sessionEnd(session) {
  if (Number.isFinite(Date.parse(session.endsAt))) return Date.parse(session.endsAt);
  const time = String(session.time ?? '').match(/^(?:[01]\d|2[0-3]):[0-5]\d[–—~-]((?:[01]\d|2[0-3]):[0-5]\d)$/);
  return Date.parse(session.end+'T'+(time?.[1] ?? '23:59:59.999')+'+08:00');
}
export function filter(rows,{date,category,city,query,now,includePast=false,nowMs=Date.parse(now+'T00:00:00+08:00')}){
  const [from,to]=date;
  if(!from||!to||to<from) return [];
  const needles=fold(query).trim().split(/\s+/).filter(Boolean);
  return rows.filter(row=>{
    if((category && !matchesCategory(row,category)) || (city && city!==row.city) || ['cancelled','postponed','unconfirmed'].includes(row.status)) return false;
    const sessions=row.sessions?.length?row.sessions:[row];
    if(!sessions.some(s=>s.end>=from&&s.start<=to&&(includePast||sessionEnd(s)>=nowMs))) return false;
    return needles.every(word=>fold([row.title,row.address,row.venue,row.city,row.lineup,row.description,row.organizer,...row.categories].join(' ')).includes(word));
  }).sort((a,b)=>a.priority-b.priority || a.start.localeCompare(b.start) || a.title.localeCompare(b.title,'zh-Hant'));
}
export function clusters(rows,zoom,project){
  const grid=new Map();
  for(const row of rows.filter(r=>r.lat!=null&&r.lng!=null)){
    const p=project(row);
    const key=zoom>=15 ? row.lat.toFixed(5)+','+row.lng.toFixed(5) : Math.floor(p.x/56)+','+Math.floor(p.y/56);
    if(!grid.has(key)) grid.set(key,[]);
    grid.get(key).push(row);
  }
  return [...grid.values()];
}

export function displayCategory(row, activeCategory) {
  return activeCategory && matchesCategory(row,activeCategory) ? activeCategory : row.categories[0];
}
