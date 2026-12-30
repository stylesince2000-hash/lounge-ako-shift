// 外部から渡されたURLへの送信をブラウザのPushサービスに限定する。
const hosts=new Set(["web.push.apple.com","fcm.googleapis.com","updates.push.services.mozilla.com"]);
function parseSubscription(raw){
  const {endpoint,keys}=raw||{};
  if(typeof endpoint!=="string" || endpoint.length>2048) return null;
  let url;
  try { url=new URL(endpoint); } catch { return null; }
  if(url.protocol!=="https:" || !hosts.has(url.host) || url.username || url.password ||
     url.pathname==="/" || url.href!==endpoint) return null;
  const {auth,p256dh}=keys||{};
  if(typeof auth!=="string" || typeof p256dh!=="string" ||
     !/^[\w-]{22}$/.test(auth) || !/^[\w-]{87}$/.test(p256dh)) return null;
  return {endpoint,keys:{auth,p256dh}};
}

async function deliver(docs,send){
  let failures=0;
  for(let i=0;i<docs.length;i+=10){
    await Promise.all(docs.slice(i,i+10).map(async doc=>{
      const sub=parseSubscription(doc.data());
      if(!sub){ failures++; return; }
      try { await send(sub); }
      catch(e){
        if([404,410].includes(e.statusCode)) await doc.ref.delete();
        else failures++;
      }
    }));
  }
  if(failures) throw Error("配信失敗 "+failures+" 件");
}
module.exports={parseSubscription,deliver};
