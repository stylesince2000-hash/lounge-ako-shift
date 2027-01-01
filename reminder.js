(()=>{
  const api="https://asia-northeast1-lounge-ako.cloudfunctions.net/akoReminder";
  const panel=document.getElementById("friday");
  const button=document.getElementById("fridayToggle");
  const status=document.getElementById("fridayStatus");
  const enabledKey="akoFridayEnabled";
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
  const supported="serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let registration, subscription, publicKey;
  let busy=false;

  // 配信サービスが公開されてから、スタッフ画面に設定を表示する。
  async function checkAvailability(){
    if(document.hidden || !currentEmpId ||
       !document.getElementById("emp").classList.contains("active")) return;
    if(!panel.hidden){
      if(button.disabled && !busy) await prepare();
      return;
    }
    try{
      const res=await fetch(api,{cache:"no-store"});
      if(res.ok && (await res.json()).publicKey){
        panel.hidden=false;
        await prepare();
      }
    }catch{ /* 通信復帰後の再表示時に再確認 */ }
  }
  document.addEventListener("staff-screen",checkAvailability);
  document.addEventListener("visibilitychange",checkAvailability);
  window.addEventListener("online",checkAvailability);
  checkAvailability();

  async function updateServer(sub,enabled){
    const response=await fetch(api,{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({subscription:sub,enabled})
    });
    if(!response.ok) throw Error("配信設定を保存できませんでした。");
  }
  function display(){
    const on=!!subscription && localStorage.getItem(enabledKey)==="1";
    button.textContent=on?"オン":"オフ";
    button.setAttribute("aria-checked",String(on));
    button.disabled=false;
    status.textContent="";
  }
  async function prepare(){
    if(busy) return;
    if(ios && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches){
      status.textContent="Safariの共有から「ホーム画面に追加」し、追加したアイコンから開いてください（iOS 16.4以降）。";
      return;
    }
    if(!supported){ status.textContent="このブラウザではプッシュ通知を利用できません。"; return; }
    if(Notification.permission==="denied"){
      status.textContent="端末の設定で、このアプリの通知を許可してください。";
      return;
    }
    busy=true;
    button.disabled=true;
    status.textContent="通知設定を確認中…";
    try{
      await navigator.serviceWorker.register("./sw.js");
      registration=await navigator.serviceWorker.ready;
      subscription=await registration.pushManager.getSubscription();
      if(!subscription){
        const res=await fetch(api);
        if(!res.ok) throw Error();
        publicKey=(await res.json()).publicKey;
        if(!publicKey) throw Error();
      }
      display();
    }catch{
      status.textContent="通知サービスに接続できません。時間をおいて開き直してください。";
    }finally{busy=false;}
  }
  button.addEventListener("click",async()=>{
    if(busy) return;
    busy=true;
    button.disabled=true;
    try{
      if(subscription && localStorage.getItem(enabledKey)==="1"){
        await updateServer(subscription,false);
        localStorage.removeItem(enabledKey);
        await subscription.unsubscribe();
        subscription=null;
        busy=false;
        return prepare();
      }
      if(await Notification.requestPermission()!=="granted"){
        status.textContent="通知をオンにするには端末で通知を許可してください。";
        return;
      }
      subscription=subscription || await registration.pushManager.subscribe({
        userVisibleOnly:true, applicationServerKey:publicKey
      });
      await updateServer(subscription,true);
      localStorage.setItem(enabledKey,"1");
      display();
    }catch{
      display();
      status.textContent="通知設定を変更できませんでした。もう一度お試しください。";
    }finally{busy=false;}
  });

  function clearReminder(){
    if(document.hidden || !supported) return;
    navigator.clearAppBadge?.()?.catch(()=>{});
    navigator.serviceWorker.getRegistration().then(async reg=>{
      if(!reg) return;
      for(const n of await reg.getNotifications({tag:"ako-friday"})) n.close();
    }).catch(()=>{});
  }
  window.addEventListener("pageshow",clearReminder);
  document.addEventListener("visibilitychange",clearReminder);
  navigator.serviceWorker?.addEventListener("message",event=>{
    if(event.data!=="next-week" && event.data!=="this-week") return;
    if(currentEmpId && document.getElementById("emp").classList.contains("active")){
      empInputMode=event.data==="this-week"?"week0":"week1";
      empView("input");
    }else location.hash=event.data;
  });
})();
