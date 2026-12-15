// 実績「AIで作成」画面の担当者入力欄の定義（依頼書「1. 担当者の入力欄」の正本）。
// 画面（WorkAiComposer）とAIへ渡す入力テキスト（src/lib/works/ai-compose-input.ts）の両方がここを参照する。
// 画像・CREDIT（SCOPE / 体制 / TERM）・インタビューの選択は画面側の専用の欄で受け取る。

export type WorkAiKind = 'development' | 'design' | 'both' | 'archive';

export const WORK_AI_KINDS: { value: WorkAiKind; label: string }[] = [
  { value: 'development', label: '開発' },
  { value: 'design', label: 'デザイン・ブランディング' },
  { value: 'both', label: '開発＋デザイン' },
  { value: 'archive', label: 'ロゴアーカイブに追加' },
];

export const WORK_AI_KIND_FIELD_ID = 'kind';
export const WORK_AI_KIND_PLACEHOLDER = 'デザイン・ブランディング';
export const WORK_AI_KIND_NOTE =
  '形の選び方：システムやアプリを開発した→開発。名前・ロゴ・VI・Web・名刺などをデザインした→デザイン・ブランディング。両方やった→開発＋デザイン。ロゴだけ作った→ロゴアーカイブに追加';

export const WORK_AI_INPUT_LEAD = '分かるところだけ埋めてください。文章にしなくて大丈夫です。箇条書きで書いてください。';

export type WorkAiFieldType = 'text' | 'textarea' | 'select';

export interface WorkAiInputField {
  id: string;
  label: string;
  type: WorkAiFieldType;
  /** 入力のしかた（ラベル下に小さく出す） */
  hint?: string;
  /** 例（薄字のプレースホルダー） */
  placeholder?: string;
  options?: string[];
  rows?: number;
  maxLength?: number;
  /** この項目の値がこれらのどれかのときだけ表示する */
  showIf?: { fieldId: string; values: string[] };
}

export interface WorkAiInputSection {
  id: string;
  title: string;
  note?: string;
  fields: WorkAiInputField[];
}

export const PERMISSION_FIELD_ID = 'permission';
export const PERMISSION_OPTIONS = ['取った', '社名を伏せれば可', '未'] as const;
export const FORBIDDEN_INFO_FIELD_ID = 'forbiddenInfo';
export const CATCHCOPY_FIELD_ID = 'catchcopy';
export const CATCHCOPY_BY_AI_FIELD_ID = 'catchcopyByAi';
export const CATCHCOPY_BY_AI_VALUE = 'AIに案を出してもらう';
export const INTERVIEW_FIELD_ID = 'interview';
export const INTERVIEW_SLUG_FIELD_ID = 'interviewSlug';
export const INTERVIEW_EXISTS = 'ある';
export const ALSO_ARCHIVE_FIELD_ID = 'alsoArchive';
export const ALSO_ARCHIVE_YES = '載せる';

export const SUMMARY_MAX = 35;

/** 共通の項目（開発、デザイン・ブランディング、開発＋デザイン）。例は頂立輸入代行会社（CHORITZ）のページから */
export const WORK_AI_COMMON_SECTION: WorkAiInputSection = {
  id: 'common',
  title: '共通の項目',
  fields: [
    { id: 'clientName', label: 'クライアント名', type: 'text', hint: '正式名称（CREDIT用の英字表記は下の「CREDIT」の CLIENT に）', placeholder: '頂立輸入代行会社' },
    {
      id: PERMISSION_FIELD_ID,
      label: '掲載許可',
      type: 'select',
      options: [...PERMISSION_OPTIONS],
      hint: '「未」では生成できません',
      placeholder: '取った',
    },
    { id: 'projectName', label: '案件名', type: 'text', hint: 'サービス名やブランド名', placeholder: 'CHORITZ' },
    {
      id: CATCHCOPY_FIELD_ID,
      label: 'キャッチコピー',
      type: 'textarea',
      rows: 2,
      hint: 'ページの大見出しになる1文。思いつかなければ下の「AIに案を出してもらう」を選ぶ',
      placeholder: '数値では測れない想いや姿勢を、ブランドの核心へ宿す。',
    },
    {
      id: 'summary',
      label: '何をしたかを一言で',
      type: 'text',
      maxLength: SUMMARY_MAX,
      hint: `${SUMMARY_MAX}字以内。サブタイトルと一覧カードに出る`,
      placeholder: '社名からVIまで、一気通貫のブランド構築',
    },
    {
      id: 'trigger',
      label: '依頼のきっかけ',
      type: 'textarea',
      rows: 2,
      hint: 'どうやって相談が来たか',
      placeholder: 'KUSOMEGANEでのやり取りをきっかけに、Webサイト制作の相談を受けた',
    },
  ],
};

