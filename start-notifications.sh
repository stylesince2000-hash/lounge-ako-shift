#!/usr/bin/env bash
# 亜子シフト専用。Google Cloud Shell で bash start-notifications.sh を実行。
set -euo pipefail
cd "$(dirname "$0")"
project=lounge-ako
region=asia-northeast1
db=ako-reminders
secret=AKO_VAPID
step=請求設定の確認
trap 'echo "設定を完了できませんでした（$step）。" >&2' ERR

echo "亜子シフト ($project) の請求設定を確認しています。"
billing=$(gcloud billing projects describe "$project" --format='value(billingEnabled)')
if [[ ${billing,,} != true ]]; then
  echo "lounge-ako の請求が有効になっていません。Firebase のプランを確認してください。"
  exit 1
fi
echo '請求設定を確認しました。金曜・日曜の通知を設定します。'
step=事前テスト
if ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=22 ? 0 : 1)'; then
  if ! command -v nvm >/dev/null; then
    source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  fi
  nvm install 22
fi
npm ci --prefix functions --ignore-scripts --no-audit --no-fund
npm test --prefix functions
step=配信サービスの準備
gcloud services enable firestore.googleapis.com secretmanager.googleapis.com \
  cloudfunctions.googleapis.com cloudscheduler.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com run.googleapis.com --project="$project"

step=通知専用データベースの準備
databases=$(gcloud firestore databases list --project="$project" --format='value(name)')
if ! grep -Eq "(^|/)$db$" <<<"$databases"; then
  gcloud firestore databases create --database="$db" --location="$region" \
    --type=firestore-native --project="$project"
fi

step=配信用の鍵の準備
secrets=$(gcloud secrets list --project="$project" --format='value(name)')
if ! grep -Eq "(^|/)$secret$" <<<"$secrets"; then
  node -e 'process.stdout.write(JSON.stringify(require("./functions/node_modules/web-push").generateVAPIDKeys()))' |
    gcloud secrets create "$secret" --project="$project" --replication-policy=automatic --data-file=-
fi

step=通知機能の公開
npx --yes firebase-tools@16.0.1 deploy --project "$project" \
  --only functions:akoReminder,functions:akoFriday,functions:akoSunday

step=定期配信の確認
for day in Friday Sunday; do
  dow=5
  if [[ $day == Sunday ]]; then dow=0; fi
  gcloud scheduler jobs describe "firebase-schedule-ako$day-$region" \
    --project="$project" --location="$region" --format=json |
    jq -e --arg cron "0 9 * * $dow" '.schedule==$cron and .timeZone=="Asia/Tokyo" and .state=="ENABLED"' >/dev/null
done
step=通知受付の確認
curl -fsS --retry 3 -H 'Origin: https://stylesince2000-hash.github.io' \
  "https://$region-$project.cloudfunctions.net/akoReminder" |
  jq -e '.publicKey | strings | length == 87' >/dev/null
echo '設定完了：毎週金曜・日曜 朝9時（日本時間）。各端末で通知をオンにしてください。'
