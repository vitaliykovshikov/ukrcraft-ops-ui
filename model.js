'use strict';
const roles = {
  admin: ['Адміністратор','Усі розділи та коригування','ShieldCheck','green'],
  worker: ['Робітник цеху','Виробництво та склад','HardHat','orange'],
  finance: ['Бухгалтер','Баланс, витрати та продажі','Calculator','purple']
};
const areas = {
  shop: ['Цех','Factory','orange',['Партії','Журнал змін']],
  stock: ['Склад','Warehouse','green',['Залишки','Рух товарів']],
  accounting: ['Бухгалтерія','Calculator','purple',[]],
  costs: ['Витрати','ReceiptText','purple',['Усі витрати','Закупівлі','Адміністративні','Постачальники']],
  sales: ['Продажі','ShoppingBag','blue',['Замовлення','На реалізації','Контрагенти','Накладні']]
};
const homeAreas=['shop','stock','accounting'];
const accountingTabs={accounting:'Баланс',costs:'Витрати',sales:'Продажі'};
const actions = {
  shift:['shop','Записати зміну'], batch:['shop','Нова партія'],
  adjust:['stock','Коригування'], buy:['costs','Закупівля'], expense:['costs','Адмінвитрата'],
  sell:['sales','Новий продаж'], send:['sales','Передати на реалізацію'], pay:['sales','Отримати оплату']
};
const canSee = (role,area) => Object.hasOwn(roles,role) && (role !== 'worker' || ['shop','stock','history'].includes(area));
function canDo(role,action) {
  if (!Object.hasOwn(actions,action)) return false;
  return role === 'admin' || (role === 'worker' && ['shift','batch'].includes(action))
    || (role === 'finance' && ['buy','expense','sell','send','pay'].includes(action));
}
const items = {
  ready:['Джиневер .G · 0,5 л','шт.','Готова продукція'],
  packed:['Етикетовані пляшки','шт.','Напівфабрикати'],
  filled:['Розлиті пляшки','шт.','Напівфабрикати'],
  gin:['Джиневер до розливу','л','Напівфабрикати'],
  infusion:['Мацерат','л','Напівфабрикати'],
  spirit:['Спиртова основа','л','Напівфабрикати'],
  raw:['Сирець','л','Напівфабрикати'],
  mash:['Брага','л','Напівфабрикати'],
  flour:['Пшеничне борошно','кг','Сировина'],
  juniper:['Ялівець','г','Сировина'],
  coriander:['Коріандр','г','Сировина'],
  glass:['Порожні пляшки','шт.','Пакування'],
  cork:['Корки','шт.','Пакування'],
  label:['Етикетки','шт.','Пакування'],
  seal:['Ковпачки','шт.','Пакування'],
  stamp:['Акцизні марки','шт.','Пакування']
};
// Демо руху запасів, без рецептур і технологічних норм.
const stages = [
  ['Затирка','flour','mash'],['Перегонка браги','mash','raw'],
  ['Ректифікація','raw','spirit'],['Мацерація','spirit','infusion'],
  ['Дистиляція джину','infusion','gin'],['Розлив','gin','filled',['glass','cork']],
  ['Етикетування і запайка','filled','packed',['label','seal']],['Акцизна марка','packed','ready',['stamp']]
];
const n = value => Number(value).toLocaleString('uk-UA',{maximumFractionDigits:3});
const money = value => n(value)+' ₴';
const quantity = (id,value) => `${n(value)} ${items[id][1]}`;
const sum = (rows, key) => rows.reduce((total,row)=>total+(row[key]||0),0);
const round = v => Math.round(v*1000)/1000;
const amount = v => Math.round(v*100)/100;
const periods={all:'За весь період',today:'Сьогодні',week:'Останні 7 днів',month:'Цей місяць'};
function forPeriod(rows,period){
  if(period==='all')return rows;
  const start=new Date();
  start.setHours(0,0,0,0);
  if(period==='week')start.setDate(start.getDate()-6);
  if(period==='month')start.setDate(1);
  return rows.filter(r=>r.date>=start.getTime());
}
function cashFlow(logs,period='all'){
  const rows=forPeriod(logs,period).filter(r=>['sell','pay','buy','expense'].includes(r.action));
  const totalFor=section=>amount(sum(rows.filter(r=>actions[r.action][0]===section),'total'));
  const income=totalFor('sales'),expenses=totalFor('costs');
  return {rows,income,expenses,net:amount(income-expenses)};
}
function seed(){
  const now=Date.now();
  const logs=[
    {action:'sell',role:'admin',name:'Олена К.',channel:'Сайт',qty:3,price:400,total:1200,moves:{ready:-3}},
    {action:'shift',role:'worker',name:'G-024',stage:6,qty:48,hours:2,moves:{filled:-48,packed:48,label:-48,seal:-48}},
    {action:'buy',role:'finance',name:'Тара Плюс',item:'glass',qty:120,total:2160,moves:{glass:120}},
    {action:'send',role:'admin',name:'Крамниця № 7',qty:12,moves:{ready:-12}},
    {action:'expense',role:'finance',name:'Доставка тари',total:320,moves:{}},
    {action:'sell',role:'admin',name:'Андрій М.',channel:'Роздріб',qty:6,price:400,total:2400,moves:{ready:-6}},
    {action:'shift',role:'worker',name:'G-025',stage:4,qty:36,hours:4,moves:{infusion:-45,gin:36}},
    {action:'buy',role:'finance',name:'Млин',item:'flour',qty:80,total:1280,moves:{flour:80}},
    {action:'expense',role:'finance',name:'Зв’язок',total:250,moves:{}}
  ].map((row,i)=>({...row,id:109-i,date:now-[10,62,114,326,884,1400,1730,2180,3760][i]*60000}));
  return {logs,batches:{'G-026':2,'G-025':5,'G-024':7}, stock:{ready:186,packed:48,filled:0,gin:36,infusion:0,spirit:52,raw:75,mash:180,flour:220,juniper:2500,coriander:1200,glass:316,cork:300,label:260,seal:350,stamp:264}};
}
function balance(state,name) {
  return state.logs.filter(r=>r.name===name).reduce((v,r)=>v+(r.action==='send'?r.qty:r.action==='pay'?-r.qty:0),0);
}
function operation(state,role,action,data) {
  function ensure(condition,message){if(!condition) throw new Error(message)}
  ensure(canDo(role,action),'Ця дія недоступна для обраної ролі.');
  const name=(data.name||'').trim();
  ensure(name && name.length<=80 && !(name in Object.prototype),'Уточніть назву або номер.');
  const row={id:state.logs[0].id+1,date:Date.now(),role,action,name,moves:{}};
  const numeric=(key,step=1,min=step)=>{
    const value=Number(data[key]);
    ensure(Number.isFinite(value)&&value>=min&&value<=10000000&&Math.abs(Math.round(value/step)*step-value)<1e-7,'Перевірте кількість або суму.');
    return value;
  };
  const qtyFor=(id,key='qty',min)=>numeric(key,items[id][1]==='шт.'?1:0.001,min);
  if(action==='batch'){
    ensure(!Object.hasOwn(state.batches,name),'Така партія вже існує.');
    state.batches[name]=0;
  } else if(action==='shift'){
    const index=state.batches[name];
    ensure(stages[index],'Оберіть активну партію.');
    const [,input,output,pack=[]]=stages[index];
    row.stage=index;
    row.hours=numeric('hours',0.1);
    row.qty=qtyFor(output);
    row.moves[input]=-(index<5?qtyFor(input,'input'):index===5?row.qty*0.5:row.qty);
    row.moves[output]=row.qty;
    for(const key of pack) row.moves[key]=-row.qty;
  } else if(action==='buy'||action==='expense'){
    row.total=numeric('total',0.01);
    if(action==='buy'){
      ensure(Object.hasOwn(items,data.item),'Оберіть позицію.');
      row.item=data.item;
      row.qty=qtyFor(data.item);
      row.moves[data.item]=row.qty;
    }
  } else if(action==='adjust'){
    ensure(Object.hasOwn(items,data.item),'Оберіть позицію.');
    row.item=data.item;
    row.qty=qtyFor(data.item,'qty',0);
    const delta=round(row.qty-state.stock[data.item]);
    ensure(delta!==0,'Кількість не змінилась.');
    row.moves[data.item]=delta;
  } else {
    row.qty=numeric('qty');
    if(action==='pay') ensure(row.qty<=balance(state,name),'Кількість перевищує залишок у партнера.');
    else row.moves.ready=-row.qty;
    if(action!=='send') {
      row.price=numeric('price',0.01);
      row.total=amount(row.price*row.qty);
      row.channel=action==='pay'?'Оплата реалізації':data.channel;
    }
  }
  for(const [k,delta] of Object.entries(row.moves)){
    ensure(round(state.stock[k]+delta)>=0,`Недостатньо запасів. ${items[k][0]} — ${quantity(k,state.stock[k])}.`);
  }
  for(const [k,delta] of Object.entries(row.moves)) state.stock[k]=round(state.stock[k]+delta);
  if(action==='shift') state.batches[name]++;
  state.logs.unshift(row);
  return row;
}
