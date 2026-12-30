const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const jobs=require("./index");

for(const [day,name,weekday,target] of [
  ["friday","akoFriday",5,"next-week"],
  ["sunday","akoSunday",0,"this-week"]
]){
  test(day+" 日本時間9時の通知と希望入力画面",async()=>{
    const trigger=jobs[name].__endpoint.scheduleTrigger;
    assert.equal(trigger.schedule,"0 9 * * "+weekday);
    assert.equal(trigger.timeZone,"Asia/Tokyo");
    const events={};
    let note,badge,url,result;
    const self={
      navigator:{setAppBadge:async n=>badge=n,clearAppBadge:async()=>badge=0},
      registration:{scope:"https://example.org/",showNotification:async(t,n)=>note=n},
      clients:{matchAll:async()=>[],openWindow:async u=>url=u},
      addEventListener:(k,f)=>events[k]=f
    };
    const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
    vm.runInNewContext(read("sw.js"),{self,URL});
    const waitUntil=p=>result=p;
    events.push({data:{text:()=>day},waitUntil});
    await result;
    assert.ok(read("index.html").includes((weekday===5?"金曜日":"日曜日")+"</b><br>"+note.body));
    assert.equal(badge,1);
    events.notificationclick({notification:{...note,close(){}},waitUntil});
    await result;
    assert.equal(badge,0);
    assert.equal(url,self.registration.scope+"#"+target);
  });
}
