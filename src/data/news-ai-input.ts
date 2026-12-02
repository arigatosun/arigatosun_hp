// ニュース「AIで作成」画面の担当者入力欄の定義（依頼書「1. 担当者の入力欄」の正本）。
// 画面（AiComposer）とAIへ渡す入力テキスト（src/lib/news/ai-compose-input.ts）の両方がここを参照する。

export type NewsArticleKind =
  | 'announce'
  | 'report'
  | 'release'
  | 'partnership'
  | 'media'
  | 'company'
  | 'column'
  | 'other';

export const NEWS_ARTICLE_KINDS: { value: NewsArticleKind; label: string }[] = [
  { value: 'announce', label: '告知（開催前）' },
  { value: 'report', label: '報告（開催後）' },
  { value: 'release', label: 'サービス・プロダクトのリリース' },
  { value: 'partnership', label: '協業・提携' },
  { value: 'media', label: 'メディア掲載・受賞' },
  { value: 'company', label: '会社のお知らせ' },
  { value: 'column', label: 'コラム' },
  { value: 'other', label: 'その他' },
];

export type InputFieldType = 'text' | 'textarea' | 'select' | 'url';

export interface NewsAiInputField {
  id: string;
  label: string;
  type: InputFieldType;
  /** 入力のしかた（ラベル下に小さく出す） */
  hint?: string;
  /** 例（薄字のプレースホルダー） */
  placeholder?: string;
  options?: string[];
  rows?: number;
  /** すでに公開されている（転載の）場合も表示する項目 */
  showWhenPublished?: boolean;
  /** この項目の値がこれらのどれかのときだけ表示する */
  showIf?: { fieldId: string; values: string[] };
}

export interface NewsAiInputSection {
  id: string;
  title: string;
  note?: string;
  fields: NewsAiInputField[];
}

export const NEWS_AI_INPUT_LEAD =
  '分かるところだけ埋めてください。材料に書いてあることは、空欄のままで大丈夫です。';

export const PUBLISHED_STATUS_FIELD_ID = 'publishedStatus';
export const PUBLISHED_STATUS_NOT_PUBLISHED = '公開されていない';
export const PUBLISHED_STATUS_OTHER_ARTICLE = '他社・団体の記事やプレスリリース';
export const PUBLISHED_STATUS_OWN_RELEASE = '弊社が配信したプレスリリース';

export const NEWS_AI_PRECHECK_SECTION: NewsAiInputSection = {
  id: 'precheck',
  title: '着手前のチェック',
  note: '※公開されている場合、このあとは「記事の種類」「相手先の掲載確認」「載せてはいけない情報」「画像」だけ答えれば大丈夫です',
  fields: [
    {
      id: PUBLISHED_STATUS_FIELD_ID,
      label: 'すでに公開されているか',
      type: 'select',
      options: [
        PUBLISHED_STATUS_OTHER_ARTICLE,
        PUBLISHED_STATUS_OWN_RELEASE,
        PUBLISHED_STATUS_NOT_PUBLISHED,
      ],
      placeholder: PUBLISHED_STATUS_NOT_PUBLISHED,
      showWhenPublished: true,
    },
    {
      id: 'sourceInfo',
      label: '元の記事のURL・配信元・配信日',
      type: 'textarea',
      rows: 2,
      hint: '公開されている場合',
      showWhenPublished: true,
      showIf: {
        fieldId: PUBLISHED_STATUS_FIELD_ID,
        values: [PUBLISHED_STATUS_OTHER_ARTICLE, PUBLISHED_STATUS_OWN_RELEASE],
      },
    },
    {
      id: 'reprintPermission',
      label: '転載の許可',
      type: 'select',
      options: ['済', '未'],
      hint: '他社・団体の記事の場合',
      showWhenPublished: true,
      showIf: { fieldId: PUBLISHED_STATUS_FIELD_ID, values: [PUBLISHED_STATUS_OTHER_ARTICLE] },
    },
    {
      id: 'sourceBody',
      label: '元の記事の本文',
      type: 'textarea',
      rows: 8,
      hint: '公開されている場合',
      showWhenPublished: true,
      showIf: {
        fieldId: PUBLISHED_STATUS_FIELD_ID,
        values: [PUBLISHED_STATUS_OTHER_ARTICLE, PUBLISHED_STATUS_OWN_RELEASE],
      },
    },
  ],
};

export const ARTICLE_KIND_FIELD_ID = 'articleKind';

