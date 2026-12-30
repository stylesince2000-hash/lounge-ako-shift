const test=require("node:test");
const assert=require("node:assert/strict");
const {parseSubscription,deliver}=require("./reminders");
const sub={endpoint:"https://web.push.apple.com/abc",keys:{auth:"a".repeat(22),p256dh:"B".repeat(87)}};
test("ブラウザの配信先だけを受け付ける",()=>{
  assert.deepEqual(parseSubscription({...sub,name:"staff"}),sub);
  for(const endpoint of ["http://web.push.apple.com/test","https://example.org/","https://web.push.apple.com.example.org/test"]){
    assert.equal(parseSubscription({...sub,endpoint}),null);
  }
  assert.equal(parseSubscription({endpoint:sub.endpoint}),null);
});
test("失効した端末だけを削除し他の端末には配信する",async()=>{
  const deleted=[],sent=[];
  const docs=[404,410,503,200].map(status=>({
    data:()=>({...sub,endpoint:sub.endpoint+"/"+status}),ref:{delete:async()=>deleted.push(status)}
  }));
  await assert.rejects(deliver(docs,async s=>{
    const code=Number(s.endpoint.split("/").pop());
    if(code!==200) throw {statusCode:code};
    sent.push(code);
  }),/1 件/);
  assert.deepEqual(deleted,[404,410]);
  assert.deepEqual(sent,[200]);
});
