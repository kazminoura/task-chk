const KEY="button-calendar-data-v1";
const defaults=Array.from({length:5},(_,i)=>({id:i,name:`ボタン${i+1}`,repeat:"daily",month:1,day:1,weekday:1,hour:9,minute:0,enabled:false,lastPressed:null,nextDue:null,lastAlert:null}));
let data=load();
let shownMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);
let selectedDate=dayKey(new Date());
function load(){try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&Array.isArray(x.buttons)&&Array.isArray(x.logs))return x;}catch(e){}return {buttons:defaults,logs:[]};}
function save(){localStorage.setItem(KEY,JSON.stringify(data));}
function dayKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function fmtTime(d){return new Date(d).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit",second:"2-digit"});}
function fmtDate(d){return new Date(d).toLocaleString("ja-JP",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});}
function nextOccurrence(b,after=new Date()){
  const base=new Date(after);base.setSeconds(0,0);
  const candidate=(y,m,d)=>{const x=new Date(y,m-1,d,b.hour,b.minute,0,0);return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===d?x:null;};
  if(b.repeat==="daily"){let x=new Date(base);x.setHours(b.hour,b.minute,0,0);if(x<=after)x.setDate(x.getDate()+1);return x;}
  if(b.repeat==="weekly"){for(let i=0;i<9;i++){let x=new Date(base);x.setDate(x.getDate()+i);if(x.getDay()===Number(b.weekday)){x.setHours(b.hour,b.minute,0,0);if(x>after)return x;}}}
  if(b.repeat==="monthly"){for(let i=0;i<15;i++){let m=new Date(base.getFullYear(),base.getMonth()+i,1);let x=candidate(m.getFullYear(),m.getMonth()+1,Number(b.day));if(x&&x>after)return x;}}
  if(b.repeat==="yearly"){for(let i=0;i<9;i++){let y=base.getFullYear()+i;let x=candidate(y,Number(b.month),Number(b.day));if(x&&x>after)return x;}}
  return null;
}
function renderButtons(){
 const grid=document.getElementById("buttonGrid");grid.innerHTML="";
 data.buttons.forEach(b=>{const btn=document.createElement("button");btn.className="record-btn";btn.innerHTML=`<span aria-hidden="true">＋</span><strong></strong><small>タップして記録</small>`;btn.querySelector("strong").textContent=b.name;btn.addEventListener("click",()=>record(b.id));grid.append(btn);});
}
function record(id){
 const b=data.buttons.find(x=>x.id===id);if(!b)return;
 const now=new Date();data.logs.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random()),buttonID:id,name:b.name,date:now.toISOString()});
 b.lastPressed=now.toISOString();b.lastAlert=null;b.nextDue=b.enabled?nextOccurrence(b,now)?.toISOString()||null:null;
 save();render();toast(`${b.name} を ${fmtTime(now)} に記録しました`);
}
function renderCalendar(){
 const title=document.getElementById("monthTitle"),cal=document.getElementById("calendar");title.textContent=`${shownMonth.getFullYear()}年${shownMonth.getMonth()+1}月`;cal.innerHTML="";
 const first=new Date(shownMonth.getFullYear(),shownMonth.getMonth(),1).getDay();for(let i=0;i<first;i++){const e=document.createElement("div");cal.append(e);}
 const days=new Date(shownMonth.getFullYear(),shownMonth.getMonth()+1,0).getDate();
 for(let d=1;d<=days;d++){const date=new Date(shownMonth.getFullYear(),shownMonth.getMonth(),d),key=dayKey(date),el=document.createElement("button");el.className="day"+(key===selectedDate?" selected":"")+(key===dayKey(new Date())?" today":"");el.innerHTML=`<span>${d}</span>`;if(data.logs.some(x=>dayKey(new Date(x.date))===key)){const dot=document.createElement("i");dot.className="dot";el.append(dot);}el.addEventListener("click",()=>{selectedDate=key;renderCalendar();renderHistory();});cal.append(el);}
}
function renderHistory(){
 const list=document.getElementById("history");list.innerHTML="";const entries=data.logs.filter(x=>dayKey(new Date(x.date))===selectedDate).sort((a,b)=>new Date(b.date)-new Date(a.date));
 document.getElementById("historyTitle").textContent=`${selectedDate} の記録`;document.getElementById("dayCount").textContent=`${entries.length}件`;
 if(!entries.length){list.innerHTML='<div class="empty">この日の記録はありません。</div>';return;}
 entries.forEach(entry=>{const row=document.createElement("div");row.className="log";const info=document.createElement("div"),strong=document.createElement("strong"),time=document.createElement("time"),del=document.createElement("button");strong.textContent=entry.name;time.textContent=fmtTime(entry.date);info.append(strong,time);del.className="delete";del.textContent="削除";del.addEventListener("click",()=>{data.logs=data.logs.filter(x=>x.id!==entry.id);save();renderHistory();renderCalendar();toast("記録を削除しました");});row.append(info,del);list.append(row);});
}
function render(){renderButtons();renderCalendar();renderHistory();updateNotifyStatus();}
function openSettings(){
 const rows=document.getElementById("settingsRows");rows.innerHTML="";
 data.buttons.forEach((b)=>{const card=document.createElement("div");card.className="setting-card";
 const heading=document.createElement("h3");heading.textContent=`ボタン${b.id+1}`;card.append(heading);
 const name=field("ボタン名",input("text",b.name));name.querySelector("input").dataset.key="name";card.append(name);
 const enabled=field("期限通知",select([["off","通知しない"],["on","期限を設定する"]],b.enabled?"on":"off"));enabled.querySelector("select").dataset.key="enabled";card.append(enabled);
 const repeat=field("① 繰り返し",select([["yearly","毎年"],["monthly","毎月"],["weekly","毎週"],["daily","毎日"]],b.repeat));repeat.querySelector("select").dataset.key="repeat";card.append(repeat);
 const details=document.createElement("div");details.className="fields";
 if(b.repeat==="yearly"){details.append(field("月",numberInput(b.month,1,12,"month")),field("日",numberInput(b.day,1,31,"day")));}
 if(b.repeat==="monthly")details.append(field("日",numberInput(b.day,1,31,"day")));
 if(b.repeat==="weekly")details.append(field("曜日",select([["0","日曜日"],["1","月曜日"],["2","火曜日"],["3","水曜日"],["4","木曜日"],["5","金曜日"],["6","土曜日"]],b.weekday),"weekday"));
 details.append(field("時",numberInput(b.hour,0,23,"hour")),field("分",numberInput(b.minute,0,59,"minute")));
 card.append(details);
 const hint=document.createElement("p");hint.className="small muted";hint.textContent="期限を過ぎると、アプリを開いている間は5分ごとに通知します。";card.append(hint);rows.append(card);
 });
 document.getElementById("settingsDialog").showModal();
}
function field(label,control){const wrap=document.createElement("label");wrap.className="field";const span=document.createElement("span");span.textContent=label;wrap.append(span,control);return wrap;}
function input(type,value){const x=document.createElement("input");x.type=type;x.value=value;return x;}
function numberInput(value,min,max,key){const x=input("number",value);x.min=min;x.max=max;x.dataset.key=key;return x;}
function select(options,value,key){const x=document.createElement("select");options.forEach(([v,label])=>{const o=document.createElement("option");o.value=v;o.textContent=label;x.append(o);});x.value=String(value);if(key)x.dataset.key=key;return x;}
function saveSettings(){
 const cards=[...document.querySelectorAll(".setting-card")];
 cards.forEach((card,i)=>{const b=data.buttons[i];card.querySelectorAll("[data-key]").forEach(el=>{let k=el.dataset.key,v=el.value;if(k==="enabled")v=v==="on";else if(["month","day","weekday","hour","minute"].includes(k))v=Number(v);b[k]=v;});
 if(b.enabled){b.nextDue=nextOccurrence(b,new Date()).toISOString();b.lastAlert=null;}else{b.nextDue=null;b.lastAlert=null;}
 });
 save();document.getElementById("settingsDialog").close();render();toast("設定を保存しました");
}
async function requestNotifications(){
 if(!("Notification"in window)){toast("この環境では通知に対応していません");return;}
 const permission=await Notification.requestPermission();updateNotifyStatus();toast(permission==="granted"?"通知を許可しました":"通知が許可されませんでした");
}
function updateNotifyStatus(){const el=document.getElementById("notifyStatus");if(!("Notification"in window))el.textContent="このブラウザは通知に対応していません。";else el.textContent=`通知の状態：${Notification.permission==="granted"?"許可済み":Notification.permission==="denied"?"拒否されています":"未設定"}`;}
function checkDeadlines(){
 const now=new Date();let changed=false;
 data.buttons.filter(b=>b.enabled&&b.nextDue).forEach(b=>{const due=new Date(b.nextDue);if(now>=due){
   const last=b.lastAlert?new Date(b.lastAlert):due;
   if(now-last>=5*60*1000 || !b.lastAlert){notify(b);b.lastAlert=now.toISOString();changed=true;}
 }});
 if(changed)save();
}
function notify(b){
 const msg=`${b.name} の予定時刻を過ぎています。ボタンを押して記録してください。`;
 if("Notification"in window&&Notification.permission==="granted"){try{new Notification(`${b.name} の確認`,{body:msg,icon:"icon-192.png",tag:`button-${b.id}`});}catch(e){}}
 toast(msg);
}
function toast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}
document.getElementById("prevMonth").addEventListener("click",()=>{shownMonth.setMonth(shownMonth.getMonth()-1);renderCalendar();});
document.getElementById("nextMonth").addEventListener("click",()=>{shownMonth.setMonth(shownMonth.getMonth()+1);renderCalendar();});
document.getElementById("settingsBtn").addEventListener("click",openSettings);
document.getElementById("saveSettings").addEventListener("click",e=>{e.preventDefault();saveSettings();});
document.getElementById("notifyBtn").addEventListener("click",requestNotifications);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkDeadlines();});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();checkDeadlines();setInterval(checkDeadlines,15000);
