(function boot(){
"use strict";
const M=window.MynotesModel,$=id=>document.getElementById(id),main=$("main"),editor=$("editor");
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const attr=esc, uniq=xs=>[...new Set(xs.filter(Boolean))], all=()=>data.tasks, open=()=>all().filter(M.open), visible=()=>all().filter(t=>!t.archived), day=()=>M.localDay();
let data,view="overview",filter={},layout="list",focusId=null,query="",toastTimer,installEvent,draft=null,original=null,dragId=null,filtersOpen=false,drawerTrigger=null,settingsReturn=null,pinCode="";
const svg=(name,cls="ico")=>`<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const nav=[["overview","الرئيسية","home"],["today","تركيز اليوم","today"],["tasks","جميع البنود","tasks"],["projects","المشاريع المفتوحة","projects"],["decisions","القرارات المعلقة","decisions"],["followups","المتابعات","followups"],["ideas","أفكار المستقبل","ideas"],["done","المكتمل","done"],["analytics","التحليل والتقدم","analytics"],["archive","الأرشيف","archive"]];
const selectedProjectTasks=new Set();let pickingProjectTasks=false;
const navSections=[["مساحة العمل",nav.slice(0,3)],["التنظيم",nav.slice(3,7)],["السجل",nav.slice(7)]];
const mobile=matchMedia("(max-width: 820px)");
const description={overview:"رؤية واحدة لما يحتاج انتباهك، دون ضجيج.",today:"اختر ما يستحق وقتك الآن. لا تخلط بين العاجل وكل ما هو مفتوح.",tasks:"السجل الكامل، مع تصفية وبحث وتنظيم مرن.",projects:"مجموعات العمل ذات البنود المفتوحة. افتح مجموعة لمراجعة تفاصيلها.",decisions:"قرارات تحتاج حسمها قبل الانتقال إلى التنفيذ.",followups:"بنود المتابعة والتحقق من الإغلاق، دون افتراض عدم تنفيذها.",ideas:"مساحة للأفكار والمقترحات، بعيدا عن قائمة التنفيذ اليومي.",done:"إنجازات مسجلة فعليا، مع إمكانية إعادة فتحها.",analytics:"تقدم موثق من نشاطك المحلي، وليس تقديرا للإنجاز السابق.",archive:"بنود محفوظة خارج مساحة العمل النشطة."};
function toast(s){$("toast").textContent=s;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,3500)}
function save(){try{M.storage.save(data);return true}catch(e){toast(`تعذر الحفظ المحلي: ${e.message}`);return false}}
function transact(fn){const backup=structuredClone(data);try{fn();if(!save()){data=backup;return false}render();return true}catch(e){data=backup;toast(e.message);return false}}
try{data=M.storage.load()}catch(e){data=M.normalize(window.MYNOTES_SEED);toast("تعذر قراءة البيانات المحلية. استعد نسخة احتياطية إن وجدت.")}
function get(id){return all().find(t=>t.id===id)}
function count(v){switch(v){case"today":return todayTasks().length;case"tasks":return visible().length;case"projects":return projectGroups().length;case"decisions":return open().filter(t=>t.type==="decision"||t.status==="decision").length;case"followups":return open().filter(t=>t.type==="followup"||t.status==="review").length;case"ideas":return open().filter(t=>t.type==="idea"||t.status==="idea").length;case"done":return visible().filter(t=>t.status==="done").length;case"archive":return all().filter(t=>t.archived).length;default:return null}}
function projectGroups(){return uniq(open().map(t=>t.project)).map(p=>({name:p,items:visible().filter(t=>t.project===p)})).sort((a,b)=>Math.max(...b.items.filter(M.open).map(t=>M.score(t,all())))-Math.max(...a.items.filter(M.open).map(t=>M.score(t,all()))))}
function todayTasks(){return open().filter(t=>t.focus||t.due===day()||M.overdue(t))}
function resetProjectSelection(){selectedProjectTasks.clear();pickingProjectTasks=false}
function setView(v,f={},resetSearch=true){resetProjectSelection();view=v;filter=f;focusId=null;filtersOpen=Object.keys(f).length>0;if(resetSearch){query="";$("search").value="";setSearch(false)}const wasOpen=$("sidebar").classList.contains("open");setDrawer(false);render();main.scrollTop=0;if(wasOpen)main.focus()}
function renderNav(){
  const active=focusId?null:view;
  const buttons=navSections.map(([group,items])=>`<section class="nav-group"><div class="navlabel">${group}</div>${items.map(([v,label,icon])=>`<button data-act="view" data-view="${v}" class="${active===v?"active":""}" ${active===v?'aria-current="page"':""}>${svg(icon)}<span>${label}</span>${count(v)?`<span class="count" dir="ltr">${count(v)}</span>`:""}</button>`).join("")}</section>`).join("");
  if($("nav").innerHTML!==buttons){const old=document.activeElement.dataset?.view;$("nav").innerHTML=buttons;if(old)$("nav").querySelector(`[data-view="${old}"]`)?.focus()}
  $("currentView").textContent=nav.find(x=>x[0]===view)?.[1]||(view==="settings"?"الإعدادات":"الرئيسية");
  $("settingsLink").setAttribute("aria-current",view==="settings"?"page":"false");
  $("mobileSettings").setAttribute("aria-pressed",String(view==="settings"));
}
const themeName=()=>document.documentElement.dataset.theme==="dark"?"داكن":"فاتح";
function settingsPage(){
  const row=(action,icon,title,desc,end=svg("arrow","ico settings-chevron"))=>`<button type="button" class="setting-row" data-act="${action}"><span class="setting-icon">${svg(icon)}</span><span class="setting-text"><strong>${title}</strong><small>${desc}</small></span><span class="setting-end">${end}</span></button>`;
  return `<div class="settings-page"><button class="text-link settings-back" data-act="settings-back">${svg("arrow")} رجوع</button>
    <div class="head"><div><h1>الإعدادات</h1><p>تحكم بالمظهر، التذكيرات، والبيانات على هذا الجهاز.</p></div></div>
    <div class="settings-grid">
      <section class="panel settings-panel"><h2>التجربة</h2>
       ${row("theme","theme","المظهر","بدّل بين الفاتح والداكن",`<span class="setting-state" id="themeState">${themeName()}</span>`)}
       ${row("reminders","today","إشعارات التذكير","تعمل أثناء فتح التطبيق")}
       ${row("install","download","تثبيت التطبيق","أضف Mynotes إلى الشاشة الرئيسية")}
      </section>
      <section class="panel settings-panel"><h2>البيانات والخصوصية</h2>
       ${row("export","download","نسخة احتياطية","تنزيل كل بنودك بصيغة JSON")}
       ${row("restore","upload","استعادة البيانات","استيراد نسخة بعد تأكيد الاستبدال")}
       ${row("lock","lock","قفل الواجهة","اطلب رمز الدخول من جديد")}
      </section>
    </div>
    <div class="settings-brand"><img src="./icon.svg?v=3" width="38" height="38" alt=""><div><strong dir="ltr">Mynotes</strong><small>مساحة لما يهمك. بياناتك تحفظ على هذا الجهاز.</small></div></div>
  </div>`;
}
function openSettings(){
  if($("shell").inert||view==="settings")return;
  settingsReturn={view,filter:{...filter},query,filtersOpen,top:main.scrollTop};
  setView("settings");main.focus();
}
function backFromSettings(){
  const previous=settingsReturn;
  settingsReturn=null;
  if(!previous){setView("overview");main.focus();return}
  query=previous.query;$("search").value=query;
  setView(previous.view,previous.filter,false);
  filtersOpen=previous.filtersOpen;render();main.scrollTop=previous.top;main.focus();
}
function setDrawer(open,trigger){
  if(open&&!mobile.matches)return;
  const sidebar=$("sidebar"),wasOpen=sidebar.classList.contains("open");
  if(open)drawerTrigger=trigger||$("menu");
  sidebar.classList.toggle("open",open);
  sidebar.inert=mobile.matches&&!open;
  $("scrim").hidden=!open;
  $("workspace").inert=open;
  $("menu").setAttribute("aria-expanded",String(open));
  if(open)$("closeMenu").focus();
  else if(wasOpen){drawerTrigger?.focus();drawerTrigger=null}
}
function setSearch(open,focus=false){
  $("workspace").classList.toggle("searching",open);
  if(open)$("search").focus();
  else if(focus&&mobile.matches)$("mobileSearch").focus();
}
function heading(extra=""){const n=nav.find(x=>x[0]===view)||nav[0];return `<div class="head"><div><h1>${n[1]}</h1><p>${description[view]}</p></div>${extra}</div>`}
function pill(t){return `<span class="tag ${attr(t.priority)}">${esc(M.priorities[t.priority])}</span>`}
function task(t,compact=false){const done=t.status==="done",blocked=M.blocked(t,all());return `<article class="task" draggable="${layout==="kanban"&&!t.archived}" data-task="${attr(t.id)}"><button class="tick ${done?"checked":""}" data-act="toggle" data-id="${attr(t.id)}" title="${done?"إعادة فتح":"إكمال"}" aria-label="${done?"إعادة فتح":"إكمال"} ${attr(t.id)}">${done?"✓":""}</button><button class="taskbody" data-act="edit" data-id="${attr(t.id)}"><div class="tasktitle" dir="auto">${esc(t.title)}</div><div class="meta"><span class="task-id" dir="ltr">#${esc(t.id)}</span>${pill(t)}<span>${esc(M.statuses[t.status])}</span>${compact?"":`<span>${esc(t.project||t.category)}</span>`}${t.progressKnown?`<span dir="ltr">${t.progress}%</span>`:""}${t.due?`<span class="${M.overdue(t)?"critical":""}" dir="ltr">${esc(t.due)}</span>`:""}${t.reminder?`<span title="${attr(t.reminder)}">◷ تذكير</span>`:""}${blocked?`<span class="tag">معطلة بتبعية</span>`:""}${t.focus?`<span class="teal">◎ اليوم</span>`:""}${t.archived?`<span class="tag">مؤرشف</span>`:""}</div></button>${pickingProjectTasks&&canPickProject()&&M.open(t)?`<label class="pick-project-task" title="تحديد البند"><input type="checkbox" data-project-pick="${attr(t.id)}" aria-label="تحديد البند ${attr(t.title)}" ${selectedProjectTasks.has(t.id)?"checked":""}></label>`:""}<button class="icon" title="وضع التركيز" aria-label="وضع التركيز" data-act="focus" data-id="${attr(t.id)}">◎</button></article>`}
const empty=(title="لا توجد بنود هنا",msg="غيّر عوامل التصفية أو أضف بندا جديدا.")=>`<div class="empty"><strong>${title}</strong>${msg}</div>`;
function rows(items,compact=false){return items.length?items.map(t=>task(t,compact)).join(""):empty()}
function metric(label,value,key,hint){return `<button class="metric" data-act="metric" data-key="${key}"><span class="l">${label}<span>↗</span></span><span class="v" dir="ltr">${value}</span><small>${hint}</small></button>`}
function bar(p){return `<div class="bar"><i style="width:${Math.max(0,Math.min(100,p))}%"></i></div>`}
function byCategory(){return uniq(visible().map(t=>t.category)).map(c=>{const ts=visible().filter(t=>t.category===c);return `<button class="category" data-act="category" data-value="${attr(c)}"><span title="${attr(c)}">${esc(c)}</span><span dir="ltr">${M.completion(ts)}% · ${ts.filter(t=>t.status==="done").length}/${ts.length}</span>${bar(M.completion(ts))}</button>`}).join("")||empty()}
function weekly(){const dates=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return M.localDay(d)});const counts=dates.map(d=>visible().filter(t=>t.status==="done"&&t.completedAt&&M.localDay(t.completedAt)===d).length);const max=Math.max(1,...counts);return `<div class="chart">${dates.map((d,i)=>`<button data-act="week" data-day="${d}" title="${d}: ${counts[i]} مكتمل"><strong>${counts[i]}</strong><i style="height:${counts[i]/max*75+2}%"></i><span dir="ltr">${d.slice(5)}</span></button>`).join("")}</div><small>آخر 7 أيام · ${counts.reduce((a,b)=>a+b,0)} إغلاق مسجل</small>`}
function overview(){
 const v=visible(),o=open(),groups=projectGroups(),recs=M.recommend(all()).slice(0,5),critical=o.filter(t=>t.priority==="critical").length,late=o.filter(M.overdue).length;
 const summary=metric("التقدم المسجل",`${M.completion(v)}%`,"progress",`${M.known(v)} من ${v.length} بتقدم معلوم`)+metric("بنود مفتوحة",o.length,"pending","بانتظار المتابعة أو التنفيذ")+metric("مشاريع مفتوحة",groups.length,"projects","مجموعات عمل نشطة")+metric("قرارات معلقة",count("decisions"),"decisions","تحتاج إلى حسم")+metric("أولويات حرجة",critical,"critical","أولوية قابلة للتعديل")+metric("متأخرة",late,"overdue","بمواعيد استحقاق مسجلة")+metric("مكتمل",count("done"),"done","إغلاق موثق")+metric("تركيز اليوم",todayTasks().length,"today","مثبت أو مستحق أو متأخر");
 return `<div class="home">
  <header class="home-hero"><div class="hero-copy"><div class="eyebrow"><span></span> مساحة العمل الشخصية</div><h1>مساحتك، بوضوح.</h1><p>أفكارك ومشاريعك ومتابعاتك، في مكان واحد.</p></div>
    <div class="quick-links"><button class="btn" data-act="view" data-view="today">${svg("today")} تركيز اليوم</button><button class="btn" data-act="view" data-view="tasks">${svg("tasks")} جميع البنود</button></div>
  </header>
  <div class="home-grid">
    <section class="panel now"><div class="section-label">أولوية العمل</div><h2>ما يستحق انتباهك الآن</h2><p class="muted">اقتراحات مبنية على الأولوية والاستحقاق والتبعيات.</p><div class="task-list">${rows(recs,true)}</div><button class="text-link" data-act="view" data-view="today">افتح تركيز اليوم ${svg("arrow")}</button></section>
    <section class="panel home-projects"><div class="section-label">مسارات العمل</div><h2>المشاريع المفتوحة</h2>${groups.slice(0,5).map(g=>projectCard(g,true)).join("")||empty()}<button class="text-link" data-act="view" data-view="projects">كل المشاريع ${svg("arrow")}</button></section>
    <details class="panel home-summary"><summary><div><div class="section-label">نظرة بالأرقام</div><h2>ملخص مساحة العمل</h2></div><span>${o.length} بند مفتوح ${svg("arrow")}</span></summary><div class="metrics">${summary}</div><div class="summary-grid"><section><h3>التقدم حسب المجال</h3>${byCategory()}</section><section><h3>الإنتاجية الأسبوعية</h3>${weekly()}</section></div></details>
  </div></div>`
}
function projectCard(g,compact=false){
 const o=g.items.filter(M.open),crit=o.filter(t=>t.priority==="critical").length;
 const name=esc(g.name),value=attr(g.name);
 if(compact)return `<button class="category" data-act="project" data-value="${value}"><span dir="auto">${name}</span><span class="muted">${o.length} مفتوح${crit?` · ${crit} حرجة`:""}</span>${bar(M.completion(g.items))}</button>`;
 return `<article class="panel project-card"><button class="project project-detail" data-act="project" data-value="${value}"><strong class="project-name" dir="auto">${name}</strong><span class="muted">${o.length} مفتوح${crit?` · ${crit} حرجة`:""}</span>${bar(M.completion(g.items))}<small>${M.completion(g.items)}% تقدم مسجل · ${g.items.length-o.length} مكتمل</small></button><button class="project-complete" data-act="complete-project" data-value="${value}" aria-label="إكمال المشروع: ${value}">${svg("done")}<span>إكمال المشروع</span></button></article>`;
}
function completeProject(name,ids=null){
 if(typeof name!=="string"||!name.trim())return;
 // Plan the change without touching data. Internal dependencies can be completed
 // first; dependencies outside the project still enforce the existing rule.
 let pending=open().filter(t=>t.project===name&&(!ids||ids.has(t.id)));
 if(!pending.length)return;
 const done=new Set(all().filter(t=>t.status==="done").map(t=>t.id)),ready=[];
 while(pending.length){
  const wave=pending.filter(t=>t.dependencies.every(id=>done.has(id)));
  if(!wave.length)break;
  for(const t of wave){ready.push(t);done.add(t.id)}
  pending=pending.filter(t=>!done.has(t.id));
 }
 if(!ready.length)return toast("ما بنقدر نكمل المشروع قبل إقفال التبعيات غير المكتملة.");
 const remaining=pending.length?`
سيبقى ${pending.length} بند مفتوح بسبب تبعيات غير مكتملة.`:"";
 if(!confirm(`إكمال ${ready.length} من بنود «${name}»؟${remaining}`))return;
 if(transact(()=>{for(const t of ready){M.transition(t,"done");M.record(t,"إكمال من بطاقة المشروع")}})){
  if(!pending.length&&!ids)main.focus();
  if(ids){main.querySelector("[data-act=select-project-all]")?.focus();toast(pending.length?`تم إكمال ${ready.length} بند. بقي ${pending.length} بانتظار التبعيات.`:`تم إكمال ${ready.length} من البنود المحددة.`);return}
  toast(pending.length?`تم إكمال ${ready.length} بند. بقي ${pending.length} بانتظار التبعيات.`:`تم إكمال «${name}» وكل بنوده المفتوحة.`);
 }
}
function scope(){let a=query?all():view==="archive"?all().filter(t=>t.archived):visible();if(view==="today")a=todayTasks();if(view==="decisions")a=a.filter(t=>M.open(t)&&(t.type==="decision"||t.status==="decision"));if(view==="followups")a=a.filter(t=>M.open(t)&&(t.type==="followup"||t.status==="review"));if(view==="ideas")a=a.filter(t=>M.open(t)&&(t.type==="idea"||t.status==="idea"));if(view==="done")a=a.filter(t=>t.status==="done");return a}
function filtered(a=scope(),except=""){return a.filter(t=>(!query||M.matches(t,query))&&Object.entries(filter).every(([k,v])=>!v||k==="sort"||k===except||(k==="open"?M.open(t):k==="overdue"?M.overdue(t):k==="week"?!!t.completedAt&&M.localDay(t.completedAt)===v:k==="known"?t.progressKnown:k==="blocked"?M.blocked(t,all()):String(t[k])===String(v))))}
function sort(items){const f=filter.sort;return [...items].sort((a,b)=>f==="id"?a.id.localeCompare(b.id):f==="due"?(a.due||"9999").localeCompare(b.due||"9999"):f==="recent"?(b.updatedAt||"").localeCompare(a.updatedAt||""):M.score(b,all())-M.score(a,all())||a.id.localeCompare(b.id))}
function selectFilter(k,label,opts){return `<select aria-label="${label}" data-filter="${k}"><option value="">${label}</option>${opts.map(([v,l])=>`<option value="${attr(v)}" ${filter[k]===v?"selected":""}>${esc(l)}</option>`).join("")}</select>`}
function filters(){const a=scope();const opts=k=>uniq(a.filter(t=>k==="category"||!filter.category||t.category===filter.category).filter(t=>k!=="subcategory"||!filter.project||t.project===filter.project).map(t=>t[k])).map(x=>[x,x]);return `<div class="filters ${filtersOpen?"expanded":""}"><button class="btn filter-toggle" data-act="filters" aria-controls="filterFields" aria-expanded="${filtersOpen}">${svg("filter")} تصفية ${Object.values(filter).filter(Boolean).length||""}</button><div class="filter-fields" id="filterFields">${selectFilter("category","كل المجالات",opts("category"))}${selectFilter("project","كل المشاريع",opts("project"))}${selectFilter("subcategory","كل الفئات الفرعية",opts("subcategory"))}${selectFilter("priority","كل الأولويات",Object.entries(M.priorities))}${selectFilter("status","كل الحالات",Object.entries(M.statuses))}${selectFilter("type","كل الأنواع",Object.entries(M.types))}<select data-sort aria-label="الترتيب"><option value="">الأهم أولا</option>${[["id","رقم البند"],["due","الاستحقاق"],["recent","آخر تحديث"]].map(([v,l])=>`<option value="${v}" ${filter.sort===v?"selected":""}>${l}</option>`).join("")}</select><button class="btn" data-act="clear">مسح الفلاتر</button></div><div class="seg" role="group" aria-label="طريقة العرض">${[["list","قائمة"],["kanban","لوحة"],["matrix","مصفوفة"]].map(([k,l])=>`<button data-act="layout" data-value="${k}" aria-pressed="${layout===k}" class="${layout===k?"active":""}">${l}</button>`).join("")}</div></div>`}
const canPickProject=()=>view==="tasks"&&Boolean(filter.project);
function projectSelection(items){
 const selectable=items.filter(M.open);
 const ids=new Set(selectable.map(t=>t.id));
 for(const id of selectedProjectTasks)if(!ids.has(id))selectedProjectTasks.delete(id);
 if(!selectable.length)return "";
 const count=selectedProjectTasks.size;
 return `<section class="project-selection" aria-label="تحديد بنود المشروع"><div class="selection-project"><strong dir="auto">${esc(filter.project)}</strong><small>${selectable.length} بند مفتوح ظاهر</small></div><div class="selection-actions"><button class="btn" data-act="select-project-all">${svg("done")} ${count===selectable.length?"إلغاء تحديد الكل":"تحديد الكل"}</button>${pickingProjectTasks?`<button class="btn" data-act="hide-project-selection">إلغاء</button><button class="primary" data-act="finish-project-selection" ${count?"":"disabled"}>إكمال المحدد <span dir="ltr">(${count})</span></button>`:""}</div></section>`;
}
function selectAllProject(){
 if(!canPickProject())return;
 const selectable=filtered(scope()).filter(M.open);
 if(!selectable.length)return;
 const clear=selectedProjectTasks.size===selectable.length&&selectable.every(t=>selectedProjectTasks.has(t.id));
 selectedProjectTasks.clear();
 pickingProjectTasks=!clear;
 if(!clear)for(const t of selectable)selectedProjectTasks.add(t.id);
 render();main.querySelector("[data-act=select-project-all]")?.focus();
}
function updateSelectionToggle(el){
 if(!pickingProjectTasks||!canPickProject())return;
 if(el.checked)selectedProjectTasks.add(el.dataset.projectPick);else selectedProjectTasks.delete(el.dataset.projectPick);
 const finish=main.querySelector("[data-act=finish-project-selection]");
 if(finish){finish.disabled=!selectedProjectTasks.size;finish.querySelector("span").textContent=`(${selectedProjectTasks.size})`}
 const toggle=main.querySelector("[data-act=select-project-all]");
 if(toggle)toggle.innerHTML=svg("done")+" "+(selectedProjectTasks.size===filtered(scope()).filter(M.open).length?"إلغاء تحديد الكل":"تحديد الكل");
}
function listContent(){const a=sort(filtered(scope()));const selection=canPickProject()?projectSelection(a):"";let body;if(layout==="kanban"){body=`<div class="board">${Object.entries(M.statuses).map(([s,l])=>`<section class="lane" data-lane="${s}"><h3>${l} · ${a.filter(t=>t.status===s).length}</h3>${rows(a.filter(t=>t.status===s),true)}</section>`).join("")}</div>`}else if(layout==="matrix"){body=`<div class="matrix">${[[true,true,"نفّذ الآن"],[false,true,"خطط له"],[true,false,"فوّض أو اختصر"],[false,false,"أجّل أو استبعد"]].map(([u,i,l])=>{const ts=a.filter(t=>M.urgent(t)===u&&M.important(t)===i);return `<section class="panel"><h2>${l} · ${ts.length}</h2><small>${u?"عاجل":"غير عاجل"} · ${i?"مهم":"غير مهم"}</small>${rows(ts,true)}</section>`}).join("")}</div>`}else body=`<section class="panel">${rows(a)}</section>`;return selection+`<div class="meta" style="margin:0 0 12px">${a.length} بند${query?` · نتائج البحث عن «${esc(query)}»`:""}${filter.overdue?" · متأخرة":""}${filter.week?` · ${esc(filter.week)}`:""}${filter.known?" · تقدم معلوم":""}${filter.open?" · مفتوحة":""}</div>${body}`}
function today(){const selected=todayTasks(),recommend=M.recommend(all()).filter(t=>!selected.some(x=>x.id===t.id)).slice(0,6);return heading(`<button class="btn" data-act="view" data-view="tasks">كل البنود</button>`)+`<div class="dash"><section class="panel"><h2>خطتي اليوم · ${selected.length}</h2><p class="muted">ثبت البنود التي تريد العمل عليها. تظهر المواعيد المسجلة تلقائيا.</p>${rows(selected,true)}</section><section class="panel"><h2>اقتراحات للبدء</h2>${recommend.map(t=>`<article class="task"><button class="taskbody" data-act="edit" data-id="${attr(t.id)}"><div class="tasktitle" dir="auto">${esc(t.title)}</div><div class="meta">${pill(t)} · ${esc(t.project)}</div></button><button class="btn" data-act="pin" data-id="${attr(t.id)}">إضافة لليوم</button></article>`).join("")||empty()}</section></div>`}
function analytics(){const v=visible(),n=M.known(v);return heading(`<button class="btn" data-act="export">تصدير JSON ↓</button>`)+`<div class="metrics">${metric("التقدم المسجل",`${M.completion(v)}%`,"progress",`${n}/${v.length} معلوم`)}${metric("الإغلاقات المسجلة",count("done"),"done","مكتملة")}${metric("العمل المفتوح",open().length,"pending","غير مكتملة")}${metric("تبعيات غير منجزة",open().filter(t=>M.blocked(t,all())).length,"blocked","تحتاج إزالة العائق")}</div><div class="dash"><section class="panel"><h2>توزيع التقدم حسب المجال</h2>${byCategory()}</section><section class="panel"><h2>الإنتاجية الأسبوعية</h2>${weekly()}<p class="muted">النسبة تحسب تقدم البنود المسجل فقط؛ البنود ذات التقدم غير المعروف تساهم بصفر في هذا المؤشر دون اعتبارها غير منفذة.</p></section><section class="panel"><h2>التوزيع حسب الحالة</h2>${Object.entries(M.statuses).map(([k,l])=>{const n=v.filter(t=>t.status===k).length;return `<button class="category" data-act="status" data-value="${k}"><span>${l}</span><span>${n}</span>${bar(v.length?n/v.length*100:0)}</button>`}).join("")}</section><section class="panel"><h2>الأولويات المفتوحة</h2>${Object.entries(M.priorities).map(([k,l])=>{const n=open().filter(t=>t.priority===k).length;return `<button class="category" data-act="priority" data-value="${k}"><span>${l}</span><span>${n}</span>${bar(open().length?n/open().length*100:0)}</button>`}).join("")}</section></div>`}
function focus(){const t=get(focusId);if(!t){focusId=null;return overview()}return `<div class="head"><div><div class="eyebrow">FOCUS MODE</div><h1>بند واحد فقط</h1><p>اغلق المشتتات وركز على الإجراء الحالي.</p></div><button class="btn" data-act="exitfocus">خروج من التركيز</button></div><section class="panel focus"><div class="meta" style="justify-content:center">${pill(t)} · #${esc(t.id)} · ${esc(t.project||t.category)}</div><h2>${esc(t.title)}</h2>${t.notes?`<p class="source">${esc(t.notes)}</p>`:""}${bar(t.progressKnown?t.progress:0)}<p>${t.progressKnown?`${t.progress}%`:"التقدم غير مسجل"} · ${esc(M.statuses[t.status])}</p>${M.blocked(t,all())?`<p class="critical">بانتظار اكتمال التبعيات: ${esc(t.dependencies.filter(id=>get(id)?.status!=="done").join(", "))}</p>`:""}${t.checklist.map((c,i)=>`<label class="checkrow"><input type="checkbox" data-focus-check="${i}" ${c.done?"checked":""}>${esc(c.text)}</label>`).join("")}<div class="actions"><button class="primary" data-act="toggle" data-id="${attr(t.id)}">${t.status==="done"?"إعادة فتح":"إكمال البند"}</button><button class="btn" data-act="edit" data-id="${attr(t.id)}">تعديل التفاصيل</button><button class="btn" data-act="pin" data-id="${attr(t.id)}">${t.focus?"إزالة من اليوم":"إضافة لليوم"}</button></div></section>`}
function render(){$("shell").classList.toggle("focus-mode",!!focusId);renderNav();if(focusId)main.innerHTML=focus();else if(view==="overview"){const summary=main.querySelector(".home-summary");const expanded=summary?.classList?.contains("home-summary")?summary.open:!mobile.matches;main.innerHTML=overview();const next=main.querySelector(".home-summary");if(next)next.open=expanded;}else if(view==="today"&&!query&&!Object.keys(filter).length)main.innerHTML=today();else if(view==="projects"&&!query)main.innerHTML=heading()+`<div class="projects">${projectGroups().map(g=>projectCard(g)).join("")||empty()}</div>`;else if(view==="analytics")main.innerHTML=analytics();else if(view==="settings")main.innerHTML=settingsPage();else main.innerHTML=heading()+filters()+listContent()}
const opts=(o,v)=>Object.entries(o).map(([k,l])=>`<option value="${attr(k)}" ${k===v?"selected":""}>${esc(l)}</option>`).join("");
const field=(label,content,wide=false)=>`<div class="field ${wide?"wide":""}"><label>${label}</label>${content}</div>`;
function captureDraft(){const form=$("taskForm");if(!form)return;const f=new FormData(form);for(const k of ["title","category","subcategory","project","type","status","priority","due","reminder","notes"])draft[k]=String(f.get(k)||"").trim();const p=f.get("progress");draft.progressKnown=p!==""&&p!==null;draft.progress=draft.progressKnown?Number(p):0;draft.focus=f.has("focus");draft.important=f.has("important");draft.dependencies=f.getAll("dependencies").map(String);draft.checklist=draft.checklist.map((c,i)=>({...c,text:String(f.get(`checktext${i}`)||""),done:f.has(`checkdone${i}`)}))}
function editorHtml(){const t=draft;const cats=uniq(all().map(t=>t.category)),projects=uniq(all().map(t=>t.project));return `<header><h2 id="editorTitle">${original?"تفاصيل البند":"بند جديد"}</h2><button class="icon" data-act="close" aria-label="إغلاق">×</button></header><form id="taskForm"><div class="formgrid">${field("عنوان البند",`<textarea name="title" required maxlength="1500" dir="auto">${esc(t.title)}</textarea>`,true)}${field("المجال",`<input name="category" list="categories" value="${attr(t.category)}" required><datalist id="categories">${cats.map(x=>`<option value="${attr(x)}">`).join("")}</datalist>`)}${field("المشروع",`<input name="project" list="projects" value="${attr(t.project)}"><datalist id="projects">${projects.map(x=>`<option value="${attr(x)}">`).join("")}</datalist>`)}${field("الفئة الفرعية",`<input name="subcategory" value="${attr(t.subcategory)}">`)}${field("النوع",`<select name="type">${opts(M.types,t.type)}</select>`)}${field("الحالة",`<select name="status">${opts(M.statuses,t.status)}</select>`)}${field("الأولوية",`<select name="priority">${opts(M.priorities,t.priority)}</select>`)}${field("نسبة التقدم (اتركها فارغة إذا كانت غير معروفة)",`<input type="number" min="0" max="100" name="progress" value="${t.progressKnown?t.progress:""}" placeholder="غير معلوم">`)}${field("تاريخ الاستحقاق",`<input type="date" name="due" value="${attr(t.due)}">`)}${field("التذكير المحلي",`<input type="datetime-local" name="reminder" value="${attr(t.reminder)}">`)}${field("خيارات التركيز",`<div class="checkrow"><label><input type="checkbox" name="focus" ${t.focus?"checked":""}> اليوم</label><label><input type="checkbox" name="important" ${t.important?"checked":""}> مهم</label></div>`)}${field("ملاحظات",`<textarea name="notes" dir="auto">${esc(t.notes)}</textarea>`,true)}${field("التبعيات — اختر البنود التي يجب أن تكتمل أولا",`<select name="dependencies" multiple size="5" aria-label="التبعيات">${all().filter(x=>x.id!==t.id).map(x=>`<option value="${attr(x.id)}" ${t.dependencies.includes(x.id)?"selected":""}>#${esc(x.id)} ${esc(x.title)}</option>`).join("")}</select><small>Ctrl / Cmd للاختيار المتعدد على الكمبيوتر.</small>`,true)}${field("المهام الفرعية وقائمة التحقق",`${t.checklist.map((c,i)=>`<div class="checkrow"><input type="checkbox" name="checkdone${i}" aria-label="اكتمال المهمة الفرعية" ${c.done?"checked":""}><input type="text" name="checktext${i}" value="${attr(c.text)}" placeholder="مهمة فرعية"><button type="button" class="icon danger" data-act="removecheck" data-index="${i}" aria-label="حذف المهمة الفرعية">×</button></div>`).join("")}<button type="button" class="btn" data-act="addcheck">＋ مهمة فرعية</button><button type="button" class="btn" data-act="checkprogress">احتساب التقدم من القائمة</button>`,true)}${t.sourceText?field(`المصدر الأصلي · #${esc(t.id)} · صفحة ${esc(t.sourcePage)}`,`<div class="source">${esc(t.sourceText)}${t.contextDate?`<br><small>تاريخ سياقي: ${esc(t.contextDate)} (ليس موعد استحقاق)</small>`:""}</div>`,true):""}${field("سجل النشاط",`<div class="history">${t.history.map(h=>`<div>${esc(new Date(h.at).toLocaleString("ar-JO"))} · ${esc(h.action)}</div>`).join("")||"لا توجد تغييرات مسجلة بعد."}</div>`,true)}</div><div class="actions">${original?`<button type="button" class="btn" data-act="duplicate" data-id="${attr(t.id)}">نسخ</button><button type="button" class="btn" data-act="archive" data-id="${attr(t.id)}">${t.archived?"استعادة":"أرشفة"}</button><button type="button" class="btn danger" data-act="delete" data-id="${attr(t.id)}">حذف</button>`:""}<button class="primary" type="submit">حفظ التغييرات</button></div></form>`}
function edit(id){original=id?get(id):null;draft=original?structuredClone(original):M.empty();editor.innerHTML=editorHtml();if(!editor.open)editor.showModal();if(mobile.matches)editor.querySelector("header button").focus();else $("taskForm").querySelector("[name=title]").focus()}
function close(){editor.close();draft=null;original=null}
function saveDraft(){captureDraft();if(!draft.title||!draft.category)return toast("العنوان والمجال مطلوبان");if(draft.dependencies.some(id=>!get(id))||M.cycle(all(),draft.id,draft.dependencies))return toast("لا يمكن إنشاء تبعية دائرية أو غير موجودة");const prev=original?.status,desired=draft.status;draft.checklist=draft.checklist.filter(c=>c.text.trim());if(desired==="done"&&M.blocked(draft,all()))return toast("أكمل التبعيات أولا");if(desired==="done"){draft.progress=100;draft.progressKnown=true;if(prev!=="done")draft.completedAt=M.now();draft.focus=false}else if(prev==="done"){draft.completedAt=null;if(draft.progress===100){draft.progress=0;draft.progressKnown=true}}if(draft.progressKnown&&draft.progress===100&&desired!=="done"){toast("تم تسجيل 100%، لكن الإغلاق يتطلب اختيار الحالة مكتمل.");}M.record(draft,original?`تعديل التفاصيل${prev!==desired?` · ${M.statuses[prev]} ← ${M.statuses[desired]}`:""}`:"إنشاء بند");if(transact(()=>{if(original){data.tasks=data.tasks.map(t=>t.id===draft.id?draft:t)}else data.tasks.push(draft)})){close();toast("تم الحفظ")}}
function changeStatus(id,status){const t=get(id);if(!t)return;if(status==="done"&&M.blocked(t,all()))return toast("أكمل التبعيات أولا");if(transact(()=>{M.transition(t,status);M.record(t,`تغيير الحالة إلى ${M.statuses[status]}`)}))toast("تم تحديث الحالة")}
function download(){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([JSON.stringify({...data,exportedAt:M.now()},null,2)],{type:"application/json"}));a.href=url;a.download=`Mynotes-${day()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function updatePin(){
  $("pinDots").dataset.length=String(pinCode.length);
  $("pinStatus").textContent=pinCode.length?`تم إدخال ${pinCode.length} من 4 أرقام`:"لم تدخل أي أرقام";
  $("pinClear").disabled=$("pinErase").disabled=!pinCode.length;
}
function enterDigit(digit){
  if($("lock").hidden||!/^[0-9]$/.test(digit??""))return;
  $("err").textContent="";pinCode+=digit;
  if(pinCode.length<4){updatePin();return}
  const correct=pinCode==="2505";pinCode="";updatePin();
  if(correct)unlock(true);else $("err").textContent="رمز الدخول غير صحيح. جرّب مرة ثانية.";
}
function lock(moveFocus=false){
  setDrawer(false);setSearch(false);sessionStorage.removeItem("mynotes:unlock");
  $("shell").inert=true;$("lock").hidden=false;pinCode="";$("err").textContent="";updatePin();
  if(moveFocus)$("lock").querySelector(".pin-key")?.focus();
}
function unlock(moveFocus=false){sessionStorage.setItem("mynotes:unlock","yes");$("shell").inert=false;$("lock").hidden=true;render();reminders();if(moveFocus)main.focus()}
function handle(act,el){const id=el.dataset.id,t=id?get(id):null,v=el.dataset.value;switch(act){case"pin-digit":enterDigit(v);break;case"pin-clear":case"pin-erase":if(!$("lock").hidden){pinCode=act==="pin-clear"?"":pinCode.slice(0,-1);$("err").textContent="";updatePin();if(!pinCode)$("lock").querySelector(".pin-key")?.focus()}break;case"settings":openSettings();break;case"settings-back":backFromSettings();break;case"view":setView(el.dataset.view);break;case"metric":{const k=el.dataset.key;if(["projects","decisions","done","today"].includes(k))setView(k);else setView("tasks",k==="critical"?{priority:"critical",open:"1"}:k==="overdue"?{overdue:"1"}:k==="pending"?{open:"1"}:k==="blocked"?{blocked:"1",open:"1"}:k==="progress"?{}:{});break}case"category":setView("tasks",{category:v});break;case"project":setView("tasks",{project:v});break;case"complete-project":completeProject(v);break;case"select-project-all":selectAllProject();break;case"hide-project-selection":resetProjectSelection();render();main.querySelector("[data-act=select-project-all]")?.focus();break;case"finish-project-selection":if(canPickProject()&&selectedProjectTasks.size)completeProject(filter.project,new Set(selectedProjectTasks));break;case"status":setView("tasks",{status:v});break;case"priority":setView("tasks",{priority:v,open:"1"});break;case"week":setView("done",{week:el.dataset.day});break;case"filters":filtersOpen=!filtersOpen;render();main.querySelector(".filter-toggle")?.focus();break;case"theme":toggleTheme();break;case"clear":resetProjectSelection();filter={};query="";$("search").value="";render();break;case"layout":layout=v;render();break;case"edit":edit(id);break;case"close":close();break;case"toggle":if(t)changeStatus(id,t.status==="done"?"planned":"done");break;case"focus":focusId=id;render();main.scrollTop=0;break;case"exitfocus":focusId=null;render();break;case"pin":if(t)transact(()=>{t.focus=!t.focus;M.record(t,t.focus?"إضافة إلى تركيز اليوم":"إزالة من تركيز اليوم")});break;case"addcheck":captureDraft();draft.checklist.push({id:M.empty().id,text:"",done:false});editor.innerHTML=editorHtml();editor.querySelector(`[name="checktext${draft.checklist.length-1}"]`).focus();break;case"removecheck":captureDraft();draft.checklist.splice(Number(el.dataset.index),1);editor.innerHTML=editorHtml();break;case"checkprogress":captureDraft();if(!draft.checklist.length)return toast("أضف مهمة فرعية أولا");draft.progressKnown=true;draft.progress=Math.round(draft.checklist.filter(c=>c.done).length/draft.checklist.length*100);editor.innerHTML=editorHtml();break;case"duplicate":if(t){captureDraft();const copy={...structuredClone(draft),id:M.empty().id,title:`${draft.title} — نسخة`,sourceText:"",sourcePage:null,contextDate:"",history:[],createdAt:M.now(),completedAt:null,archived:false,focus:false,status:draft.status==="done"?"planned":draft.status,progress:draft.status==="done"?0:draft.progress};M.record(copy,"نسخ بند");if(M.cycle(all(),copy.id,copy.dependencies))return toast("التبعيات غير صالحة");if(transact(()=>data.tasks.push(copy))){edit(copy.id);toast("تم إنشاء نسخة مستقلة")}}break;case"archive":if(t&&transact(()=>{t.archived=!t.archived;M.record(t,t.archived?"أرشفة البند":"استعادة البند")})){close();toast("تم تحديث الأرشيف")}break;case"delete":if(t&&confirm(`حذف البند #${t.id} نهائيا؟`)){if(transact(()=>{data.tasks=data.tasks.filter(x=>x.id!==id);data.tasks.forEach(x=>{if(x.dependencies.includes(id)){x.dependencies=x.dependencies.filter(y=>y!==id);M.record(x,`إزالة تبعية محذوفة #${id}`)}})})){close();if(focusId===id){focusId=null;render()}toast("تم حذف البند")}}break;case"export":download();break;case"restore":$("restore").click();break;case"lock":lock(true);break;case"install":if(installEvent){installEvent.prompt();installEvent=null}else toast("استخدم خيار إضافة إلى الشاشة الرئيسية / تثبيت التطبيق في المتصفح.");break;case"reminders":if(!("Notification"in window))toast("هذا المتصفح لا يدعم إشعارات النظام");else Notification.requestPermission().then(p=>toast(p==="granted"?"الإشعارات مفعلة أثناء تشغيل التطبيق":"لم يتم منح إذن الإشعارات"));break}}
document.addEventListener("click",e=>{const el=e.target.closest("[data-act]");if(el){e.preventDefault();handle(el.dataset.act,el)}});
document.addEventListener("submit",e=>{if(e.target.id==="taskForm"){e.preventDefault();saveDraft()}});
$("search").addEventListener("input",e=>{resetProjectSelection();query=e.target.value;view="tasks";filter={};filtersOpen=false;focusId=null;render();main.scrollTop=0});
$("new").onclick=$("mobileNew").onclick=()=>edit();
$("menu").onclick=() => setDrawer(true,$("menu"));
$("closeMenu").onclick=$("scrim").onclick=() => setDrawer(false);
$("mobileSearch").onclick=() => setSearch(true);
$("closeSearch").onclick=() => setSearch(false,true);
$("mobileSettings").onclick=openSettings;
function toggleTheme(){const theme=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=theme;localStorage.setItem("mynotes:theme",theme);syncTheme();const badge=$("themeState");if(badge)badge.textContent=themeName()}
function syncTheme(){document.querySelector?.('meta[name="theme-color"]')?.setAttribute("content",document.documentElement.dataset.theme==="dark"?"#111E1A":"#F6F3EB")}
mobile.addEventListener?.("change",()=>{setDrawer(false);setSearch(false)});
setDrawer(false);
document.documentElement.dataset.theme=localStorage.getItem("mynotes:theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
syncTheme();
document.addEventListener("change",e=>{const el=e.target;if(el.dataset.projectPick!==undefined){updateSelectionToggle(el)}else if(el.dataset.filter){const k=el.dataset.filter;filter[k]=el.value;if(k==="category"){delete filter.project;delete filter.subcategory}if(k==="project")delete filter.subcategory;render()}else if(el.hasAttribute("data-sort")){filter.sort=el.value;render()}else if(el.dataset.focusCheck!==undefined){const t=get(focusId),c=t?.checklist[Number(el.dataset.focusCheck)];if(c)transact(()=>{c.done=el.checked;M.record(t,"تحديث قائمة التحقق")})}});
$("restore").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{const imported=M.normalize(JSON.parse(await file.text()));if(confirm(`استبدال السجل الحالي بنسخة تحتوي ${imported.tasks.length} بند؟ نزّل نسخة احتياطية أولا عند الحاجة.`)){const prev=data;data=imported;if(save()){setView("overview");toast("تمت الاستعادة")}else data=prev}}catch(err){toast(`تعذر الاستعادة: ${err.message}`)}finally{e.target.value=""}});
document.addEventListener("keydown",e=>{
 if($("shell").inert)return;
 if($("sidebar").classList.contains("open")&&!editor.open){
  if(e.key==="Escape"){e.preventDefault();setDrawer(false)}
  if(e.key==="Tab"){const items=[...$("sidebar").querySelectorAll("button, summary")].filter(el=>el.getClientRects().length);const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}
  return;
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!editor.open){e.preventDefault();if(view==="settings")backFromSettings();if(focusId){focusId=null;render()}setSearch(true)}
 if(e.key==="Escape"&&!editor.open){if(focusId){focusId=null;render()}else if($("workspace").classList.contains("searching"))setSearch(false,true);else if(view==="settings")backFromSettings()}
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.toLowerCase()==="n"&&!editor.open&&!["INPUT","TEXTAREA","SELECT"].includes(document.activeElement.tagName)){e.preventDefault();edit()}
});
editor.addEventListener("close",()=>{draft=null;original=null});
document.addEventListener("dragstart",e=>{const el=e.target.closest("[data-task]");if(el&&layout==="kanban"){dragId=el.dataset.task;e.dataTransfer.setData("text/plain",dragId);e.dataTransfer.effectAllowed="move"}});
document.addEventListener("dragover",e=>{if(e.target.closest("[data-lane]")&&dragId)e.preventDefault()});
document.addEventListener("drop",e=>{const lane=e.target.closest("[data-lane]");if(lane&&dragId){e.preventDefault();changeStatus(dragId,lane.dataset.lane)}dragId=null});
document.addEventListener("dragend",()=>dragId=null);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvent=e});
function reminders(){if($("shell").inert)return;for(const t of open()){if(!t.reminder||Date.parse(t.reminder)>Date.now()||!Number.isFinite(Date.parse(t.reminder)))continue;const key=`mynotes:reminder:${t.id}:${t.reminder}`;if(localStorage.getItem(key))continue;localStorage.setItem(key,"1");toast(`تذكير: ${t.title}`);if("Notification"in window&&Notification.permission==="granted"){if(navigator.serviceWorker?.controller)navigator.serviceWorker.ready.then(reg=>reg.showNotification("Mynotes | تذكير",{body:t.title,icon:"./icon.svg",tag:key})).catch(()=>{});else try{new Notification("Mynotes | تذكير",{body:t.title})}catch{}}}}
if("serviceWorker"in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("./sw.js").catch(e=>console.warn("Offline cache:",e));document.addEventListener("visibilitychange",()=>{if(!document.hidden)reminders()});setInterval(reminders,30000);if(sessionStorage.getItem("mynotes:unlock")==="yes")unlock();else lock();
})();
