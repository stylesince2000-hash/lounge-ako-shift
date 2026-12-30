const tag="ako-friday";
const home=self.registration.scope;
self.addEventListener("push",event=>{
  const day=event.data?.text();
  if(day!=="friday" && day!=="sunday") return;
  const body=day==="friday"
    ? "来週の希望シフトを、お手すきのときに入力していただけると助かります。"
    : "希望シフトの入力がまだの方は、ご協力をお願いします。いつもありがとうございます。";
  event.waitUntil(Promise.all([
    self.registration.showNotification("Lounge亜子 シフト",{
      body, data:{day},
      icon:new URL("icon.png",home).href, tag
    }),
    self.navigator.setAppBadge?.(1)?.catch(()=>{})
  ]));
});
self.addEventListener("notificationclick",event=>{
  // 亜子シフトでは日曜の「今週」は翌月曜日から始まる。
  const target=event.notification.data?.day==="sunday" ? "this-week" : "next-week";
  event.notification.close();
  event.waitUntil((async()=>{
    await self.navigator.clearAppBadge?.()?.catch(()=>{});
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const app=windows.find(w=>w.url.startsWith(home));
    if(!app) return self.clients.openWindow(home+"#"+target);
    app.postMessage(target);
    return app.focus();
  })());
});
