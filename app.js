'use strict';
const app=document.querySelector('#app'), modal=document.querySelector('#dialog');
const storageKey='ukrcraft.ui.demo.v1';
let db=seed(), timer, persistent=true;
try{db=JSON.parse(localStorage.getItem(storageKey))||db}catch{persistent=false}
let role,area,tab,balancePeriod='all';
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const i=(id,size=20)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
const tile=(icon,color)=>`<span class="tile ${color}">${i(icon,25)}</span>`;
const badge='<span class="badge">Деморежим</span>';
const logo='<span class="brand"><img src="assets/ukrcraft.svg" alt=""><span>Ukrcraft <b>Ops</b></span></span>';
const date=(v,full=false)=>new Date(v).toLocaleString('uk-UA',{day:'2-digit',month:full?'long':'2-digit',...(full?{year:'numeric'}:{hour:'2-digit',minute:'2-digit'})});
const unique=values=>[...new Set(values)];
const records=section=>db.logs.filter(r=>actions[r.action][0]===section);
const partners=()=>unique(db.logs.filter(r=>r.action==='send').map(r=>r.name)).filter(k=>balance(db,k)>0);
const active=()=>Object.keys(db.batches).filter(k=>db.batches[k]<stages.length);
const primary=(key,label)=>`<button class="solid" data-action="${key}">${i('Plus',18)} ${label||actions[key][1]}</button>`;
function login(){
  return `<main class="login"><aside>${logo}<span class="location">${i('MapPin',16)} Бердичів, Україна</span></aside>
    <section class="entry"><div>${badge}
    <h1>Вхід у кабінет</h1><p>Оберіть роль, щоб увійти без пароля.</p>
    <nav>${Object.entries(roles).map(([id,[label,desc,icon,color]])=>
      `<a href="#${id}" class="role">${tile(icon,color)}<span><strong>${label}</strong><small>${desc}</small></span>${i('ArrowRight',21)}</a>`).join('')}</nav>
    <div class="hint">${i('FlaskConical',16)} Усі дані в кабінеті тестові</div>
    </div></section></main>`;
}
function stats(key){
  switch(key){
    case 'shop':return `Активних партій · ${active().length}`;
    case 'stock':return `Готових пляшок · ${n(db.stock.ready)}`;
    case 'accounting':return `Баланс · ${money(cashFlow(db.logs).net)}`;
    case 'costs':return money(sum(records('costs'),'total'));
    case 'sales':return money(sum(records('sales'),'total'));
  }
}
const headline={batch:'Створено партію',shift:'Зміна',adjust:'Коригування',buy:'Закупівля',expense:'Адмінвитрата',sell:'Продаж',send:'На реалізацію',pay:'Оплата реалізації'};
function logTitle(r){
  return r.action==='shift'?stages[r.stage][0]:r.item?`${headline[r.action]} · ${items[r.item][0]}`:headline[r.action];
}
function logValue(r){
  if(r.total)return money(r.total);
  if(r.action==='batch')return 'Створено';
  if(r.action==='shift')return quantity(stages[r.stage][2],r.qty);
  if(r.action==='adjust')return quantity(r.item,r.qty);
  return quantity('ready',r.qty);
}
function table(head,rows,empty='Записів поки немає'){
  return `<div class="list"><div class="row thead">${head.map(h=>`<span>${h}</span>`).join('')}<span></span></div>
    ${rows.map(([attr,a,b,c,d])=>`<button class="row" ${attr}><strong>${a}</strong><span>${b}</span><span>${c}</span><b>${d}</b>${i('ChevronRight',16)}</button>`).join('')||`<p class="empty">${empty}</p>`}</div>`;
}
function logs(rows,signed=false){
  return table(['Операція','Партія або опис','Дата й час','Значення'],rows.map(r=>{
    const [,icon,color]=areas[actions[r.action][0]];
    const income=actions[r.action][0]==='sales';
    const value=signed?`<span class="${income?'in':'out'}">${income?'+':'−'}${money(r.total)}</span>`:logValue(r);
    return [`data-log="${r.id}"`,`${tile(icon,color)}${logTitle(r)}`,esc(r.name),date(r.date),value];
  }));
}
function overview(){
  const list=db.logs.filter(r=>canSee(role,actions[r.action][0]));
  return `<div class="intro"><h1>Робочий кабінет</h1><span>${i('CalendarDays',17)} ${date(Date.now(),true)}</span></div>
    <div class="cards">${homeAreas.filter(key=>canSee(role,key)).map(key=>{
      const [title,icon,color]=areas[key];
      return `<a class="card" href="#${role}/${key}">${tile(icon,color)}${i('ArrowUpRight',20)}<h2>${title}</h2><span>${stats(key)}</span></a>`;
    }).join('')}</div>
    <div class="intro recent"><h2>Останні операції</h2><a href="#${role}/history">${i('History',17)} Весь журнал</a></div>${logs(list.slice(0,5))}`;
}
const stockKeys=Object.keys(items);
function inventory(){
  return table(['Позиція','Група','Одиниця','Залишок'],stockKeys.map((key,index)=>{
    const [name,unit,group]=items[key];return [`data-stock="${index}"`,name,group,unit,n(db.stock[key])];
  }));
}
function movements(){
  const rows=db.logs.filter(r=>Object.keys(r.moves).length);
  return table(['Позиція','Операція','Дата й час','Рух'],rows.flatMap(r=>Object.entries(r.moves).map(([k,v])=>
    [canSee(role,actions[r.action][0])?`data-log="${r.id}"`:`data-stock="${stockKeys.indexOf(k)}"`,items[k][0],headline[r.action],date(r.date),`<span class="${v>0?'in':'out'}">${v>0?'+':''}${quantity(k,v)}</span>`])));
}
function sectionContent(){
  const list=records(area);
  if(area==='shop'){
    if(tab) return logs(list.filter(r=>r.action==='shift'));
    return table(['Партія','Наступний етап','Пройдено','Стан'],Object.entries(db.batches).map(([key,stage],index)=>
      [`data-batch="${index}"`,esc(key),stages[stage]?.[0]||'Усі етапи пройдено',`${stage} з 8`,`<span class="pill">${stage===8?'Завершено':'У роботі'}</span>`]));
  }
  if(area==='stock')return tab?movements():inventory();
  if(area==='history')return logs(db.logs.filter(r=>canSee(role,actions[r.action][0])));
  if(area==='sales'&&tab===1){
    return table(['Партнер','Передано, шт.','Оплачено, шт.','Залишок'],partners().map((k,idx)=>{
      const sent=sum(list.filter(r=>r.name===k&&r.action==='send'),'qty');
      return [`data-pay="${idx}"`,esc(k),`<span class="mobile">Передано </span>${sent}`,`<span class="mobile">Оплачено </span>${sent-balance(db,k)}`,quantity('ready',balance(db,k))];
    }),'Немає неоплачених передач');
  }
  if((area==='costs'&&tab===3)||(area==='sales'&&tab===2)){
    const source=area==='costs'?list.filter(r=>r.action==='buy'):list;
    return table([area==='costs'?'Постачальник':'Контрагент','Остання операція','Записів','Сума'],unique(source.map(r=>r.name)).map(k=>{
      const rows=source.filter(r=>r.name===k);
      return [`data-person="${rows[0].id}"`,esc(k),date(rows[0].date),rows.length,money(sum(rows,'total'))];
    }));
  }
  if(area==='costs')return logs(tab?list.filter(r=>r.action===(tab===1?'buy':'expense')):list);
  if(tab===3)return table(['Накладна','Контрагент','Дата й час','Кількість'],list.filter(r=>['sell','send'].includes(r.action)).map(r=>
    [`data-doc="${r.id}"`,`№ ${r.id}`,esc(r.name),date(r.date),quantity('ready',r.qty)]));
  return logs(list);
}
const pathFor=key=>`#${role}/${['costs','sales'].includes(key)?'accounting/':''}${key}`;
function periodSelect(id,period){
  return `<select aria-label="Період звіту" id="${id}">${Object.entries(periods).map(([k,v])=>`<option value="${k}" ${k===period?'selected':''}>${v}</option>`).join('')}</select>`;
}
function balanceView(){
  const {rows,income,expenses,net}=cashFlow(db.logs,balancePeriod);
  return `<div class="intro"><h2>Баланс</h2>${periodSelect('balance-period',balancePeriod)}</div>
    <div class="totals">
      <div class="net">Баланс за період<strong>${money(net)}</strong></div>
      <div>Надходження<strong class="in">${money(income)}</strong></div>
      <div>Витрати<strong class="out">${money(expenses)}</strong></div>
    </div>
    <p class="summary">Надходження мінус витрати за період. Товар на реалізації враховується після оплати.</p>
    <h2 class="recent">Рух коштів</h2>${logs(rows,true)}`;
}
function section(){
  const [name,,,tabs]=areas[area]||['Журнал операцій',null,null,[]];
  const financial=Object.hasOwn(accountingTabs,area);
  const top=`<a class="back" href="#${role}">${i('ArrowLeft',18)} До кабінету</a>`+
    (financial?`<h1>Бухгалтерія</h1><nav class="account-nav" aria-label="Бухгалтерія">${Object.entries(accountingTabs).map(([key,label])=>
      `<a href="${pathFor(key)}" ${area===key?'aria-current="page"':''}>${label}</a>`).join('')}</nav>`:'');
  if(area==='accounting')return top+`<section id="cashflow">${balanceView()}</section>`;
  const heading=financial?'h2':'h1';
  const keys=Object.keys(actions).filter(k=>actions[k][0]===area&&canDo(role,k));
  const shortcuts=keys.map((k,idx)=>idx===0?primary(k):`<button class="outline" data-action="${k}">${actions[k][1]}</button>`).join('')+
    (['sales','costs'].includes(area)?`<button class="outline" data-report>${i('ClipboardList',16)} Звіт</button>`:'');
  return `${top}
    <div class="intro"><${heading}>${name}</${heading}><div class="actions">${shortcuts}</div></div>
    ${area!=='history'?`<div class="summary">${stats(area)}${['costs','sales'].includes(area)?' · за весь період':''}${!keys?' · лише перегляд':''}</div>`:''}
    <div class="toolbar"><nav>${tabs.map((t,idx)=>`<a class="${idx===tab?'current':''}" href="${pathFor(area)}/${idx}">${t}</a>`).join('')}</nav>
    <label class="search">${i('Search',17)}<input type="search" id="search" placeholder="Пошук" aria-label="Пошук у списку"></label></div>
    ${sectionContent()}<p id="noresult" hidden>Збігів немає</p>`;
}
function render(){
  modal.close();
  const route=location.hash.substring(1).split('/');
  [role,area,tab]=route;
  if(area==='accounting'&&['costs','sales'].includes(tab)) [area,tab]=route.slice(2);
  if(!Object.hasOwn(roles,role)) role=null;
  if(!canSee(role,area)||(!Object.hasOwn(areas,area)&&area!=='history')) area=null;
  tab=areas[area]?.[3]?.[Number(tab)]?Number(tab):0;
  document.title=`${role?(areas[area]?.[0]||(area?'Журнал':'Кабінет')):'Вхід'} · Ukrcraft Ops`;
  app.innerHTML=!role?login():`<header><div class="wrap"><a href="#${role}">${logo}</a>${badge}
    <a href="#login" class="switch" aria-label="Змінити роль" title="Змінити роль">${i(roles[role][2])}<span>${roles[role][0]}</span>${i('LogOut',17)}</a>
    </div></header><main class="wrap cabinet">${area?section():overview()}
    <footer><span>${persistent?'Тестові дані зберігаються лише в цьому браузері':'Дані зберігаються лише до перезавантаження'}</span>
    ${role==='admin'?`<button data-reset>${i('RefreshCcw',15)} Відновити демодані</button>`:''}</footer></main>`;
  window.scrollTo(0,0);
}


