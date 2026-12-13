const SUPABASE_URL="https://bttzhdkjwzfopiigvbgm.supabase.co",KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0dHpoZGtqd3pmb3BpaWd2YmdtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwOTk4NDUsImV4cCI6MjExMjY3NTg0NX0.GB9_zvPHk6sfRdV6ULjiCgpM5NKeiCGeqUcrjVr27bw",STORE="moy_pomoshnik_tasks_v2",AUTHSTORE="moy_pomoshnik_auth_v1";
let session=null;try{session=JSON.parse(localStorage.getItem(AUTHSTORE)||"null")}catch{}
const headers=()=>({apikey:KEY,Authorization:"Bearer "+(session&&session.access_token||KEY),"Content-Type":"application/json"});
function persistSession(next){session=next||null;if(session)localStorage.setItem(AUTHSTORE,JSON.stringify(session));else localStorage.removeItem(AUTHSTORE)}
async function refreshSession(){
 if(!session||!session.refresh_token)return false;
 try{
  const r=await fetch(SUPABASE_URL+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:session.refresh_token})});
  const data=await r.json().catch(()=>null);
  if(!r.ok||!data||!data.access_token)return false;
  persistSession(data);return true;
 }catch{return false}
}
async function api(path,opts={}){
 try{
  const send=()=>fetch(SUPABASE_URL+path,{...opts,headers:{...headers(),...(opts.headers||{})}});
  let r=await send();
  if(r.status===401&&session&&session.refresh_token&&!path.startsWith("/auth/v1/token")){
   const refreshed=await refreshSession();
   if(refreshed)r=await send();
   else return{data:null,error:{message:"Сессия истекла. Нажми «Выйти из аккаунта» и войди снова — задачи в облаке не удалятся."}};
  }
  const t=await r.text();let data=null;try{data=t?JSON.parse(t):null}catch{data=t}
  if(!r.ok)return{data:null,error:{message:data&&(data.msg||data.message||data.error_description)||String(t||r.status)}};
  return{data,error:null};
 }catch(e){return{data:null,error:{message:e.message||"Нет соединения"}}}
}
const db={auth:{async getSession(){return{data:{session}}},async signInWithPassword({email,password}){const r=await api("/auth/v1/token?grant_type=password",{method:"POST",body:JSON.stringify({email,password})});if(!r.error){session=r.data;localStorage.setItem(AUTHSTORE,JSON.stringify(session))}return{data:{user:r.data&&r.data.user,session:r.data},error:r.error}},async signUp({email,password}){const r=await api("/auth/v1/signup",{method:"POST",body:JSON.stringify({email,password})});if(!r.error&&r.data&&r.data.access_token){session=r.data;localStorage.setItem(AUTHSTORE,JSON.stringify(session))}return{data:{user:r.data&&r.data.user,session:r.data&&r.data.access_token?r.data:null},error:r.error}},async signOut(){if(session&&session.access_token)await api("/auth/v1/logout",{method:"POST"});session=null;localStorage.removeItem(AUTHSTORE);return{error:null}}},from(table){let method="GET",cols="*",filters=[],orderBy="",body=null,prefer="";const q={select(v){cols=v;return q},eq(k,v){filters.push([k,"eq."+v]);return q},order(k,o={}){orderBy=k+"."+(o.ascending===false?"desc":"asc")+(o.nullsFirst?".nullsfirst":".nullslast");return q},upsert(rows){method="POST";body=rows;prefer="resolution=merge-duplicates,return=minimal";return q},delete(){method="DELETE";prefer="return=minimal";return q},then(resolve,reject){const p=(async()=>{const params=new URLSearchParams();if(method==="GET")params.set("select",cols);filters.forEach(([k,v])=>params.append(k,v));if(orderBy)params.set("order",orderBy);return api("/rest/v1/"+table+"?"+params.toString(),{method,body:body?JSON.stringify(body):undefined,headers:prefer?{Prefer:prefer}:undefined})})();return p.then(resolve,reject)}};return q}};
const $=id=>document.getElementById(id),iso=d=>{const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");return y+"-"+m+"-"+day},today=()=>iso(new Date()),tomorrow=()=>iso(new Date(Date.now()+86400000)),uid=()=>crypto.randomUUID();
const seed=[{title:"Напомнить Уктаму купить молнии",due_date:today(),due_time:"08:00",priority:"high",is_done:true},{title:"Заехать на работу, напечатать 10 свитшотов для Тимура и забрать готовые изделия в машину",due_date:today(),due_time:"14:00",priority:"high",is_done:false},{title:"Встреча с представителем Госкомимущества",due_date:tomorrow(),due_time:"09:00",priority:"high",is_done:false},{title:"Поездка в центральный городской МИБ: выяснить вопросы и получить документы",due_date:tomorrow(),due_time:"10:30",priority:"high",is_done:false},{title:"Отправить документы МИБ в ChatGPT для анализа и подготовки юридической стратегии",due_date:null,due_time:null,priority:"high",is_done:false}];
function readTasks(){try{const x=JSON.parse(localStorage.getItem(STORE));if(Array.isArray(x))return x;const old=JSON.parse(localStorage.getItem("moy_pomoshnik_tasks_v1"));if(Array.isArray(old))return old.map(t=>({id:t.id&&String(t.id).length>20?t.id:uid(),title:t.title||t.text||"",due_date:t.due_date||null,due_time:t.due_time||t.time||null,priority:t.priority==="Высокий"?"high":t.priority==="Низкий"?"low":t.priority||"medium",is_done:t.is_done===true||t.status==="done"}))}catch{}return seed.map(t=>({...t,id:uid()}))}
let tasks=readTasks(),user=null,currentScreen="today",statusFilter="active",deferredInstall=null;
function say(s,bad=false){$("message").textContent=s;$("message").style.color=bad?"#c34d4d":"#378364"}
function saveLocal(){localStorage.setItem(STORE,JSON.stringify(tasks));render()}
function cloudRow(t){return{id:t.id,user_id:user.id,title:t.title,due_date:t.due_date||null,due_time:t.due_time||null,priority:t.priority||"medium",is_done:!!t.is_done,completed_at:t.is_done?(t.completed_at||new Date().toISOString()):null,source:"app",is_deleted:false}}
async function syncAll(){if(!user)return;const {error}=await db.from("tasks").upsert(tasks.map(cloudRow));if(error)throw new Error(error.message)}
async function loadCloud(){if(!user)return;const {data,error}=await db.from("tasks").select("id,title,due_date,due_time,priority,is_done,completed_at").eq("user_id",user.id).eq("is_deleted",false).order("due_date",{ascending:true,nullsFirst:false});if(error)throw new Error(error.message);if(data){tasks=data.map(r=>({id:r.id,title:r.title,due_date:r.due_date,due_time:r.due_time,priority:r.priority,is_done:r.is_done,completed_at:r.completed_at}));localStorage.setItem(STORE,JSON.stringify(tasks));render()}}
async function saveTask(task){tasks.unshift(task);localStorage.setItem(STORE,JSON.stringify(tasks));render();if(user){try{const {error}=await db.from("tasks").upsert(cloudRow(task));if(error)throw new Error(error.message);say("Сохранено и синхронизировано")}catch(e){say("Сохранено на телефоне. Облако: "+e.message,true)}}}
async function updateTask(task){task.completed_at=task.is_done?new Date().toISOString():null;localStorage.setItem(STORE,JSON.stringify(tasks));render();if(user){const {error}=await db.from("tasks").upsert(cloudRow(task));if(error)say("Изменение сохранено на телефоне, но не в облаке: "+error.message,true)}}
async function deleteTask(task){if(!confirm("Удалить это поручение?"))return;if(user){const {error}=await db.from("tasks").delete().eq("id",task.id).eq("user_id",user.id);if(error){say("Не удалось удалить из облака: "+error.message,true);return}}tasks=tasks.filter(t=>t.id!==task.id);localStorage.setItem(STORE,JSON.stringify(tasks));render()}
function fmtDate(d){if(!d)return"Без даты";const x=new Date(d+"T12:00:00");return x.toLocaleDateString("ru-RU",{day:"numeric",month:"short"})}
function isToday(t){return t.due_date===today()}function active(t){return!t.is_done}
function dayOffset(date){const a=new Date(today()+"T12:00:00"),b=new Date(date+"T12:00:00");return Math.round((b-a)/86400000)}
function parseNaturalDate(text){const s=text.toLowerCase().replace(/ё/g,"е");if(/\bпослезавтра\b/.test(s))return iso(new Date(Date.now()+2*86400000));if(/\bзавтра\b/.test(s))return tomorrow();if(/\bсегодня\b/.test(s))return today();const names={понедельник:1,вторник:2,среду:3,среда:3,четверг:4,пятницу:5,пятница:5,субботу:6,суббота:6,воскресенье:0,воскресенье:0};const m=s.match(/\b(?:в|на|к)\s+(понедельник|вторник|среду|среда|четверг|пятницу|пятница|субботу|суббота|воскресенье)\b/);if(m){const target=names[m[1]],d=new Date();let delta=(target-d.getDay()+7)%7;if(delta===0)delta=7;return iso(new Date(Date.now()+delta*86400000))}const numeric=s.match(/\b(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{4}))?\b/);if(numeric){const y=Number(numeric[3]||new Date().getFullYear()),dt=new Date(y,Number(numeric[2])-1,Number(numeric[1]),12);if(dt.getDate()===Number(numeric[1])&&dt.getMonth()===Number(numeric[2])-1)return iso(dt)}return null}

