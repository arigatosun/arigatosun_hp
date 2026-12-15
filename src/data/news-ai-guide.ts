// 管理画面「AIで作成の使い方」（/admin/news/guide）に出すマニュアルの本文。
// 画面の流れを変えたときは、ここも合わせて直す。

import { AI_COST_GUIDE_TIP } from './ai-usage-cost';

export interface NewsAiGuideStep {
  text: string;
  /** 補足（小さく出す） */
  notes?: string[];
}

export interface NewsAiGuideRole {
  id: string;
  title: string;
  lead: string;
  steps: NewsAiGuideStep[];
  /** 強調して出す注意 */
  caution?: string;
  /** その作業を始める画面 */
  link: { href: string; label: string };
}

export const NEWS_AI_GUIDE_LEAD =
  '担当者が材料を入力し、AIが記事の下書きとチェック結果を作ります。確認する人が下書きを確かめ、AIとやり取りしながら直して公開します。';

export const NEWS_AI_GUIDE_ROLES: NewsAiGuideRole[] = [
  {
    id: 'writer',
    title: '担当者がやること',
    lead: '材料を入力して、AIに下書きを作ってもらうところまでです。',
    steps: [
      { text: '管理画面 → ニュース →「AIで作成」を開く' },
      {
        text: '分かるところだけ入力する',
        notes: ['薄字の「例：〜」が書き方の見本です', '文章にしなくて大丈夫です。材料に書いてあることは空欄のままでOK'],
      },
      { text: '画像を入れる場合は、1枚ずつ何の画像かを書く', notes: ['人が写っている画像は、本人の了解が「済」でないと記事に使いません'] },
      { text: '「AIで生成する」を押す', notes: ['1〜2分かかります。終わると下書きとして保存されます'] },
      {
        text: 'AIが出した「足りない項目」に、分かるものだけ答えて「回答を反映する」を押す',
        notes: ['分からないものは空欄でOK', '答えた項目に関係する箇所だけをAIが直します'],
      },
      { text: '「答え終わった」を押し、「下書きを保存しました」と出たら確認する人に伝える' },
    ],
    caution: '「公開する」は押さないでください（公開は確認する人が行います）',
    link: { href: '/admin/news/ai', label: '「AIで作成」を開く' },
  },
  {
    id: 'reviewer',
    title: '確認する人がやること',
    lead: '下書きを確かめて、直して、公開するところまでです。',
    steps: [
      { text: 'ニュース一覧から、その下書きの編集画面を開く' },
      { text: 'AIチェックの「要確認」と、残っている「足りない項目」を見る' },
      {
        text: '直したいところは「AIに直してもらう」欄に書いて送る',
        notes: [
          '例：タイトルを短く／2段落目を削る',
          '直した箇所は前後を並べて表示します。気に入らなければ履歴の「この修正を元に戻す」で戻せます',
          '直すたびにAIチェックもやり直します',
          '書いた事実は記事の材料として使われます',
        ],
      },
      {
        text: '本文は手で直してもOK',
        notes: ['手で直して保存したあとは、それより前のAIの修正は「元に戻す」できません'],
      },
      { text: 'プレビューで見た目を確認してから「公開する」を押す' },
    ],
    caution: 'AIの修正・元に戻すを使う前に、手で直した内容は保存してください（保存していない編集は消えます）',
    link: { href: '/admin/news?status=draft', label: '下書きの一覧を開く' },
  },
];

export const NEWS_AI_GUIDE_TIPS: { title: string; body: string }[] = [
  AI_COST_GUIDE_TIP,
  { title: '画像は切り取られません', body: '本文の画像は全体を表示します。公開ページでは、クリックすると拡大できます。' },
  {
    title: '縦長の画像2枚は横に並べられます',
    body: 'チラシの表と裏などは、エディタの「2枚横並び」ボタンで2枚選ぶと横に並びます（スマホでは縦に並びます）。AIも縦長の2枚が続くときは横並びにします。',
  },
  { title: '説明文はページに出ません', body: '説明文（120字以内）は、検索結果とSNSで共有したときの説明にだけ使われます。' },
  {
    title: 'AIが作らないとき',
    body: '「相手先の掲載確認」が「未」、または他社の記事の「転載の許可」が「未」のときは、AIは記事を作らず理由だけを表示します。',
  },
];
