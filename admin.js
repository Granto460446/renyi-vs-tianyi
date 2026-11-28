'use strict';
const $=id=>document.getElementById(id);
const labels={quark:'夸克网盘',baidu:'百度网盘',pan123:'123 云盘'};
function row(table,values){const tr=document.createElement('tr');values.forEach(value=>{const td=document.createElement('td');td.textContent=String(value);tr.append(td);});table.append(tr);}
$('login').addEventListener('submit',async event=>{
  event.preventDefault();const base=window.SITE_CONFIG?.apiBase;
  if(!base){$('status').textContent='本地预览未连接统计服务，不显示模拟数据。';return;}
  $('refresh').disabled=true;$('status').textContent='正在读取真实统计…';$('result').hidden=true;
  try{
    const response=await fetch(base+'/stats',{headers:{Authorization:'Bearer '+$('password').value.trim()},cache:'no-store',signal:AbortSignal.timeout(20000)});
    const data=await response.json();if(!response.ok)throw new Error(data.error||'暂时无法读取统计');
    $('total').textContent=data.totalClicks.toLocaleString('zh-CN');$('unique').textContent=data.uniqueVisitors.toLocaleString('zh-CN');
    $('providers').replaceChildren();data.providers.forEach(p=>row($('providers'),[labels[p.id]||p.id,p.clicks,p.unique]));
    const byDay=new Map();for(let i=0;i<30;i++){const day=new Date(Date.parse(data.since+'T00:00:00+08:00')+i*86400000+8*3600000).toISOString().slice(0,10);byDay.set(day,{quark:0,baidu:0,pan123:0,unique:0});}
    data.days.forEach(d=>{if(byDay.has(d.day))byDay.get(d.day)[d.provider]=d.clicks;});data.dailyUnique.forEach(d=>{if(byDay.has(d.day))byDay.get(d.day).unique=d.unique;});
    $('days').replaceChildren();[...byDay].reverse().forEach(([day,d])=>row($('days'),[day,d.quark,d.baidu,d.pan123,d.quark+d.baidu+d.pan123,d.unique]));
    $('result').hidden=false;$('status').textContent='更新时间：'+new Date(data.generatedAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+'（北京时间）';
  }catch(error){$('status').textContent=error.name==='TimeoutError'?'读取超时，请稍后再试。':error.name==='TypeError'?'网络连接失败，请稍后再试。':error.message||'暂时无法读取统计，请稍后再试。';}
  finally{$('refresh').disabled=false;}
});