function show(title,html){
  modal.innerHTML=`<div class="intro"><h2 id="dialogTitle">${title}</h2><button class="close" aria-label="Закрити" data-close>${i('X')}</button></div>${html}`;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
const pair=(label,v)=>`<div class="pair"><span>${label}</span><b>${v}</b></div>`;
function report(period='all'){
  const rows=forPeriod(records(area),period);
  const sales=area==='sales';
  const groups=sales?['sell','pay','send']:['buy','expense'];
  show('Звіт · '+areas[area][0],periodSelect('period',period)+
    groups.map(k=>{
      const group=rows.filter(r=>r.action===k);
      return pair(headline[k],(sales?quantity('ready',sum(group,'qty')):'')+
        (k==='send'?'':(sales?' · ':'')+money(sum(group,'total'))));
    }).join('')+pair(sales?'Продажі та оплати':'Загальні витрати',money(sum(rows,'total')))+
    '<p>Тестові дані · без бухгалтерського проведення</p>');
}
function details(r,documentView=false){
  if(!r||!canSee(role,actions[r.action][0]))return;
  const allowed=['sell','send'].includes(r.action);
  const detail=pair('Дата',date(r.date))+pair(r.action==='shift'||r.action==='batch'?'Партія':r.action==='adjust'?'Причина':'Опис',esc(r.name))
    +(r.channel?pair('Канал',esc(r.channel)):'')+(r.hours?pair('Тривалість',`${n(r.hours)} год`):'')
    +(r.price?pair('Ціна за пляшку',money(r.price)):'')+pair('Значення',logValue(r))
    +pair('Автор',roles[r.role][0]);
  const changes=Object.entries(r.moves).map(([k,delta])=>pair(items[k][0],(delta>0?'+':'')+quantity(k,delta))).join('');
  if(documentView&&allowed){
    return show(`Накладна № ${r.id}`,`<p>Демонстраційний зразок · ${date(r.date)}</p>${pair('Отримувач',esc(r.name))}${pair('Джиневер .G · 0,5 л',quantity('ready',r.qty))}${r.total?pair('Ціна',money(r.price))+pair('Разом',money(r.total)):pair('Тип передачі','На реалізацію')}<button class="solid full" data-print>${i('Printer')} Друк</button>`);
  }
  show(logTitle(r),detail+(changes?`<h3>Рух на складі</h3>${changes}`:'')+(allowed?`<button class="outline full" data-doc="${r.id}">${i('FileText')} Накладна № ${r.id}</button>`:''));
}
function batchView(idx){
  const name=Object.keys(db.batches)[idx],stage=db.batches[name];
  show(`Партія ${esc(name)}`,stages.map(([s],j)=>pair(`${j+1}. ${s}`,j<stage?i('CircleCheck',17):j===stage?'Далі':'—')).join('')+
    (stage<8&&canDo(role,'shift')?`<div class="full">${primary('shift')}</div>`:''));
  modal.dataset.batch=name;
}
function stockView(idx){
  const key=stockKeys[idx],rows=db.logs.filter(r=>r.moves[key]);
  show(items[key][0],pair('Залишок',quantity(key,db.stock[key]))+'<h3>Останні рухи</h3>'+
    (rows.slice(0,8).map(r=>pair(`${date(r.date)} · ${headline[r.action]}`,quantity(key,r.moves[key]))).join('')||'<p>Лише початковий залишок</p>')+
    (canDo(role,'adjust')?`<div class="full">${primary('adjust')}</div>`:''));
  modal.dataset.item=key;
}
const field=(label,html)=>`<label>${label}${html}</label>`;
const textInput=(label,choices=[])=>field(label,`<input required name="name" maxlength="80" autocomplete="off" list="suggest"><datalist id="suggest">${unique(choices).map(t=>`<option value="${esc(t)}"></option>`).join('')}</datalist>`);
const number=(label,name='qty',step=1,value='',min=step)=>field(label,`<input required type="number" inputmode="${step===1?'numeric':'decimal'}" name="${name}" min="${min}" max="10000000" step="${step}" value="${value}">`);
const select=(label,name,values,chosen,display=k=>k)=>field(label,`<select name="${name}">${values.map(k=>`<option value="${esc(k)}" ${chosen===k?'selected':''}>${esc(display(k))}</option>`).join('')}</select>`);
const unitStep=key=>items[key][1]==='шт.'?1:0.001;
function formView(key,selected){
  if(!canDo(role,key))return;
  let content='';
  const dynamic='<div id="dynamic"></div>';
  const target=key==='shift'?modal.dataset.batch:modal.dataset.item;
  if(key==='batch')content=textInput('Номер партії');
  if(key==='shift'){
    if(!active().length)return show('Немає активних партій',primary('batch'));
    content=select('Партія','name',active(),target)+dynamic+number('Тривалість зміни, год','hours',0.1);
  }
  if(key==='adjust'||key==='buy'){
    const keys=key==='buy'?stockKeys.slice(8):stockKeys;
    content=select('Позиція','item',keys,target,k=>items[k][0])+dynamic+
      (key==='adjust'?textInput('Причина коригування'):textInput('Постачальник',db.logs.filter(r=>r.action==='buy').map(r=>r.name)));
  }
  if(key==='expense')content=textInput('Стаття витрат',['Оренда','Доставка','Електрика','Зв’язок']);
  if(key==='expense'||key==='buy')content+=number('Загальна сума, ₴','total',0.01);
  if(['pay','sell','send'].includes(key)){
    if(key==='pay'&&!partners().length)return show('Оплата реалізації','<p>Усі передачі оплачено.</p>');
    content=key==='pay'?select('Партнер','name',partners(),selected)+dynamic:
      `<p>Джиневер .G · 0,5 л · доступно ${quantity('ready',db.stock.ready)}</p>`+
      textInput(key==='sell'?'Клієнт':'Партнер',records('sales').map(r=>r.name).concat(key==='sell'?['Роздрібний покупець']:[]));
    if(key==='sell')content+=select('Канал','channel',['Роздріб','Сайт','Rozetka','Ритейл']);
    content+=number('Кількість пляшок','qty',1,1);
    if(key!=='send')content+=number('Ціна за пляшку, ₴','price',0.01,400)+'<output></output>';
  }
  show(actions[key][1],`<form data-key="${key}">${content}<p role="alert"></p><button class="solid full" type="submit">${i('Check',18)} ${key==='batch'?'Створити партію':'Зберегти'}</button></form>`);
  dynamicFields();updateTotal();
}
function dynamicFields(){
  const form=modal.querySelector('form'),slot=form?.querySelector('#dynamic');
  if(!slot)return;
  const key=form.dataset.key,{name,item}=Object.fromEntries(new FormData(form));
  if(key==='shift'){
    const index=db.batches[name], [step,input,output,pack=[]]=stages[index];
    slot.innerHTML=`<p>Етап ${index+1} з 8 · <strong>${step}</strong></p>`+
      (index<5?number(`Використано · ${items[input][0]}, ${items[input][1]}`,'input',unitStep(input)):
      `<small>Списання за кількістю пляшок · ${[input,...pack].map(k=>items[k][0]).join(', ')}</small>`)+
      number(`Вихід · ${items[output][0]}, ${items[output][1]}`,'qty',unitStep(output));
  } else if(key==='pay'){
    slot.innerHTML=`<p>На реалізації · ${quantity('ready',balance(db,name))}</p>`;
  } else {
    slot.innerHTML=`<small>На складі · ${quantity(item,db.stock[item])}</small>`+
      number(`${key==='buy'?'Кількість':'Фактичний залишок'}, ${items[item][1]}`,'qty',unitStep(item),'',key==='buy'?unitStep(item):0);
  }
}
function updateTotal(){
  const output=modal.querySelector('output');
  if(output){
    const {qty,price}=Object.fromEntries(new FormData(output.closest('form')));
    output.textContent=`Разом · ${money(amount(qty*price))}`;
  }
}
function persist(message){
  try{localStorage.setItem(storageKey,JSON.stringify(db))}catch{persistent=false}
  render();
  const notice=document.querySelector('#notice');
  notice.textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>notice.textContent='',3000);
}
modal.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target;
  try{
    operation(db,role,form.dataset.key,Object.fromEntries(new FormData(form)));
    persist('Операцію збережено');
  }catch(err){form.querySelector('[role=alert]').textContent=err.message}
});
modal.addEventListener('change',e=>{if(e.target.id==='period')report(e.target.value);else if(e.target.tagName==='SELECT')dynamicFields()});
modal.addEventListener('input',updateTotal);
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if(!modal.open){delete modal.dataset.item;delete modal.dataset.batch}
  const byId=id=>db.logs.find(r=>r.id===Number(id));
  if('close' in d)modal.close();
  if('action' in d)formView(d.action);
  if('report' in d)report();
  if('batch' in d)batchView(d.batch);
  if('stock' in d)stockView(d.stock);
  if('log' in d)details(byId(d.log));
  if('doc' in d)details(byId(d.doc),true);
  if('print' in d)window.print();
  if('pay' in d)formView('pay',partners()[d.pay]);
  if('person' in d){
    const name=byId(d.person).name;
    show(esc(name),records(area).filter(r=>r.name===name&&(area!=='costs'||r.action==='buy')).map(r=>`<button class="pair" data-log="${r.id}"><span>${logTitle(r)} · ${date(r.date)}</span><b>${logValue(r)}</b></button>`).join(''));
  }
  if('reset' in d)show('Відновити демодані?',`<p>Додані вручну записи всіх ролей у цьому браузері буде видалено.</p><div class="actions"><button class="outline" data-close>Скасувати</button><button class="solid" data-confirm>Відновити</button></div>`);
  if('confirm' in d&&role==='admin'){db=seed();persist('Демодані відновлено')}
});
app.addEventListener('change',e=>{
  if(e.target.id!=='balance-period')return;
  balancePeriod=e.target.value;
  app.querySelector('#cashflow').innerHTML=balanceView();
  app.querySelector('#balance-period').focus({preventScroll:true});
});
app.addEventListener('input',e=>{
  if(e.target.id!=='search')return;
  const query=e.target.value.toLowerCase().trim();
  const rows=[...app.querySelectorAll('button.row')];
  rows.forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(query));
  app.querySelector('#noresult').hidden=!rows.length||rows.some(r=>!r.hidden);
});
window.addEventListener('hashchange',render);
window.addEventListener('storage',e=>{if(e.key===storageKey&&e.newValue){db=JSON.parse(e.newValue);render()}});
render();
