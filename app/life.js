(function(g){
'use strict';
var KEY='hvostik.2.pet.local.1',H=3600000,D=24*H;
function day(t){var d=new Date(t);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')}
function period(t){var h=new Date(t).getHours();return h<5?3:h<12?0:h<18?1:h<23?2:3}
function fresh(now){return {v:2,born:now,last:now,visits:1,stamps:{},marks:{},bond:0,coins:0,album:[],items:{},worn:{},trip:{},clinic:{},sounds:true,voice:true,dishes:[],ritual:{},like:Math.random()<.5?'duck':'chicken',intro:false,vis:'face',tale:'',lastMood:'',sleepUntil:0}}
function dict(v){return v!==null&&typeof v==='object'&&!Array.isArray(v)}
function num(v){return typeof v==='number'&&isFinite(v)&&v>=0}
function valid(s){
 return dict(s)&&s.v===2&&[s.stamps,s.clinic,s.trip,s.items,s.ritual,s.marks,s.worn].every(dict)&&
 [s.born,s.last,s.bond,s.coins,s.visits,s.sleepUntil].every(num)&&
 Object.keys(s.stamps).every(function(k){return num(s.stamps[k])})&&
 Object.keys(s.ritual).every(function(k){var r=s.ritual[k];return dict(r)&&num(r.count)})&&
 Array.isArray(s.album)&&s.album.every(function(m){return dict(m)&&typeof m.id==='string'&&typeof m.title==='string'&&num(m.at)})&&
 (!s.meals||Array.isArray(s.meals)&&s.meals.every(function(m){return dict(m)&&num(m.at)&&num(m.h)}))&&
 Array.isArray(s.dishes)&&s.dishes.every(function(x){return typeof x==='string'})
}
// localStorage виден игре сразу, но запись на диск в WebView может отставать.
// В IndexedDB сохраняется только профиль кота. Права на города остаются у магазина.
var checkpoint=null, startup=null, sources=new WeakMap(), initialText, firstBorn, pristine=false;
function revision(s){return Number.isSafeInteger(s._lifeRev)&&s._lifeRev>0?s._lifeRev:0}
function ready(begin){
 // Resolve native *local* entitlements before resuming a trip. No network is required.
 if(!startup)startup=Promise.resolve(g.HvPass&&g.HvPass.ready).then(function(){return new Promise(prepare)});
 return startup.then(begin)
}
function transaction(db){
 try{return db.transaction('pet','readwrite',{durability:'strict'})}
 catch(e){return db.transaction('pet','readwrite')}
}
function recordValue(record){
 return dict(record)&&record.v===1&&typeof record.text==='string'?decoded(record.text):null
}
function firstSession(born,start){
 // Одна вкладка может пройти несколько страниц до первой записи localStorage на диск.
 try{
   if(start)g.sessionStorage.setItem(KEY+'.initial',String(born));
   return g.sessionStorage.getItem(KEY+'.initial')===String(born)
 }catch(e){return false}
}
// Preserve the entire profile and album even if the latest checkpoint is for a
// refunded trip. A locked trip cannot advance or grant a souvenir until restored.
function protect(trip){
 var changed=false;
 ['run','pending'].forEach(function(key){
   var route=trip[key], city=route&&route.city;
   if(!route||city==='tula'||(g.HvPass&&g.HvPass.owned(city)))return;
   if(city!=='posad'&&city!=='volga')return;
   if(!dict(trip.held))trip.held={};
   if(!dict(trip.held[city]))trip.held[city]={};
   trip.held[city][key]=route;
   delete trip[key];changed=true
 });
 return changed
}
function prepare(resolve){
 var ended=false, timer, storage, before, previous;
 function done(db){
   if(ended){if(db)db.close();return}
   ended=true;clearTimeout(timer);
   if(db){
     checkpoint=db;
     db.onversionchange=function(){checkpoint=null;db.close()}
   }
   resolve()
 }
 try{
   storage=g.localStorage;before=storage.getItem(KEY);previous=storage.getItem(KEY+'.prev');
   timer=setTimeout(function(){done()},1200);
   var open=g.indexedDB.open('hvostik.pet.checkpoint',1);
   open.onblocked=open.onerror=function(){done()};
   open.onupgradeneeded=function(){
     if(ended){open.transaction.abort();return}
     open.result.createObjectStore('pet')
   };
   open.onsuccess=function(){
     var db=open.result;
     if(ended){db.close();return}
     try{
       var tx=transaction(db), bucket=tx.objectStore('pet'), read=bucket.get(KEY);
       read.onerror=function(){db.close();done()};
       read.onsuccess=function(){
         if(ended){db.close();return}
         try{
           var local=decoded(before), record=read.result, saved=recordValue(record);
           var empty=before===null&&previous===null;
           initialText=record&&record.text;
           if(storage.getItem(KEY)===before&&storage.getItem(KEY+'.prev')===previous){
             pristine=empty&&record===undefined;
             if(valid(saved)&&revision(saved)>0){
               if(empty&&record.first===true){
                 // До первой фиксации на диске профиль мог остаться только здесь.
                 storage.setItem(KEY,record.text);
                 firstBorn=saved.born;firstSession(firstBorn,true)
               }else if(valid(local)&&local.born===saved.born){
                 if(record.first===true){
                   if(firstSession(local.born,false))firstBorn=local.born;
                   else bucket.put({v:1,text:record.text,first:false},KEY)
                 }
                 if(revision(saved)>revision(local)&&saved.last>=local.last){
                   storage.setItem(KEY+'.prev',before);
                   storage.setItem(KEY,record.text)
                 }
               }
             }
           }
           if(typeof tx.commit==='function')tx.commit()
         }catch(e){}
         done(db)
       }
     }catch(e){db.close();done()}
   }
 }catch(e){done()}
}
function checkpointWrite(raw){
 if(!checkpoint)return;
 try{
   var next=decoded(raw);
   if(!valid(next))return;
   if(pristine){firstBorn=next.born;firstSession(firstBorn,true);pristine=false}
   var tx=transaction(checkpoint), bucket=tx.objectStore('pet'), read=bucket.get(KEY);
   read.onsuccess=function(){
     try{
       // Сравнение и запись в одной транзакции не дают старому окну откатить ход.
       if(g.localStorage.getItem(KEY)!==raw)return;
       var record=read.result, saved=recordValue(record);
       if(record!==undefined){
         if(!valid(saved))return;
         if(saved.born!==next.born){if(record.text!==initialText)return}
         else if(revision(saved)>=revision(next)||saved.last>next.last)return
       }
       var first=next.born===firstBorn&&(!saved||saved.born!==next.born||record.first===true);
       bucket.put({v:1,text:raw,first:first},KEY);
       if(typeof tx.commit==='function')tx.commit()
     }catch(e){}
   }
 }catch(e){}
}
function load(storage,now){
 var raw, result;
 for(var i=0;i<2;i++)try{
   var text=storage.getItem(KEY+(i?'.prev':''));
   if(!i)raw=text;
   var q=JSON.parse(text);if(valid(q)){result=q;break}
 }catch(e){}
 if(!result)result=fresh(now);
 protect(result.trip);
 sources.set(result,raw);
 return result
}
function decoded(raw){try{return JSON.parse(raw)}catch(e){return null}}
function store(storage,s){
 try{
   var old=storage.getItem(KEY), primary=decoded(old), local=false;
   try{local=storage===g.localStorage}catch(e){}
   if(local&&sources.has(s)&&sources.get(s)!==old)return false;
   if(dict(primary)&&primary.v!==undefined&&primary.v!==2)return false;
   if(valid(primary)){
     storage.setItem(KEY+'.prev',old)
   }else{
     var previous=storage.getItem(KEY+'.prev');
     if((old!==null||previous!==null)&&!valid(decoded(previous)))return false
   }
   var rev=local?revision(s)+1:0;
   var raw=JSON.stringify(local?Object.assign({},s,{_lifeRev:rev}):s);
   storage.setItem(KEY,raw);
   if(local){
     s._lifeRev=rev;sources.set(s,raw);
     checkpointWrite(raw)
   }
   return true
 }catch(e){return false}
}
function amount(s,k,now,through){var t=Math.max(s.stamps[k]||0,k==='pet'||k==='play'?0:through||0);return t?Math.max(0,(now-t)/H):Infinity}
function wants(s,now,c){
 var age=function(k){return amount(s,k,now,c.caredThrough)};
 var sleeping=now<s.sleepUntil,guest=c.until>now, hungry=age('food')>=20,drink=age('water')>=20,dirty=age('tray')>=22;
 var quiet=age('play')<.06||s.sulk>now, miss=age('pet')>=30&&s.visits>1;
 var hint=guest?'У Лиды':sleeping?'Дремлет':miss?'Соскучился':!s.intro?'Знакомимся':hungry?'Проголодался':drink?'Хочет пить':quiet?'Отдыхает':s.breakfast===new Date(now).getHours()&&age('food')>13?'Ждёт завтрак':age('pet')<1?'Мурлычет':age('play')>=20?'Хочет играть':'Доволен';
 return {age:age,sleeping:sleeping,guest:guest,hungry:hungry,drink:drink,dirty:dirty,quiet:quiet,miss:miss,hint:hint}
}
function memory(s,id,title,text,image,now,city){
 var old=s.album.find(function(m){return m.id===id});
 if(old){if(city){old.title=title;old.text=text;old.image=image}return false}
 s.album.unshift({id:id,title:title,text:text,image:image,at:now,city:city||''});return true
}
function visit(s,now,through){
 var gap=now-Math.max(s.last,through||0),p=period(now);
 var lastDay=s.seenAt||s.last;
 if(day(lastDay)!==day(now)&&lastDay<now)s.visits++;
 s.seenAt=Math.max(lastDay,now);
 if(gap>30*60000&&s.intro){
   var acts=['Уголок пледа ещё тёплый. Кто-то караулил твои шаги.','На подоконнике остался отпечаток носа. Птицы опять ушли без допроса.'];
   if(!s.roomFirstDay||s.roomFirstDay.fish!=='found')acts.push('Пока тебя не было, рыбка чуть не сбежала. Хвост всё ещё торчит.');
   if(s.items.mouse)acts.push('Из чемодана пропала мышка. У кого там шуршит плед?');
   if(s.worn.star)acts.push('Вчерашняя звёздочка у окна опять качается. Усы тут точно ни при чём.');
   s.tale=gap>=2*D?'Я так долго слушал шаги за дверью. Вот теперь они точно твои.':acts[(s.visits+new Date(now).getHours())%acts.length];
   var prev=s.ritual['pet'+p];
   if(s.breakfast===new Date(now).getHours()&&gap>12*H&&gap<2*D)s.tale='Посмотри-ка на часы. Сейчас мы с тобой обычно завтракаем.';
   if(gap<2*D&&prev&&prev.count>=3)s.tale=['Пора для нашего утреннего «мур».','Уже день. Щёчку, как обычно?','Мой любимый час. Ты здесь и я здесь.','Уже тихо. Почешешь перед сном?'][p];
 }
 s.last=Math.max(s.last,now);return gap
}
function reward(s){s.coins++;s.bond++;if(s.bond>=4)s.items.rabbit=true}
function mark(s,k,t){
 if(t<(s.stamps[k]||0))return '';
 var today=day(t),first=s.marks[k]!==today;
 s.stamps[k]=t;s.marks[k]=today;
 if(first){
   reward(s);
   var p=period(t),r=s.ritual[k+p]||(s.ritual[k+p]={count:0});
   r.count++;
   if(r.count===3&&k==='pet'){
     memory(s,'ritual'+p,'Наше время',['Теперь по утрам Пряник сам ждёт твою ладонь.','Встреча днём стала вашим маленьким ритуалом.','Вечер начинается с щёчки.','Перед сном Пряник прислушивается к твоим шагам.'][p],'art/offer.webp',t);
     s.items.salmon=true;
   }
   // Суммарное доверие растёт и за первые события в пути или клинике.
 }
 if(k==='pet'){s.intro=true;s.sulk=0;s.tale=''}
 if(k==='sleep')s.sleepUntil=t+H*2;
 if(k==='play')s.games=(s.games||0)+1;
 if(['food','water','tray','pet'].every(function(x){return s.marks[x]===today})&&s.marks.day!==today){
   s.marks.day=today;s.days=(s.days||0)+1;s.coins+=2;
   memory(s,'first-day','Мой человек','Поел, попил, делами занялся. И за ушком почесали. Хороший день.','art/wash.webp',t);return 'Уютный день · ещё 2 лапки'
 }
 return first?'Доверие растёт · +1 лапка':''
}
function breakfast(s,k,t){
 var log=s.meals||(s.meals=[]),h=new Date(t).getHours();
 if(log.length&&day(log[0].at)===day(t)||t<(s.stamps.food||0))return;
 log.unshift({at:t,h:h,k:k});log.length=Math.min(5,log.length);
 if(log.filter(function(n){return Math.abs(n.h-h)<=1}).length>=3){
  s.breakfast=h;
  memory(s,'food-hour','Время завтрака','У миски есть свои часы. Пряник узнаёт, когда ждать тебя у завтрака.','art/crunch.webp',t)
 }
}
function feed(s,k,t){
 breakfast(s,k,t);
 var repeats=s.dishes[0]===k&&s.dishes[1]===k;
 s.dishes.unshift(k);s.dishes.length=Math.min(6,s.dishes.length);
 if(!repeats&&k!==s.like&&s.dishes.filter(function(x){return x===k}).length>=3)s.like=k;
 return repeats?'fussy':s.like===k?'happy':'full'
}
function buy(s,k,cost){
 var prices={star:3,mobile:5,ball:4};
 if(!prices[k]||cost!==prices[k])return false;
 if(!s.items[k]){if(s.coins<cost)return false;s.coins-=cost;s.items[k]=true}
 s.worn[k]=!s.worn[k];return true
}
g.Life={protect:protect,ready:ready,reward:reward,key:KEY,H:H,day:day,period:period,load:load,store:store,fresh:fresh,wants:wants,memory:memory,mark:mark,feed:feed,buy:buy,visit:visit};
})(window);
