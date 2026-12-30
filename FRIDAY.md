# 亜子シフトの金曜・日曜通知

スタッフ画面の下部で「🔔 通知設定」を開き、端末ごとに通知をオンにします。ホーム画面に追加したアプリで利用してください。iPhone は iOS 16.4 以降で、Safari の共有メニューからホーム画面に追加し、そのアイコンから起動して許可します。端末側の通知設定でバッジも許可してください。Android のバッジの有無や数字・点の表示は端末やランチャーに依存します。

毎週金曜・日曜の午前9時（日本時間）に配信を開始します。

- 金曜日「来週の希望シフトを、お手すきのときに入力していただけると助かります。」
- 日曜日「希望シフトの入力がまだの方は、ご協力をお願いします。いつもありがとうございます。」

希望入力済みでも届きます。通知をタップすると、必要なログインと名前選択を経て対象週の希望入力画面（金曜は「来週」、日曜は翌月曜日からの「今週」）を開きます。アプリを開くとバッジを解除します。配信は端末単位で、ログアウト後も続きます。共有端末や退職時は通知をオフにしてください。

## 初回の本番設定

Firebase プロジェクト lounge-ako の管理権限、Blaze プラン、Node.js 22、Firebase CLI が必要です。Cloud Functions、Cloud Scheduler、Secret Manager、名前付き Firestore データベースの利用料が発生することがあります。既存のシフト用 Realtime Database のルールは変更しません。

1. リポジトリのルートで管理者アカウントにログインし、対象を確認します。

```sh
firebase login
firebase projects:list
npm ci --prefix functions
npm test --prefix functions
```

2. 端末の Push 購読情報だけを保管する専用 Firestore データベースを作成します。ネイティブモードでクライアントからの読み書きは禁止します。すでに存在する場合は用途とアクセス制御を確認し、再作成は不要です。

```sh
firebase firestore:databases:create ako-reminders --location asia-northeast1 --project lounge-ako
```

3. 初回のみ配信用の鍵を生成し、直接 Secret Manager に保存します。既存の AKO_VAPID は上書きしないでください。鍵を変更すると全端末で再登録が必要です。

```sh
node -e 'process.stdout.write(JSON.stringify(require("./functions/node_modules/web-push").generateVAPIDKeys()))' | firebase functions:secrets:set AKO_VAPID --format=json --data-file=- --project lounge-ako
```

4. 対象の3関数だけをデプロイします。実行サービスアカウントには専用 DB の読み書き権限が必要です。公開 API は購読登録・解除と公開鍵の取得だけに使用します。

```sh
firebase deploy --only functions:akoReminder,functions:akoFriday,functions:akoSunday --project lounge-ako
```

5. Cloud Scheduler で タイムゾーンがともに Asia/Tokyo で、akoFriday が `0 9 * * 5`、akoSunday が `0 9 * * 0` になっていることを確認します。GitHub Pages に index.html、reminder.js、sw.js、version.json を一緒に反映します。GitHub Pages の公開だけでは定期配信は開始されません。
6. テスト端末だけを登録した段階で Cloud Scheduler のジョブを手動実行し、アプリを閉じた状態で通知本文、バッジ、タップ後の表示を確認します。登録済みの全端末に届くため、スタッフへの案内後の手動実行には注意してください。