export const NEWS_AI_MATERIAL_SECTION: NewsAiInputSection = {
  id: 'material',
  title: '材料',
  note: '※貼り付けた内容は記事作成のためにAI（Anthropic）へ送られます。個人の連絡先など、記事に関係のない個人情報は消してから貼ってください。',
  fields: [
    {
      id: 'material',
      label: '材料',
      type: 'textarea',
      rows: 8,
      hint: '原稿、チャットのやり取り、メモなどをそのまま貼る',
      placeholder: '主催者から届いた開催案内の文面、社内チャットでのやり取り',
    },
    {
      id: 'referenceUrl',
      label: '参考URL',
      type: 'url',
      hint: 'ページの本文を読み取って材料に加えます（ログインが必要なページなどは読み取れません）',
      placeholder: 'https://oic-arkade.net/event-post/aiseminar_261214/',
    },
  ],
};

export const PUBLISH_CONFIRMATION_FIELD_ID = 'publishConfirmation';
export const FORBIDDEN_INFO_FIELD_ID = 'forbiddenInfo';

export const NEWS_AI_ANSWER_SECTION: NewsAiInputSection = {
  id: 'answers',
  title: '答え',
  fields: [
    {
      id: 'summary',
      label: '一言でいうと何があったか',
      type: 'text',
      placeholder: '弊社CEO 中村が講師を務めるAI活用セミナーを、ARKadeで全3回開催する',
    },
    {
      id: 'eventDate',
      label: '出来事の日',
      type: 'text',
      placeholder: '2026年12月14日（月）、2027年1月15日（金）、2月15日（月）。各回14:00〜17:00',
    },
    {
      id: 'counterpart',
      label: '相手先・主催者・掲載媒体',
      type: 'text',
      hint: '正式名称',
      placeholder: 'オープンイノベーションコア尼崎運営協議会（主催）',
    },
    {
      id: 'ourRole',
      label: 'アリガトサンの誰が、何をしたか',
      type: 'text',
      placeholder: '弊社CEO 中村修人が講師を務める',
    },
    {
      id: 'details',
      label: 'くわしい内容',
      type: 'textarea',
      rows: 4,
      hint: '箇条書き',
      placeholder:
        '・初心者向けで、日々の業務にAIをすぐ使える形で伝える\n・対話の時間があり、参加者の業務に合わせて考える\n・全回参加でなくてもいい',
    },
    {
      id: 'results',
      label: '結果・数字',
      type: 'textarea',
      rows: 2,
      hint: '何の数字か、出どころ',
      placeholder: '（開催前のためなし）',
    },
    {
      id: 'quotes',
      label: '発言・引用',
      type: 'textarea',
      rows: 3,
      hint: '誰の発言か',
      placeholder: '（なし）',
    },
    {
      id: 'quotesConsent',
      label: '発言・引用の本人の了解',
      type: 'select',
      options: ['済', '未'],
    },
    {
      id: 'futurePlans',
      label: '今後の予定',
      type: 'textarea',
      rows: 2,
      placeholder: '（なし）',
    },
    {
      id: 'callToAction',
      label: '読んだ人にしてほしいこと',
      type: 'select',
      options: ['申し込む', '問い合わせる', 'サービスやショップを見る', '特になし'],
      placeholder: '申し込む',
    },
    {
      id: 'externalLinks',
      label: '関連リンク（社外）',
      type: 'textarea',
      rows: 2,
      hint: '表示名とURL',
      placeholder: 'ARKadeのイベントページ',
    },
    {
      id: 'internalLinks',
      label: '関連する自社ページ',
      type: 'textarea',
      rows: 2,
      hint: '実績、インタビュー、過去のニュース（arigatosun.com のURLを書くと、AIが中身を読んで数字や日付の食い違いを確認します）',
      placeholder: '（なし）',
    },
    {
      id: PUBLISH_CONFIRMATION_FIELD_ID,
      label: '相手先の掲載確認',
      type: 'select',
      options: ['済', '不要（社内だけの話）', '未'],
      placeholder: '済',
      showWhenPublished: true,
    },
    {
      id: FORBIDDEN_INFO_FIELD_ID,
      label: '載せてはいけない情報',
      type: 'textarea',
      rows: 2,
      hint: 'なければ「なし」',
      placeholder: 'なし',
      showWhenPublished: true,
    },
  ],
};

type KindExtra = { id: string; label: string; placeholder?: string; rows?: number };

