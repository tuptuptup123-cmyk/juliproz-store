(()=>{
  'use strict';
  const button=document.getElementById('openQuickChat'),dialog=document.getElementById('quickChatDialog');
  if(!button||!dialog||document.documentElement.dataset.storefront!=='website')return;
  const form=dialog.querySelector('form'),message=form.elements.message,contact=form.elements.contact;
  const submit=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]'),close=form.querySelector('[data-close]');
  const ru={title:'Написать Юле',close:'Закрыть',message:'Сообщение',contact:'Куда тебе ответить?',hint:'Telegram, телефон или email',send:'Отправить',sending:'Отправляем…',sent:'Сообщение принято. Юля ответит по указанному контакту.',rate:'Слишком много сообщений. Попробуй через минуту.',error:'Не удалось отправить. Сообщение осталось здесь — попробуй ещё раз.'};
  const en={title:'Message Julie',close:'Close',message:'Message',contact:'Where can Julie reply?',hint:'Telegram, phone or email',send:'Send',sending:'Sending…',sent:'Message received. Julie will reply using the contact you shared.',rate:'Too many messages. Please try again in a minute.',error:'Couldn’t send. Your draft is still here. Please try again.'};
  let busy=false,feedback='',submission=null;
  function sync(){
    const copy=document.documentElement.lang==='en'?en:ru;
    button.setAttribute('aria-label',copy.title);
    document.getElementById('quickChatTitle').textContent=copy.title;
    close.setAttribute('aria-label',copy.close);
    message.labels[0].textContent=copy.message;
    contact.labels[0].textContent=copy.contact;
    contact.placeholder=copy.hint;
    submit.textContent=busy?copy.sending:copy.send;
    submit.disabled=busy;
    status.textContent=copy[feedback]||'';
  }
  button.hidden=false;
  const consent=document.getElementById('analyticsConsent');
  if(consent&&window.ResizeObserver){
    const position=()=>{
      const area=consent.getBoundingClientRect(),hit=area.width&&button.getBoundingClientRect().right>=area.left;
      button.style.setProperty('--consent-overlap',hit?(area.height+10)+'px':'0px');
    };
    new ResizeObserver(position).observe(consent);
    window.addEventListener('resize',position);
  }
  button.addEventListener('click',()=>{if(feedback==='sent')feedback='';sync();dialog.showModal()});
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const b=dialog.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dialog.close()});
  form.addEventListener('input',()=>{if(!busy&&feedback){feedback='';sync()}});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy)return;
    const text=message.value.trim(),replyTo=contact.value.trim();
    if(!text){message.focus();return}if(replyTo.length<2){contact.focus();return}
    if(!submission||submission.message!==text||submission.contact!==replyTo)submission={id:crypto.randomUUID(),message:text,contact:replyTo};
    busy=true;feedback='';message.readOnly=contact.readOnly=true;sync();
    try{
      const response=await fetch('/api/website-inbox',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(submission),signal:AbortSignal.timeout(20000)});
      if(response.status===202&&(await response.json()).accepted===true){feedback='sent';form.reset();submission=null}
      else feedback=response.status===429?'rate':'error';
    }catch{feedback='error'}
    finally{busy=false;message.readOnly=contact.readOnly=false;sync()}
  });
  document.addEventListener('site-language-change',sync);
  sync();
})();