function taskCard(t){const card=document.createElement("article");card.className="task-card"+(t.is_done?" is-done":"");const cb=document.createElement("input");cb.type="checkbox";cb.className="task-check";cb.checked=!!t.is_done;cb.setAttribute("aria-label",t.is_done?"Отметить невыполненным":"Отметить выполненным");cb.onchange=()=>{t.is_done=cb.checked;updateTask(t)};const body=document.createElement("div");body.className="task-main";const title=document.createElement("div");title.className="task-title";title.textContent=t.title;const meta=document.createElement("div");meta.className="task-meta";const date=document.createElement("span");date.className="meta-pill"+(isToday(t)?" today":"");date.textContent=(t.due_time?t.due_time+" · ":"")+fmtDate(t.due_date);meta.append(date);if(t.priority==="high"){const p=document.createElement("span");p.className="meta-pill high";p.textContent="Высокий приоритет";meta.append(p)}if(t.is_done){const p=document.createElement("span");p.className="meta-pill done";p.textContent="Готово";meta.append(p)}body.append(title,meta);const del=document.createElement("button");del.className="task-delete";del.type="button";del.textContent="×";del.setAttribute("aria-label","Удалить");del.onclick=()=>deleteTask(t);card.append(cb,body,del);return card}
function renderList(id,arr,emptyText){const el=$(id);el.replaceChildren();if(!arr.length){const e=document.createElement("div");e.className="empty-state";e.innerHTML='<div class="empty-icon">✦</div>';const p=document.createElement("div");p.textContent=emptyText;e.append(p);el.append(e);return}arr.forEach(t=>el.append(taskCard(t)))}
function sortTasks(arr){return [...arr].sort((a,b)=>(a.due_date||"9999-12-31").localeCompare(b.due_date||"9999-12-31")||(a.due_time||"").localeCompare(b.due_time||""))}
function render(){const activeTasks=tasks.filter(active),doneTasks=sortTasks(tasks.filter(t=>t.is_done)),tday=today(),tm=tomorrow(),weekEnd=iso(new Date(Date.now()+6*86400000));const todayAll=sortTasks(activeTasks.filter(t=>t.due_date===tday)),todayDone=tasks.filter(t=>t.is_done&&t.due_date===tday).length,totalToday=todayAll.length+todayDone;const tomorrowTasks=sortTasks(activeTasks.filter(t=>t.due_date===tm)),weekTasks=sortTasks(activeTasks.filter(t=>t.due_date&&t.due_date>=tday&&t.due_date<=weekEnd));$("todaySub").textContent=new Date().toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"});$("tomorrowSub").textContent=new Date(Date.now()+86400000).toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"});$("dateLabel").textContent=new Date().toLocaleDateString("ru-RU",{day:"numeric",month:"long"}).toUpperCase();$("todayProgress").textContent=todayDone+" / "+totalToday;$("progressBar").style.width=(totalToday?Math.round(todayDone/totalToday*100):0)+"%";$("focusCaption").textContent=totalToday?(todayDone===totalToday?"План на сегодня выполнен.":"Выполнено "+todayDone+" из "+totalToday+"."):"На сегодня задач нет.";renderList("todayTasks",todayAll,"На сегодня поручений нет. Добавь задачу кнопкой ＋.");renderList("tomorrowTasks",tomorrowTasks,"На завтра задач пока нет.");renderList("weekTasks",weekTasks,"На ближайшие 7 дней задач нет.");let status=tasks.filter(t=>statusFilter==="done"?t.is_done:statusFilter==="planned"?!t.is_done&&t.due_date&&t.due_date>tday:statusFilter==="overdue"?!t.is_done&&t.due_date&&t.due_date<tday:!t.is_done&&(!t.due_date||t.due_date===tday));renderList("statusTasks",sortTasks(status),statusFilter==="done"?"Завершённых задач пока нет.":statusFilter==="planned"?"Будущих запланированных задач нет.":statusFilter==="overdue"?"Просроченных задач нет.":"Актуальных задач нет.");const q=$("search").value.trim().toLowerCase();renderList("allTasks",sortTasks(tasks.filter(t=>!q||t.title.toLowerCase().includes(q))),"Задач пока нет.");$("activeBadge").style.display=activeTasks.length?"block":"none"}
function go(screen){currentScreen=screen;document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("active",s.id==="screen-"+screen));document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("selected",b.dataset.screen===screen));window.scrollTo({top:0,behavior:"instant"})}
document.querySelectorAll("[data-screen]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.screen)));document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));document.querySelectorAll("[data-status-filter]").forEach(b=>b.addEventListener("click",()=>{statusFilter=b.dataset.statusFilter;document.querySelectorAll("[data-status-filter]").forEach(x=>x.classList.toggle("selected",x===b));render()}));
function openModal(id){$(id).classList.remove("hidden")}function closeModal(id){$(id).classList.add("hidden")}document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>closeModal(b.dataset.close));document.querySelectorAll(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal(m.id)}));
$("addBtn").onclick=()=>{ $("taskForm").reset();$("taskDate").value=currentScreen==="today"?today():currentScreen==="tomorrow"?tomorrow():"";$("taskDate").dataset.auto="";openModal("taskModal");setTimeout(()=>$("taskTitle").focus(),100)};
function applyDateFromText(){const text=$("taskTitle").value;const parsed=parseNaturalDate(text);if(parsed){$("taskDate").value=parsed;$("taskDate").dataset.auto="1";$("voiceStatus").textContent="Дата определена из текста: "+new Date(parsed+"T12:00:00").toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long"})+". Проверь перед сохранением."}}
$("taskTitle").addEventListener("input",applyDateFromText);$("taskDate").addEventListener("change",()=>{$("taskDate").dataset.auto=""});
$("taskForm").onsubmit=async e=>{e.preventDefault();const title=$("taskTitle").value.trim();if(!title)return;const b=$("saveTaskBtn");b.disabled=true;b.textContent="Сохраняю…";const inferred=parseNaturalDate(title);const task={id:uid(),title,due_date:inferred||$("taskDate").value||null,due_time:$("taskTime").value||null,priority:$("taskPriority").value,is_done:false};await saveTask(task);b.disabled=false;b.textContent="Сохранить поручение";closeModal("taskModal");$("taskForm").reset();go(task.due_date===today()?"today":task.due_date===tomorrow()?"tomorrow":"week")};
$("search").oninput=render;
$("profileBtn").onclick=()=>openModal("profileModal");
function authUI(){const logged=!!user;$("cloudDot").classList.toggle("online",logged);$("authStatus").textContent=logged?"Облако подключено: "+user.email:"Данные сохраняются на этом телефоне. Войди, чтобы синхронизировать их."; $("authFields").classList.toggle("hidden",logged);$("logout").classList.toggle("hidden",!logged)}
async function auth(mode){const email=$("email").value.trim(),password=$("password").value;if(!email||password.length<8){say("Введи почту и пароль не короче 8 символов",true);return}const b=$(mode);b.disabled=true;say("Подключаю аккаунт…");try{const r=mode==="signup"?await db.auth.signUp({email,password}):await db.auth.signInWithPassword({email,password});if(r.error)throw new Error(r.error.message);if(mode==="signup"&&!r.data.session){say("Аккаунт создан. Подтверди почту по письму, затем войди.");return}user=r.data.user;authUI();await loadCloud();say("Облако подключено")}catch(e){say(e.message,true)}finally{b.disabled=false}}
$("login").onclick=()=>auth("login");$("signup").onclick=()=>auth("signup");$("logout").onclick=async()=>{await db.auth.signOut();user=null;authUI();say("Вышел. Локальные задачи остались на телефоне.")};
$("forgot").onclick=async()=>{const email=$("email").value.trim();if(!email){say("Сначала введи электронную почту",true);return}const r=await api("/auth/v1/recover?redirect_to="+encodeURIComponent(location.origin+location.pathname),{method:"POST",body:JSON.stringify({email})});say(r.error?"Не удалось отправить письмо: "+r.error.message:"Если адрес зарегистрирован, письмо отправлено. Проверь почту и спам.",!!r.error)};
$("saveNewPassword").onclick=async()=>{const p=$("newPassword").value;if(p.length<8){say("Пароль должен содержать не менее 8 символов",true);return}const r=await api("/auth/v1/user",{method:"PUT",body:JSON.stringify({password:p})});if(r.error){say(r.error.message,true);return}session=null;localStorage.removeItem(AUTHSTORE);$("passwordReset").classList.add("hidden");history.replaceState(null,"",location.pathname);say("Пароль изменён. Войди с новым паролем.")};
(function(){const p=new URLSearchParams(location.hash.slice(1));if(p.get("type")==="recovery"&&p.get("access_token")){session={access_token:p.get("access_token"),refresh_token:p.get("refresh_token")||null};localStorage.setItem(AUTHSTORE,JSON.stringify(session));$("passwordReset").classList.remove("hidden");openModal("profileModal");say("Ссылка подтверждена. Придумай новый пароль.")}})();
let activeRecognition=null,voiceFinalText="";
function setVoiceStatus(s){$("voiceStatus").textContent=s}
function stopVoice(){if(activeRecognition){try{activeRecognition.stop()}catch{}}}
function cleanSpeechText(s){
 return s.replace(/\\s+/g," ").replace(/\\b([\\p{L}\\p{N}]+)(\\s+\\1\\b)+/giu,"$1").trim();
}
$("voiceBtn").onclick=()=>{
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){setVoiceStatus("Голосовой ввод не поддерживается. Используй микрофон клавиатуры Gboard.");return}
 if(activeRecognition){stopVoice();return}
 const rec=new SR();activeRecognition=rec;rec.lang="ru-RU";rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;
 rec.onstart=()=>{$("voiceBtn").classList.add("listening");$("voiceBtn").textContent="■";setVoiceStatus("Слушаю. Говори короткими фразами, делая паузы. Нажми ■, когда закончишь.");};
 rec.onresult=e=>{
  const finals=[],interims=[];
  for(let i=0;i<e.results.length;i++){
   const item=e.results[i],part=item[0]&&item[0].transcript||"";
   if(item.isFinal){if(part.trim())finals.push(part.trim())}
   else if(part.trim())interims.push(part.trim());
  }
  // Rebuild from the browser's complete result list instead of appending event fragments.
  voiceFinalText=cleanSpeechText(finals.join(" "));
  $("voiceText").value=cleanSpeechText(voiceFinalText+(interims.length?" "+interims.join(" "):""));
  setVoiceStatus(interims.length?"Распознаю речь…":"Фраза распознана. Продолжай или останови диктовку.");
 };
 rec.onerror=e=>{setVoiceStatus("Ошибка распознавания: "+e.error+". Сохрани уже распознанный текст или попробуй микрофон Gboard.");};
 rec.onend=()=>{if(activeRecognition===rec)activeRecognition=null;$("voiceBtn").classList.remove("listening");$("voiceBtn").textContent="🎙";voiceFinalText=cleanSpeechText($("voiceText").value);$("voiceText").value=voiceFinalText;if(voiceFinalText)setVoiceStatus("Диктовка остановлена. Проверь текст перед разбором.");};
 try{rec.start()}catch(e){activeRecognition=null;setVoiceStatus("Не удалось включить микрофон: "+e.message)}
};
$("voiceText").addEventListener("input",()=>{voiceFinalText=$("voiceText").value});
function splitNarrative(raw){
 let s=raw.replace(/\s+/g," ").trim();
 s=s.replace(/\s+(?=(?:потом|затем|дальше|после этого|ещ[её] нужно|ещ[её] надо|также нужно|также надо|не забудь|отдельно нужно)\b)/gi,". ");
 return s.split(/[.!?;]+/).map(x=>x.trim().replace(/^(?:и\s+)?(?:потом|затем|дальше|после этого|ещ[её] нужно|ещ[её] надо|также нужно|также надо|не забудь|отдельно нужно)\s*/i,"").trim()).filter(x=>x.length>=4);
}
function parseTaskTime(s){
 let m=s.match(/\b(?:в|к|на)\s+(\d{1,2})(?:[:.](\d{2}))\b/i);
 if(!m)m=s.match(/\b(?:в|к)\s+(\d{1,2})\s*(?:час(?:а|ов)?)\s*(?:(\d{1,2})\s*мин(?:уты|ут)?)?/i);
 if(!m)return null;const hh=Number(m[1]),mm=Number(m[2]||0);return hh<24&&mm<60?String(hh).padStart(2,"0")+":"+String(mm).padStart(2,"0"):null;
}
$("saveNarrativeBtn").onclick=async()=>{
 stopVoice();
 const raw=$("voiceText").value.trim();if(!raw){setVoiceStatus("Сначала надиктуй или вставь рассказ.");return}
 const parts=splitNarrative(raw);
 if(!parts.length){setVoiceStatus("Не удалось выделить поручения. Попробуй разделить их паузами или точками.");return}
 const preview=parts.map((p,i)=>{const d=parseNaturalDate(p),t=parseTaskTime(p);return (i+1)+". "+p+(d?" — "+fmtDate(d):"")+(t?", "+t:"")}).join("\n");
 if(!confirm("Найдено поручений: "+parts.length+". Проверь список:\n\n"+preview+"\n\nСохранить отдельными задачами?"))return;
 const created=parts.map(p=>({id:uid(),title:p.slice(0,300),due_date:parseNaturalDate(p),due_time:parseTaskTime(p),priority:/срочно|сегодня|обязательно|важно/i.test(p)?"high":"medium",is_done:false}));
 for(const task of created)await saveTask(task);
 $("voiceText").value="";voiceFinalText="";setVoiceStatus("Сохранено отдельных поручений: "+created.length+". Даты и время проверь в списке.");
 closeModal("taskModal");go("today");
};
function startReminderWatcher(){if(!("Notification"in window)||Notification.permission!=="granted"||window.__moyReminderTimer)return;window.__moyReminderTimer=setInterval(()=>{const now=new Date(),key=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0")+" "+String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");tasks.filter(t=>!t.is_done&&t.due_date===today()&&t.due_time===key.slice(11)).forEach(t=>{const k="moy_notified_"+t.id+"_"+key;if(!sessionStorage.getItem(k)){new Notification("МОЙ ПОМОЩНИК",{body:t.title,icon:"./icon.svg"});sessionStorage.setItem(k,"1")}})},20000)}
$("notifyBtn").onclick=async()=>{if(!("Notification"in window)){say("Уведомления не поддерживаются этим браузером",true);return}const p=await Notification.requestPermission();if(p==="granted")startReminderWatcher();say(p==="granted"?"Уведомления включены. Напоминания работают, пока приложение открыто.":"Разрешение на уведомления не предоставлено.",p!=="granted")};if("Notification"in window&&Notification.permission==="granted")startReminderWatcher();
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("installBtn").classList.remove("hidden")});$("installBtn").onclick=async()=>{if(!deferredInstall){say("В Chrome открой меню ⋮ и выбери «Установить приложение» или «Добавить на главный экран».");return}deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$("installBtn").classList.add("hidden")};window.addEventListener("appinstalled",()=>$("installBtn").classList.add("hidden"));
$("export").onclick=()=>{const blob=new Blob([JSON.stringify(tasks,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="moy-pomoshnik-backup.json";a.click();URL.revokeObjectURL(url)};
$("import").onchange=e=>{const f=e.target.files[0];if(!f)return;const reader=new FileReader();reader.onload=async()=>{try{const x=JSON.parse(reader.result);if(!Array.isArray(x))throw new Error("Неверный формат");tasks=x.map(t=>({...t,id:t.id||uid()}));localStorage.setItem(STORE,JSON.stringify(tasks));render();if(user)await syncAll();say("Импорт завершён")}catch(err){say("Не удалось импортировать файл: "+err.message,true)}};reader.readAsText(f)};
(async()=>{authUI();const {data}=await db.auth.getSession();if(data.session){user=data.session.user;authUI();try{await loadCloud()}catch(e){say("Облако недоступно: "+e.message,true)}}render();go("today");if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{})})();