/** 共通の項目のうち、画像・CREDIT のあとに並べるもの */
export const WORK_AI_COMMON_TAIL_SECTION: WorkAiInputSection = {
  id: 'commonTail',
  title: '関連URL・インタビューなど',
  fields: [
    {
      id: 'links',
      label: '関連URL',
      type: 'textarea',
      rows: 2,
      hint: '公式サイト、App Store、Google Playなど。1行に1つ',
      placeholder: '（なし）',
    },
    {
      id: INTERVIEW_FIELD_ID,
      label: 'クライアントインタビュー',
      type: 'select',
      options: [INTERVIEW_EXISTS, '依頼できそう', 'なし'],
      hint: '「ある」のときは、下でインタビューを選ぶ',
      placeholder: 'なし',
    },
    {
      id: ALSO_ARCHIVE_FIELD_ID,
      label: 'ロゴアーカイブにも載せるか',
      type: 'select',
      options: [ALSO_ARCHIVE_YES, '載せない'],
      hint: 'ロゴを作ったとき。載せる場合は、下の「ロゴアーカイブに追加」の項目にも答える',
      placeholder: ALSO_ARCHIVE_YES,
    },
    {
      id: FORBIDDEN_INFO_FIELD_ID,
      label: '載せてはいけない情報',
      type: 'textarea',
      rows: 2,
      hint: '金額、伏せる名前、未公開の機能など。なければ「なし」',
      placeholder: '制作費用',
    },
  ],
};

/** 開発の質問。例はケアGOの実績ページとインタビューから（Men'teの例があるものはMen'teから） */
export const WORK_AI_DEVELOPMENT_SECTION: WorkAiInputSection = {
  id: 'development',
  title: '開発の質問',
  fields: [
    { id: 'devFirstRequest', label: '最初に何を頼まれたか', type: 'textarea', rows: 2, placeholder: '記録の転記を自動化したい（RPA的な依頼）' },
    {
      id: 'devRealIssue',
      label: '本当の課題・依頼者の想い',
      type: 'textarea',
      rows: 2,
      placeholder: '紙と書庫での管理で、書類の所在や承認の状況が分からない',
    },
    {
      id: 'devUsers',
      label: '使う人と、それぞれの使い方の流れ',
      type: 'textarea',
      rows: 3,
      placeholder: "Men'te：ユーザー、美容師、管理側の3者の流れを整理した",
    },
    {
      id: 'devDecisions',
      label: 'そのまま作らずに判断したこと・工夫（2〜4つ、理由も）',
      type: 'textarea',
      rows: 4,
      placeholder: '・書類作成から電子サイン、保管までをクラウドで完結させた ・AIは下書き、人が仕上げる設計にした',
    },
    {
      id: 'devTech',
      label: '技術の工夫',
      type: 'textarea',
      rows: 3,
      placeholder: '画像・PDFの読み取りはGemini、音声の文字起こしはWhisper、文章の生成はGPTと使い分けた',
    },
    { id: 'devProcess', label: '進め方', type: 'textarea', rows: 2, placeholder: '早めに触れる形を出し、現場の反応を見て改善を重ねた' },
    {
      id: 'devOutput',
      label: 'できあがったもの（主な機能や画面）',
      type: 'textarea',
      rows: 2,
      placeholder: 'AI書類作成、電子サイン、クラウド保管、議事録',
    },
    {
      id: 'devResult',
      label: '結果（何の数字か、出どころも）',
      type: 'textarea',
      rows: 2,
      placeholder: '書類作成が約10時間→約1時間になる見込み（出どころ：社内実証）',
    },
    {
      id: 'devAfterRelease',
      label: '公開後の状況',
      type: 'textarea',
      rows: 2,
      placeholder: "Men'te：公開後も不具合対応と改善の相談を続けている",
    },
  ],
};