const KIND_EXTRA_DEFS: Record<NewsArticleKind, KindExtra[]> = {
  announce: [
    {
      id: 'overview',
      label: '開催概要（イベント名、日時、会場と住所、対象、定員、参加費、主催）',
      placeholder:
        'AI活用セミナー（全3回）／各回14:00〜17:00／ARKade（兵庫県尼崎市神田中通2丁目27番地 2階）／定員は各回30名（1社1名まで）／参加費無料／主催：オープンイノベーションコア尼崎運営協議会',
    },
    {
      id: 'recommendedFor',
      label: 'こんな方におすすめ（3つ程度）',
      placeholder:
        '・AIを使ってみたいが、どれを選べばいいか分からない\n・業務を効率化したいが、どこから手を付ければいいか分からない\n・今の働き方を続けられるか不安がある',
    },
    {
      id: 'program',
      label: 'プログラム（回ごとの内容）',
      placeholder:
        '第1回 AIの基本と安全に使うためのルール／第2回 自分の業務でAIを試す／第3回 職場で取り組む業務と最初の一歩を決める',
    },
    {
      id: 'speakers',
      label: '登壇者・講師（役職、経歴、伝えたいこと）',
      placeholder: '弊社CEO 中村修人',
    },
    {
      id: 'application',
      label: '申込方法・締切・申込URL',
      placeholder: 'ARKadeのイベントページから申し込む',
    },
    {
      id: 'contact',
      label: '問い合わせ先（主催者の担当者と連絡先）',
      placeholder: 'ARKade 担当：織田（info@oic-arkade.net）',
    },
  ],
  report: [
    {
      id: 'overview',
      label: '開催概要（イベント名、日時、会場とブースの場所、主催）',
      placeholder:
        '第55回 尼崎市民まつり／2026年10月10日（土）10:00〜17:00／日鉄鋼板SGLスタジアム尼崎周辺（ブースは大物公園の飲食・物販エリア）／主催：尼崎市民まつり運営委員会',
    },
    {
      id: 'eventIntro',
      label: 'イベントの紹介（歴史や趣旨）',
      placeholder: '1972年に始まった、市の誕生を祝い市民のつながりを深めるまつり。今年は市制110周年',
    },
    {
      id: 'whatWeDid',
      label: '当日やったこと',
      placeholder: 'アパレル、グッズ、ガチャ、ぬいぐるみ、キーホルダーを販売。着ぐるみも登場',
    },
    { id: 'reactions', label: '来場者数や反応、参加者の声', placeholder: '（なし）' },
    { id: 'concurrent', label: '同時に行ったこと', placeholder: '同じ日に市制110周年記念式典' },
    { id: 'coParticipants', label: '一緒に参加した企業・団体', placeholder: '（なし）' },
    { id: 'announceArticle', label: '告知記事を出していればその記事', placeholder: '（なし）' },
    {
      id: 'thanksAndNext',
      label: 'お礼と今後',
      placeholder: 'ブースに来てくださった方へのお礼。今後もKUSOMEGANEの企画と展開を続ける',
    },
  ],
  release: [
    {
      id: 'serviceName',
      label: 'サービス名とキャッチコピー',
      placeholder: 'ケアGO「手間はAIに。あなたはケアに。」',
    },
    {
      id: 'features',
      label: '何ができるか',
      placeholder:
        '・アセスメントなど5種類の書類の作成\n・録音から議事録を自動で作る\n・電子署名\n・画像・PDFの読み取り、音声の文字起こし\n・クラウドでの書類管理',
    },
    { id: 'target', label: '誰向けか', placeholder: '訪問介護事業所のサービス提供責任者' },
    { id: 'releaseDate', label: 'リリース日', placeholder: '2026年5月12日' },
    {
      id: 'adoption',
      label: '導入状況（社数や店舗数）',
      placeholder: '全国60拠点の訪問介護を運営するネコロボマン株式会社など',
    },
    {
      id: 'ourScope',
      label: 'アリガトサンの担当範囲',
      placeholder: '書類の作成から確認、署名、保管までを一連の業務の流れとして設計し、開発を支援',
    },
    {
      id: 'renewalDiff',
      label: 'リニューアルなら以前との違い',
      placeholder: '（新しいサービスのためなし）',
    },
    { id: 'officialUrl', label: '公式サイトやストアのURL', placeholder: 'ケアGO公式サイト' },
  ],
  partnership: [
    {
      id: 'partnerBusiness',
      label: '相手先の事業内容',
      placeholder:
        'プラスイノベーション。教育・福祉・ITを組み合わせ、放課後等デイサービス、フリースクール、福祉型通信制高校などを運営',
    },
    {
      id: 'rolesAndActivities',
      label: '一緒にやることと、それぞれの役割',
      placeholder:
        'AIエージェントを使った実践型プログラミング授業。弊社はAI開発の知見、プラスイノベーションは教育・支援の現場を提供',
    },
    { id: 'audience', label: '対象者', placeholder: '成人向けと中高生向けの2コース、合わせて20名弱' },
    {
      id: 'schedule',
      label: '期間・頻度・回数',
      placeholder: '2026年5月27日開講、毎週水曜日、1回60分、全24回（11月まで）',
    },
    {
      id: 'structure',
      label: '内容の構成（回ごと、段階ごと）',
      placeholder:
        '第1〜4回 AIを体験し限界も知る／第5〜8回 Webページを作る／第9〜15回 ログイン機能付きのアプリを作る／第16〜20回 作品を公開する／第21〜24回 模擬案件で要件定義から納品まで',
    },
    {
      id: 'safety',
      label: '安全や品質への配慮',
      placeholder:
        'AIは間違えることを体験し、自分で確かめる習慣をつける。作品の公開前に、個人情報と権利のチェックリストを確認する',
    },
    {
      id: 'progressSoFar',
      label: 'これまでの実施の様子',
      placeholder:
        '第1回 AIがある場合とない場合を比べて小さなゲームを制作／第2回 伝え方で結果が変わることを学ぶ／第3回 人が確認することの大切さを体験',
    },
  ],
  media: [
    { id: 'mediaName', label: '媒体名（賞の名前と主催）', placeholder: '食品新聞' },
    { id: 'mediaDate', label: '掲載日・受賞日', placeholder: '2026年8月24日' },
    { id: 'articleTitle', label: '記事のタイトルや掲載面', placeholder: '（なし）' },
    { id: 'articleUrl', label: '記事のURL', placeholder: '食品新聞の記事のURL' },
    {
      id: 'featuredWork',
      label: '取り上げられた作品や取り組みの説明',
      placeholder:
        '全日本漬物協同組合連合会の新ロゴマーク。「全」の字の一部がモチーフ。赤い丸は日本・太陽・食卓の実り、緑の形は土・ぬか・人の手・器を表す',
    },
    {
      id: 'relatedAwards',
      label: '関連する受賞歴',
      placeholder:
        '同じく弊社CDO 西本がデザインした公式キャラクター「つけもん」が、つけものキャラクターデザインコンペ 2025で最優秀賞',
    },
  ],
  company: [
    {
      id: 'change',
      label: '何が変わるか（変更前→変更後）',
      placeholder: '合同会社アリガトサン→株式会社アリガトサン',
    },
    { id: 'effectiveFrom', label: 'いつから', placeholder: '（必ず書いてください）' },
    {
      id: 'unchanged',
      label: '変わらないこと（住所、連絡先、取引の条件など）',
      placeholder: '（必ず書いてください）',
    },
    {
      id: 'reason',
      label: '理由と目的',
      placeholder: '事業のさらなる発展と、提供体制の強化のため',
    },
    { id: 'requestToPartners', label: '取引先にお願いしたいこと', placeholder: '（なし）' },
  ],
  column: [
    { id: 'theme', label: 'テーマ' },
    { id: 'keyMessage', label: 'いちばん伝えたいこと（1文）' },
    { id: 'evidence', label: 'そう考える根拠（経験、事例、数字）' },
    { id: 'readers', label: '読んでほしい人' },
  ],
  other: [
    {
      id: 'overview',
      label: '何があったかの概要（いつ、誰と、何をしたか、伝えたいこと）',
      rows: 5,
    },
  ],
};

/** 種類ごとの追加の質問。フィールド id は種類で名前空間を分ける（例: announce.overview） */
export function getKindExtraFields(kind: NewsArticleKind): NewsAiInputField[] {
  return KIND_EXTRA_DEFS[kind].map((f) => ({
    id: `${kind}.${f.id}`,
    label: f.label,
    type: 'textarea',
    rows: f.rows ?? 3,
    placeholder: f.placeholder,
  }));
}

export function getArticleKindLabel(kind: string): string | undefined {
  return NEWS_ARTICLE_KINDS.find((k) => k.value === kind)?.label;
}

export const IMAGE_CONSENT_OPTIONS = ['人は写っていない', '済', '未'] as const;
export type ImageConsent = (typeof IMAGE_CONSENT_OPTIONS)[number];

export const IMAGE_DESCRIPTION_PLACEHOLDER = 'セミナーの告知画像';
