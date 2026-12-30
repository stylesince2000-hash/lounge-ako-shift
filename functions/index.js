const {onRequest} = require("firebase-functions/v2/https");
const {onSchedule} = require("firebase-functions/v2/scheduler");
const {defineJsonSecret} = require("firebase-functions/params");
const {initializeApp} = require("firebase-admin/app");
const {getFirestore} = require("firebase-admin/firestore");
const {createHash} = require("node:crypto");
const webpush = require("web-push");
const {parseSubscription, deliver} = require("./reminders");

initializeApp();
const devices = () => getFirestore("ako-reminders").collection("devices");
const keys = defineJsonSecret("AKO_VAPID");
const options = {region:"asia-northeast1", secrets:[keys], maxInstances:2};
const origin = "https://stylesince2000-hash.github.io";

exports.akoReminder = onRequest({...options, cors:origin}, async (req,res)=>{
  res.set("Cache-Control","no-store");
  if(req.get("origin")!==origin) return res.sendStatus(403);
  if(req.method==="GET") return res.json({publicKey:keys.value().publicKey});
  if(req.method!=="POST" || !req.is("application/json")) return res.sendStatus(400);
  const subscription=parseSubscription(req.body?.subscription);
  if(!subscription || typeof req.body.enabled!=="boolean") return res.sendStatus(400);
  const id=createHash("sha256").update(subscription.endpoint).digest("hex");
  const ref=devices().doc(id);
  if(req.body.enabled) await ref.set(subscription);
  else await ref.delete();
  res.sendStatus(204);
});

async function sendReminder(day){
  const vapidDetails={subject:origin+"/lounge-ako-shift/", ...keys.value()};
  const snapshot=await devices().get();
  await deliver(snapshot.docs, sub=>webpush.sendNotification(sub,day,{
    vapidDetails, TTL: 12*3600, topic:"ako-"+day, timeout:10000
  }));
}

const weekly={...options, timeZone:"Asia/Tokyo", retryCount:0};
exports.akoFriday=onSchedule({...weekly,schedule:"0 9 * * 5"},()=>sendReminder("friday"));
exports.akoSunday=onSchedule({...weekly,schedule:"0 9 * * 0"},()=>sendReminder("sunday"));