/** デザイン・ブランディングの質問。例は頂立輸入代行会社とNESTのページから */
export const WORK_AI_DESIGN_SECTION: WorkAiInputSection = {
  id: 'design',
  title: 'デザイン・ブランディングの質問',
  fields: [
    {
      id: 'designStart',
      label: '相談の出発点（決まっていたこと、決まっていなかったこと）',
      type: 'textarea',
      rows: 2,
      placeholder: '正式なロゴや名称がなく、個人名でやり取りしていた',
    },
    {
      id: 'designHearing',
      label: 'ヒアリングで分かったこと、提案したこと',
      type: 'textarea',
      rows: 3,
      placeholder: 'Webに誘導しても覚えてもらいにくいため、記憶に残る名前とロゴを提案した',
    },
    {
      id: 'designDeliverables',
      label: '作ったものごとに：何を作ったか・考え方（モチーフ、色、書体の理由）・画像',
      type: 'textarea',
      rows: 5,
      hint: '画像は下の「図・写真」に入れて、どの話の画像かを書く',
      placeholder:
        'ロゴ：「頂」の字がモチーフ。赤系は代表者の名に由来し、競合より柔らかいトーンにした／ネーミング、タグライン、Web、名刺も同じ形で',
    },
    { id: 'designTrials', label: '試したこと・提案の量', type: 'textarea', rows: 2, placeholder: 'NEST：50回以上試作して選んだ' },
    {
      id: 'designResult',
      label: '展開と結果',
      type: 'textarea',
      rows: 2,
      placeholder: 'Web公開後すぐに名刺の制作も依頼された／NEST：2施設目は決めたルールで数日で展開できた',
    },
  ],
};

/** ロゴアーカイブに追加。例はアーカイブにあるIMANISHI GOLF CLUBから */
export const WORK_AI_ARCHIVE_SECTION: WorkAiInputSection = {
  id: 'archive',
  title: 'ロゴアーカイブに追加',
  fields: [
    {
      id: 'archiveName',
      label: '業種と名前',
      type: 'text',
      hint: '見出しになる（「業種「名前」のロゴ・VI設計」の形）',
      placeholder: 'ゴルフショップ「IMANISHI GOLF CLUB」',
    },
    {
      id: PERMISSION_FIELD_ID,
      label: '掲載許可',
      type: 'select',
      options: [...PERMISSION_OPTIONS],
      hint: '「未」では生成できません',
      placeholder: '取った',
      showIf: { fieldId: WORK_AI_KIND_FIELD_ID, values: ['archive'] },
    },
    {
      id: 'logoConcept',
      label: 'ロゴの考え方',
      type: 'textarea',
      rows: 3,
      hint: 'モチーフ、色、形の理由を箇条書きで',
      placeholder: '頭文字「IGC」が基点。「I」はゴルフピンとボール。赤で日本らしさを出した',
    },
    {
      id: FORBIDDEN_INFO_FIELD_ID,
      label: '載せてはいけない情報',
      type: 'textarea',
      rows: 2,
      hint: 'なければ「なし」',
      placeholder: 'なし',
      showIf: { fieldId: WORK_AI_KIND_FIELD_ID, values: ['archive'] },
    },
  ],
};

export const HERO_DESCRIPTION_PLACEHOLDER = 'ブランドのコラージュ画像';
export const FIGURE_STORY_PLACEHOLDER = 'ロゴの話の画像';
export const FIGURE_CAPTION_PLACEHOLDER = '＜ロゴデザイン初回提案書(一部抜粋)＞';
export const LOGO_DESCRIPTION_PLACEHOLDER = 'IMANISHI GOLF CLUBのロゴ';
export const CREDIT_PLACEHOLDER_NOTE =
  '例：PROJECT MANAGEMENT：RYO YOSHIKAWA／BRANDING / DESIGN：YUGO NISHIMOTO／WEB DEVELOPMENT：HIDEYA MIFUJI、SCOPE：NAMING / TAGLINE / LOGO / VI / WEB / BUSINESS CARD、TERM：2025.12 ~ 2026.4';

export function getWorkAiKindLabel(kind: string): string | undefined {
  return WORK_AI_KINDS.find((k) => k.value === kind)?.label;
}
