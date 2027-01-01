/* Сайт: экран покупки тот же, что в Android. Заказ ведёт web/kassa.js. */
(function (w) {
  'use strict';
  var box = document.createElement('dialog');
  box.id = 'city-pass';
  box.setAttribute('aria-labelledby','cp-title');
  document.body.appendChild(box);
  var status = {state:'loading'}, seq = 0, latest = 0, waiters = Object.create(null);
  var busy = false, revision = 0, answer, content, inquiry, screen = '', verified = false;
  var catalog = {
    posad:{name:'Сергиев Посад',image:'sergiev-posad',story:'Кто внутри?',clue:'Пряник толкает лбом большую матрёшку, а открыть её помогает ребёнок. Дома о поездке можно почитать в книге.'},
    volga:{name:'Ярославль',image:'yaroslavl',story:'Медведь по росту',clue:'Пряник смотрит снизу вверх на огромного снежного медведя и находит мишку себе по росту. Дома о поездке можно почитать в книге.'}
  };
  var ids = Object.keys(catalog), selected='', info={posad:{state:'loading'},volga:{state:'loading'}};
  var terms = w.HvCityTerms || {};
  var consentRevision = '2027-01-01-web1';
  var documentsReady = ['offer','privacy','consent'].every(function(key) {
    var doc = terms[key];
    return doc && doc.title && Array.isArray(doc.items) && doc.items.some(function(item) {
      return Array.isArray(item) && typeof item[1]==='string' && item[1].endsWith(consentRevision);
    });
  });
  var updateRequired = false;
  var price = '199 ₽';
  // Serif headings have no ruble glyph: spell the currency out there (as in Google Play 16).
  var priceTitle = '199\u00a0руб.';
  function request(action,payload,city) {
    return new Promise(function(resolve) {
      if (!w.HvCities || !w.HvCities.request) { resolve({state:'unavailable'}); return; }
      var id = 'cities.' + Date.now() + '.' + (++seq);
      var timer=setTimeout(function(){
        if(action==='buy'||action==='continue')request('dismiss');
        done({state:'error'});
      },action==='status'||action==='dismiss'?2500:action==='buy'?45000:30000);
      function done(r) { clearTimeout(timer); delete waiters[id]; resolve(r || {state:'error'}); }
      waiters[id]=done;
      try { w.HvCities.request(action==='dismiss'?action:action+':'+city,payload || '',id); } catch(e) {done({state:'error'});}
    });
  }
  w.HvCitiesResult=function(id,result){if(waiters[id])waiters[id](result);};
  var formState='';
  function stateKey(){return [status.state,!!status.retry,!!status.expired,!!status.legacy,!!status.canContinue].join('.');}
  function refreshOffer() {
    if(busy || !verified || !box.open || content)return;
    if(screen==='choose'||screen==='wait'||
       ((screen==='pending'||screen==='owned'||screen==='update') && formState!==stateKey())||
       ((screen==='buy'||screen==='unavailable') && formState!==stateKey())||
       (screen==='restore' && status.state==='owned'))offer();
  }
  var reading;
  function read() {
    reading=readSnapshot(++latest);
    return reading;
  }
  async function readSnapshot(n) {
    var results=await Promise.all(ids.map(function(city){return request('status','',city);}));
    if(n!==latest)return reading;
    var changed=false;
    ids.forEach(function(city,i){
      var result=results[i];
      if(!/^(free|owned|pending|refunded|canceled|error|unavailable)$/.test(result.state))result={state:'error'};
      // A delayed or missing local callback is not a confirmed refund.
      if((result.state==='error'||result.state==='unavailable')&&info[city].state==='owned')return;
      if(info[city].state!==result.state)changed=true;
      info[city]=result;
    });
    if(selected)status=info[selected];
    if(changed)w.dispatchEvent(new Event('hvcityaccess'));
    refreshOffer();
  }
  w.addEventListener('hvcitieschange',read);
  function call(id,text,style) {
    return '<button type="button" data-cp="'+id+'" class="cp-'+(style||'main')+'">'+text+'</button>';
  }
  function head(label) {
    return '<div class="cp-top"><span>'+label+'</span>'+call('close','×','close')+'</div>';
  }
  function render(key,title,html) {
    revision++;screen=key;box.dataset.screen=key;
    box.innerHTML=head('Пряник · Для взрослых')+'<div class="cp-in"><h2 id="cp-title" tabindex="-1">'+title+'</h2>'+html+'</div>';
    box.querySelector('.cp-close').setAttribute('aria-label','Закрыть');
    box.scrollTop=0;
    box.querySelector('h2').focus({preventScroll:true});
  }
  function docs() {
    return '<div class="cp-docs">'+call('offer','Условия покупки','text')+
      call('privacy','Конфиденциальность','text')+call('consent','Текст согласия','text')+'</div>';
  }
  function notice(message) {
    var el=box.querySelector('[role=status]');
    if(el){el.textContent=message;el.scrollIntoView({block:'nearest'});}
  }
  // The keypad works even when Android receives no hardware keys and hides its IME.
  // Keep the real input for users who tap it to open their phone's own keyboard.
  function gate(wrong) {
    verified=false;
    var a=Math.floor(Math.random()*8)+12,b=Math.floor(Math.random()*5)+4;
    if(wrong&&String(a*b)===answer)b=b===8?4:b+1;
    answer=String(a*b);
    var keys='';
    for(var i=1;i<=9;i++)keys+=call(String(i),String(i),'digit');
    render('gate','Передайте телефон взрослому',
      '<p class="cp-intro">Тула бесплатна. Взрослый может открыть отдельный город или восстановить поездку по чеку.</p>'+
      '<div class="cp-sum"><label for="cp-answer">Сколько будет '+a+' × '+b+'?</label>'+
      '<input type="text" id="cp-answer" aria-describedby="cp-hint" inputmode="numeric" enterkeyhint="done" maxlength="3" placeholder="Ответ" autocomplete="off" spellcheck="false"></div>'+
      '<div role="status" id="cp-hint" data-error="'+wrong+'">'+(wrong?'Ответ не совпал. Новый пример.':'Введите ответ кнопками ниже.')+'</div>'+
      '<div class="cp-pad" role="group" aria-label="Ввод ответа">'+keys+
      call('clear','Очистить','edit')+call('0','0','digit')+call('erase','Стереть','edit')+'</div>'+
      call('verify','Продолжить')+call('privacy','Конфиденциальность','text'));
  }
  function edited(field) {
    var digits=field.value.replace(/[^0-9]/g,'').slice(0,3);
    if(field.value!==digits)field.value=digits;
    var hint=box.querySelector('#cp-hint');
    hint.removeAttribute('data-error');
    hint.textContent=digits?'Ваш ответ — '+digits+'.':'Введите ответ кнопками ниже.';
  }
  function press(key) {
    var field=box.querySelector('#cp-answer');
    if(key==='clear')field.value='';
    else if(key==='erase')field.value=field.value.slice(0,-1);
    else if(field.value.length<3)field.value+=key;
    else {notice('Максимум три цифры.');return;}
    edited(field);
  }
  function showDoc(key) {
    if (!terms[key] || !Array.isArray(terms[key].items) || content) return;
    content=document.createDocumentFragment();
    while(box.firstChild)content.appendChild(box.firstChild);
    inquiry=screen;
    render('document',terms[key].title,'<article></article>'+call('return','Назад'));
    var article=box.querySelector('article');
    terms[key].items.forEach(function(p) {
      var el=document.createElement(p[0]==='p'?'p':'h3');el.textContent=p[1];article.appendChild(el);
    });
    var close=box.querySelector('.cp-close');
    close.setAttribute('aria-label','Вернуться');close.textContent='←';
  }
  function back() {
    if(!box.open)return false;
    if(content) {
      box.textContent='';box.appendChild(content);content=null;screen=inquiry;box.dataset.screen=screen;box.scrollTop=0;
      if(screen==='gate')box.querySelector('h2').focus({preventScroll:true});
      refreshOffer();
    } else close();
    return true;
  }
  function close() {
    if(busy)request('dismiss');
    revision++; verified=false;content=null;answer=null;screen='';selected='';
    if(box.open)box.close();
    box.textContent='';
  }
  function choose() {
    selected='';
    render('choose','Путешествия Пряника',
      '<p>Тула бесплатна. Остальные города можно открыть по отдельности. Подписки нет.</p>'+
      ids.map(function(city){
        var c=catalog[city], saved=info[city];
        var label=({owned:'Доступ открыт',pending:'Проверить заказ',loading:'Проверяем доступ',
          unavailable:'Проверить доступ',error:'Восстановить доступ'})[saved.state]||price;
        return '<button class="cp-city" data-cp="choose-'+city+'" type="button">'+
          '<img src="journeys/media/'+c.image+'-arrive-cat-winter.webp" alt="">'+
          '<span><strong>'+c.name+'</strong><small>'+c.story+'</small><b>'+label+'</b></span></button>';
      }).join('')+docs()+call('close','Вернуться в игру','alt'));
  }
  function offer() {
    if(!verified||!box.open)return;
    if(!selected){choose();return;}
    status=info[selected];formState=stateKey();
    var c=catalog[selected], other=call('cities','Все города','text');
    if(busy||status.state==='loading'){
      render('wait','Проверяем доступ','<p>Вы выбрали город «'+c.name+'». Подождите немного.</p>');return;
    }
    if(status.state==='owned') {
      render('owned',c.name,'<p>'+(status.legacy?'По прежнему чеку открыты Сергиев Посад и Ярославль.':'Поездка открыта.')+
        ' Она сохранена в этом браузере. Сохраните чек: если браузер удалит данные сайта или вы смените телефон, поездку вернёт код из него.</p>'+call('close','Вернуться в игру')+other+docs());return;
    }
    if(!documentsReady) {
      render('update','Обновите страницу','<p>Не удалось открыть действующие условия. Если вы уже заплатили, не платите повторно.</p>'+
        (status.state==='pending'?call('check','Проверить оплату'):'')+call('close','Вернуться в игру','alt'));return;
    }
    if(status.state==='pending' && (!status.retry || status.expired || status.legacy)) {
      render('pending',status.legacy?'Прежний заказ':c.name,
        '<p>'+(status.legacy?'Проверяем прежний заказ на два города.':status.expired?
          'Срок проверки истёк. Сохраните чек и обратитесь в поддержку, если код не поможет.':'Заказ уже есть.')+
        ' Если деньги списались, не платите повторно.</p><div role="status"></div>'+call('check','Проверить оплату')+
        (status.canContinue&&!status.legacy&&!status.expired?call('continue','Вернуться к оплате '+price,'alt'):'')+
        call('restore','У меня есть чек','text')+other+docs());return;
    }
    if(updateRequired) {
      render('update','Обновите страницу','<p>Для новой покупки обновите страницу. Если вы уже заплатили, не платите повторно.</p>'+
        (status.state==='pending'?call('check','Проверить оплату'):'')+
        call('restore','Восстановить по чеку','alt')+other+docs());return;
    }
    var hint=({refunded:'Возврат оформлен. Всё, что вы делали с Пряником, осталось в игре.',
      canceled:'Заказ отменён. Можно оформить новый.'})[status.state];
    if(status.retry)hint='Связь прервалась. Для продолжения введите ту же почту. Если деньги списались, проверьте оплату или введите код из чека.';
    var possible=/^(free|pending|refunded|canceled)$/.test(status.state);
    formState=stateKey();
    render('buy',c.name+' · '+priceTitle,
      '<figure><img src="journeys/media/'+c.image+'-arrive-cat-winter.webp" alt=""><figcaption>'+c.story+'</figcaption></figure>'+
      '<p>'+c.clue+' <b>Разовый платёж за один город.</b> '+'Поезд отправляется сразу, ждать не нужно.'+' Возвращаться можно без доплаты.</p>'+
      (hint?'<p class="cp-note">'+hint+'</p>':'')+
      (status.retry?call('check','Проверить оплату','alt'):'')+
      (possible?'<label for="cp-mail">Почта взрослого для чека и кода</label>'+
      '<input type="email" autocomplete="off" autocapitalize="none" spellcheck="false" id="cp-mail" maxlength="242" placeholder="name@example.ru">'+
      '<label class="cp-check"><input type="checkbox" id="cp-terms"><span>Мне есть 18 лет. Принимаю условия покупки.</span></label>'+
      '<label class="cp-check"><input type="checkbox" id="cp-data"><span>Согласен на обработку данных заказа и передачу моей почты, названия поездки с кодом восстановления и суммы покупки в ООО НКО «ЮМани» (ЮKassa) для оплаты и чека.</span></label>'+
      docs()+'<div role="status"></div>'+call('buy',(status.retry?'Продолжить заказ на '+price:'Оплатить '+price+' через ЮKassa')+'<br>'+c.name):
      '<p>Не удалось проверить заказ. Если вы уже заплатили, сохраните чек.</p>'+call('check','Проверить статус')+docs())+
      call('restore','Уже оплатили? Восстановить','text')+other);
  }
  function restore() {
    render('restore',catalog[selected].name+' · чек',
      '<p>Введите код из названия поездки в чеке ЮKassa. Код прежнего набора вернёт обе поездки. Сохранения останутся на устройстве.</p>'+
      '<label for="cp-code">Код из чека</label><input id="cp-code" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="18" placeholder="XXX-XXXX-XXXX">'+
      '<label class="cp-check"><input type="checkbox" id="cp-data"><span>Согласен на проверку кода и обработку данных заказа для восстановления доступа.</span></label>'+
      docs()+'<div role="status"></div>'+call('redeem','Восстановить доступ')+call('offerPage','Назад','text')+call('cities','Все города','text'));
  }
  async function run(action,payload) {
    if(busy || !verified || !box.open || !selected)return;
    busy=true;
    render('wait',action==='buy'?'Открываем ЮKassa':'Проверяем заказ','<p role="status">Подождите немного. Не закрывайте игру.</p>');
    var turn=revision;
    var r=await request(action,payload,selected);
    if(r.state==='updateRequired')updateRequired=true;
    // A callback may predate a refund. Access comes from the latest durable native state.
    await read();
    busy=false;
    if(turn!==revision||!verified||!box.open){
      if(verified&&box.open&&screen==='wait')offer();
      return;
    }
    if(action==='buy'&&r.state==='unavailable'&&status.state!=='owned') {
      formState=stateKey();
      render('unavailable',catalog[selected].name+' · '+priceTitle,
        '<p role="status">Покупка временно недоступна. Если уже оплатили, проверьте заказ или восстановите доступ.</p>'+
        (status.state==='pending'?call('check','Проверить заказ'):'')+
        call('restore','Восстановить доступ','alt')+call('offerPage','Назад','text')+call('cities','Все города','text')+docs());
      return;
    }
    if(action==='restore'&&status.state!=='owned'&&!updateRequired)restore();
    else offer();
    var msg={
      verifying:'Платёж ещё проверяется. Не платите повторно. Попробуйте восстановить доступ позже.',
      cityMismatch:'Чек на другой город. Выберите город из чека.',
      canceled:action==='restore'?'Этот заказ отменён. Проверьте код из чека за поездку.':'Оплата не прошла. Можно попробовать ещё раз. Если деньги списались, не платите повторно: поможет код из чека.',
      refunded:'По этому чеку оформлен возврат. Доступ не восстановлен.',
      pending:action==='check'?'Оплата пока не поступила. Если вы только что заплатили, подождите минуту и проверьте ещё раз.':'',
      invalid:action==='restore'?'Код не подошёл. Сверьте его с чеком.':'Проверьте почту. Для продолжения нужна та же почта, что и в заказе.',
      unavailable:'Связь с кассой недоступна. Проверьте интернет. Если уже заплатили, сохраните чек.',
      error:'Не удалось получить ответ. Если уже заплатили, проверьте заказ или используйте код из чека.'
    }[r.state];
    if(msg)notice(msg);
  }
  box.addEventListener('click',function(e){
    var b=e.target.closest('[data-cp]'); if(!b)return;
    e.stopPropagation();
    var k=b.dataset.cp;
    if(k==='close'||k==='return'){back();return;}
    if(k==='privacy'||k==='offer'||k==='consent'){showDoc(k);return;}
    if(screen==='gate') {
      if(/^[0-9]$/.test(k)||k==='erase'||k==='clear'){press(k);return;}
      if(k!=='verify')return;
      var value=box.querySelector('#cp-answer').value;
      if(!value){notice('Сначала введите ответ.');return;}
      if(value!==answer){gate(true);return;}
      verified=true;answer=null;offer();return;
    }
    if(!verified||busy||content)return;
    if(k==='cities'){choose();return;}
    if(screen==='choose'&&k.indexOf('choose-')===0&&ids.indexOf(k.slice(7))!==-1){selected=k.slice(7);offer();return;}
    if(screen==='lost'&&k.indexOf('chek-')===0&&ids.indexOf(k.slice(5))!==-1){selected=k.slice(5);status=info[selected];restore();return;}
    if(!selected)return;
    if(k==='check') {run('check');return;}
    if(k==='continue'&&screen==='pending'&&status.canContinue){run('continue');return;}
    if(k==='restore'){restore();return;}
    if(k==='offerPage'){offer();return;}
    if(k==='redeem'&&screen==='restore'){
      var code=box.querySelector('#cp-code').value.toUpperCase().replace(/[\s-]/g,'');
      if(!/^[A-Z]{3}[A-Z0-9]{8}$/.test(code)){notice('Введите 11 букв и цифр из чека.');return;}
      if(!box.querySelector('#cp-data').checked){notice('Подтвердите согласие на проверку кода.');return;}
      run('restore',code.slice(0,3)+'-'+code.slice(3,7)+'-'+code.slice(7));return;
    }
    if(k==='buy'&&screen==='buy'){
      var field=box.querySelector('#cp-mail'), email=field.value.trim();
      if(!email || !field.checkValidity() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){
        notice('Введите почту для чека.');field.focus();return;
      }
      if(!box.querySelector('#cp-terms').checked||!box.querySelector('#cp-data').checked){
        notice('Для оплаты подтвердите оба пункта.');return;
      }
      run('buy',email);
    }
  });
  box.addEventListener('input',function(e){
    if(screen==='gate'&&e.target.id==='cp-answer'&&!e.isComposing)edited(e.target);
  });
  // Hardware entry before the field is tapped, including after a keypad click.
  // Inside the field the browser handles digits, selection, deletion and IME input once.
  document.addEventListener('keydown',function(e){
    if(!box.open||screen!=='gate'||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Enter'&&!e.target.closest('button')) {
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)box.querySelector('[data-cp=verify]').click();
    } else if(e.target.id!=='cp-answer'&&(/^[0-9]$/.test(e.key)||e.key==='Backspace'||e.key==='Delete')) {
      e.preventDefault();e.stopPropagation();
      press(e.key==='Backspace'?'erase':e.key==='Delete'?'clear':e.key);
      // A subsequent Enter should check the typed answer, not re-click a keypad key.
      if(e.target.closest('button'))box.querySelector('h2').focus({preventScroll:true});
    }
  },true);
  box.addEventListener('keydown',function(e){e.stopPropagation();});
  box.addEventListener('cancel',function(e){e.preventDefault();back();});
  document.addEventListener('visibilitychange',function(){if(document.hidden)close();else read();});
  w.HvPass={
    owned:function(city){return city==='tula'||(ids.indexOf(city)!==-1&&info[city].state==='owned');},
    open:function(city){
      if(box.open)return;
      selected=ids.indexOf(city)!==-1?city:'';
      box.showModal();gate(false);read();
    },
    // Взрослый только что вернулся со страницы оплаты: второй раз пример не спрашиваем.
    paid:function(city){if(box.open||ids.indexOf(city)===-1)return;selected=city;box.showModal();verified=true;info[city]={state:'pending'};run('check');},
    // Банк вернул взрослого в браузер, где заказа нет.
    lost:function(){if(box.open)return;selected='';box.showModal();verified=true;render('lost','Где открыть поездку','<p>В этом браузере нет сегодняшней оплаты. Если деньги списались, не платите повторно. Поездка откроется там, где вы начинали оплату.</p><p>Её можно открыть и здесь по коду из чека. Чек придёт на почту.</p>'+ids.map(function(city){return call('chek-'+city,'Чек на '+catalog[city].name);}).join('')+call('close','Вернуться в игру','alt')+docs());},
    pending:function(city){return ids.some(function(id){return (!city||id===city)&&info[id].state==='pending';});},
    back:back,
    footer:function(){
      var count=ids.filter(function(city){return info[city].state==='owned';}).length;
      var pending=ids.some(function(city){return info[city].state==='pending';});
      var msg=pending?'Проверить заказ':count===2?'Все поездки открыты':'Поездки и чеки';
      return '<button type="button" data-j="parents" class="cp-family"><strong>'+msg+'</strong><span>Раздел для взрослых</span></button>';
    }
  };
  w.HvPass.ready=read();
})(window);
