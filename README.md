# OKO TRADE

おこ鯖の取引価格共有サイトです。

## Netlify セットアップ

1. このGitHubリポジトリをNetlifyに接続してデプロイします。
2. Netlifyの **Project configuration → Environment variables** を開きます。
3. **Add a variable** で次の環境変数を登録します。
   - Key: `OKO_ADMIN_PASSWORD`
   - Value: 管理者だけが知っている十分に長いパスワード
4. 保存後、Netlifyで再デプロイします。

価格投稿はNetlify Blobsに共有保存され、承認されると全員の価格一覧に表示されます。承認・却下には上記の管理者パスワードが必要です。ピン留めは各利用者のブラウザ内に保存されます。

## 注意

Netlify Blobsは小規模なコミュニティ向けのシンプルな共有保存先です。大量アクセスや同時更新が多い場合は、トランザクション対応のデータベースへの移行を検討してください。
