'use client';

import { useActionState, useState } from 'react';
import { saveWork, type WorkFormState } from '../../../../_actions/works';
import RichEditor from '../../../news/_components/RichEditor';
import WorkImageField from '../WorkImageField';
import RowsField from '../RowsField';
import CreditFields, { type CreditOptions } from '../CreditFields';
import PublishFields from '../PublishFields';
import { INTERVIEWS } from '@/data/interviews';
import {
  WORK_DESCRIPTION_MAX,
  WORK_KIND_LABELS,
  WORK_SUMMARY_MAX,
  WORKS_CATEGORIES,
} from '@/lib/works/admin-form';
import type { WorkCredit } from '@/lib/works/credit';
import type { WorkDetail, WorkImage, WorkLink } from '@/types/work';
import styles from './WorkForm.module.scss';

export interface WorkFormValues {
  id?: string;
  kind: string;
  slug: string;
  clientName: string;
  clientNameEn: string;
  catchcopy: string;
  summary: string;
  description: string;
  categories: string[];
  cardTitle: string;
  cardDetails: WorkDetail[];
  cardTerm: string;
  cardImage: WorkImage | null;
  heroPc: WorkImage | null;
  heroSp: WorkImage | null;
  body: unknown;
  links: WorkLink[];
  interviewSlug: string;
  relatedWorkIds: string[];
  credit: WorkCredit;
  status: string;
  publishedAt: string | null;
  /** 既存の専用レイアウト（本文・メイン画像はエンジニアが管理） */
  isLegacy: boolean;
  /** ロゴアーカイブのページ（CREDIT は1件ずつの方で持つ） */
  isArchivePage: boolean;
}

interface WorkFormProps {
  values: WorkFormValues;
  options: CreditOptions;
  /** 関連実績に選べる実績（自分以外） */
  otherWorks: { id: string; label: string }[];
}

const KIND_HINTS: Record<string, string> = {
  development: 'システムやアプリを開発した',
  design: '名前・ロゴ・VI・Web・名刺などをデザインした',
  both: '開発とデザインの両方をやった',
};

const initialState: WorkFormState = { idle: true };

/** 実績の手動作成・編集フォーム */
export default function WorkForm({ values, options, otherWorks }: WorkFormProps) {
  const [state, formAction, isPending] = useActionState(saveWork, initialState);
  // 画像のアップロード中の欄（終わるまで保存させない）
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const fieldErrors = 'fieldErrors' in state ? (state.fieldErrors ?? {}) : {};
  const globalError = 'error' in state ? state.error : null;
  const busyHandler = (key: string) => (value: boolean) =>
    setBusy((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
  const related = [0, 1, 2].map((i) => values.relatedWorkIds[i] ?? '');

  return (
    <form
      action={formAction}
      className={styles.root}
      aria-busy={isPending}
      onKeyDown={(e) => {
        // 1行入力で Enter を押して意図せず保存（公開中なら下書きに戻る）しないようにする
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
    >
      {values.id && <input type="hidden" name="id" value={values.id} />}
      {globalError && (
        <p className={styles.errorBanner} role="alert">
          {globalError}
        </p>
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>基本</h2>
        <fieldset className={styles.field}>
          <legend className={styles.label}>
            実績の形 <span className={styles.required}>必須</span>
          </legend>
          <div className={styles.kinds}>
            {Object.entries(WORK_KIND_LABELS).map(([kind, label]) => (
              <label key={kind} className={styles.kind}>
                <input type="radio" name="kind" value={kind} defaultChecked={values.kind === kind} />
                <span>
                  <strong>{label}</strong>
                  <small>{KIND_HINTS[kind]}</small>
                </span>
              </label>
            ))}
          </div>
          <p className={styles.hint}>関連実績の選び方と、その見出し（AI & DEVELOPMENT SCOPE など）が変わります。</p>
          {fieldErrors.kind && <p className={styles.fieldError}>{fieldErrors.kind}</p>}
        </fieldset>

        <div className={styles.twoCols}>
          <div className={styles.field}>
            <label htmlFor="client_name" className={styles.label}>
              クライアント名 <span className={styles.required}>必須</span>
            </label>
            <input id="client_name" name="client_name" defaultValue={values.clientName} className={styles.input} />
            <p className={styles.hint}>正式名称。一覧カードに出ます。</p>
            {fieldErrors.client_name && <p className={styles.fieldError}>{fieldErrors.client_name}</p>}
          </div>
          <div className={styles.field}>
            <label htmlFor="client_name_en" className={styles.label}>
              クライアント名（英字）
            </label>
            <input id="client_name_en" name="client_name_en" defaultValue={values.clientNameEn} className={styles.input} />
            <p className={styles.hint}>CREDIT 用の英字表記（あれば）。</p>
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="slug" className={styles.label}>
            スラッグ <span className={styles.required}>必須</span>
          </label>
          <input
            id="slug"
            name="slug"
            defaultValue={values.slug}
            className={styles.input}
            maxLength={100}
            pattern="[a-z0-9](?:[a-z0-9-]*[a-z0-9])?"
          />
          <p className={styles.hint}>半角英小文字・数字・ハイフン。公開 URL は /works/[スラッグ]。公開後は変えないでください。</p>
          {fieldErrors.slug && <p className={styles.fieldError}>{fieldErrors.slug}</p>}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>ページの文</h2>
        <div className={styles.field}>
          <label htmlFor="catchcopy" className={styles.label}>
            キャッチコピー
          </label>
          <input
            id="catchcopy"
            name="catchcopy"
            defaultValue={values.catchcopy}
            className={styles.input}
            placeholder="例：数値では測れない想いや姿勢を、ブランドの核心へ宿す。"
          />
          <p className={styles.hint}>ページの大見出しになる1文。</p>
        </div>
        <div className={styles.field}>
          <label htmlFor="summary" className={styles.label}>
            何をしたかを一言で（{WORK_SUMMARY_MAX}字以内）
          </label>
          <input
            id="summary"
            name="summary"
            defaultValue={values.summary}
            className={styles.input}
            maxLength={WORK_SUMMARY_MAX}
            placeholder="例：社名からVIまで、一気通貫のブランド構築"
          />
          <p className={styles.hint}>サブタイトルと一覧カードに出ます。</p>
          {fieldErrors.summary && <p className={styles.fieldError}>{fieldErrors.summary}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="description" className={styles.label}>
            説明文（{WORK_DESCRIPTION_MAX}字以内）
          </label>
          <textarea
            id="description"
            name="description"
            defaultValue={values.description}
            className={styles.input}
            rows={3}
            maxLength={WORK_DESCRIPTION_MAX}
          />
          <p className={styles.hint}>ページには表示されません。検索結果と SNS で共有したときの説明に使います。</p>
          {fieldErrors.description && <p className={styles.fieldError}>{fieldErrors.description}</p>}
        </div>
      </section>

      {values.isLegacy ? (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>メイン画像・本文</h2>
          <p className={styles.notice}>
            この実績は専用のレイアウトで作られています（メイン画像・本文・インタビューはエンジニアが管理）。
            ここで直せるのは、ページの文・CREDIT・一覧カード・関連実績・公開設定です。本文を直したいときは、
            新しく実績を作り直してください（見た目は汎用の形になります）。
          </p>
        </section>
      ) : (
        <>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>メイン画像</h2>
            <div className={styles.twoCols}>
              <div className={styles.field}>
                <span className={styles.label}>PC用</span>
                <WorkImageField name="hero_pc" defaultValue={values.heroPc} onBusyChange={busyHandler('hero_pc')} />
              </div>
              <div className={styles.field}>
                <span className={styles.label}>スマホ用</span>
                <WorkImageField name="hero_sp" defaultValue={values.heroSp} onBusyChange={busyHandler('hero_sp')} />
                <p className={styles.hint}>なければ PC 用を使います。</p>
              </div>
            </div>
            <p className={styles.hint}>切り取らず、元の縦横比のまま全体を表示します。</p>
            {fieldErrors.hero && <p className={styles.fieldError}>{fieldErrors.hero}</p>}
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>本文</h2>
            <p className={styles.hint}>
              最初に見出しなしで導入を2〜3文。見出しは「■」を付けた H2（例：■ロゴデザイン）、話を分けるときは H3。
              図や写真は見出しの文章のあとに入れ、すぐ下の段落にキャプション（＜ロゴデザイン初回提案書(一部抜粋)＞）を書きます。
              縦長の画像が2枚続くときは「2枚横並び」を使います。画像はクリックで拡大できます。
            </p>
            <RichEditor name="body" defaultValue={values.body} uploadTarget="works" onBusyChange={busyHandler('body')} />
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>インタビュー・関連URL</h2>
            <div className={styles.field}>
              <label htmlFor="interview_slug" className={styles.label}>
                クライアントインタビュー
              </label>
              <select id="interview_slug" name="interview_slug" defaultValue={values.interviewSlug} className={styles.input}>
                <option value="">なし</option>
                {INTERVIEWS.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.client}：{item.heading.join('')}
                  </option>
                ))}
              </select>
              <p className={styles.hint}>選ぶと本文の後に「■クライアントインタビュー」とリンクが入ります。</p>
              {fieldErrors.interview_slug && <p className={styles.fieldError}>{fieldErrors.interview_slug}</p>}
            </div>
            <div className={styles.field}>
              <span className={styles.label}>関連URL</span>
              <RowsField
                name="links"
                defaultValue={values.links}
                addLabel="URL を追加"
                columns={[
                  { key: 'label', label: '名前', placeholder: '例：公式サイト / App Store', narrow: true },
                  { key: 'url', label: 'URL', placeholder: 'https://' },
                ]}
              />
              {fieldErrors.links && <p className={styles.fieldError}>{fieldErrors.links}</p>}
            </div>
          </section>
        </>
      )}

      {values.isArchivePage ? (
        <p className={styles.notice}>
          ロゴアーカイブのページです。並んでいる1件ずつ（見出し・画像・CREDIT）は「ロゴアーカイブ」の画面で追加・編集します。
        </p>
      ) : (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>CREDIT</h2>
          <CreditFields name="credit" defaultValue={values.credit} options={options} />
        </section>
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>一覧カード（/works）</h2>
        <fieldset className={styles.field}>
          <legend className={styles.label}>
            一覧の絞り込み <span className={styles.required}>公開時は必須</span>
          </legend>
          <div className={styles.checks}>
            {WORKS_CATEGORIES.map((category) => (
              <label key={category} className={styles.check}>
                <input
                  type="checkbox"
                  name="categories"
                  value={category}
                  defaultChecked={values.categories.includes(category)}
                />
                {category}
              </label>
            ))}
          </div>
          {fieldErrors.categories && <p className={styles.fieldError}>{fieldErrors.categories}</p>}
        </fieldset>
        <div className={styles.field}>
          <label htmlFor="card_title" className={styles.label}>
            カードの文
          </label>
          <textarea
            id="card_title"
            name="card_title"
            defaultValue={values.cardTitle}
            className={styles.input}
            rows={2}
            placeholder="空欄なら「キャッチコピー｜何をしたかを一言で」で作ります"
          />
          <p className={styles.hint}>「 | 」の前後でカードの行が分かれます。</p>
        </div>
        <div className={styles.field}>
          <span className={styles.label}>カードの担当範囲</span>
          <RowsField
            name="card_details"
            defaultValue={values.cardDetails}
            addLabel="行を追加"
            columns={[
              { key: 'label', label: '見出し', placeholder: '例：D / B：', narrow: true },
              { key: 'value', label: '内容', placeholder: '例：ロゴデザイン、VI設計' },
            ]}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="card_term" className={styles.label}>
            カードの期間
          </label>
          <input
            id="card_term"
            name="card_term"
            defaultValue={values.cardTerm}
            className={styles.input}
            placeholder="空欄なら CREDIT の TERM から作ります"
          />
        </div>
        <div className={styles.field}>
          <span className={styles.label}>カードの画像</span>
          <WorkImageField name="card_image" defaultValue={values.cardImage} onBusyChange={busyHandler('card_image')} />
          {fieldErrors.card_image && <p className={styles.fieldError}>{fieldErrors.card_image}</p>}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>関連実績（ページ下の3件）</h2>
        <div className={styles.threeCols}>
          {related.map((id, i) => (
            <select key={i} name="related_work_ids" defaultValue={id} className={styles.input} aria-label={`関連実績 ${i + 1}`}>
              <option value="">自動で選ぶ</option>
              {otherWorks.map((work) => (
                <option key={work.id} value={work.id}>
                  {work.label}
                </option>
              ))}
            </select>
          ))}
        </div>
        <p className={styles.hint}>「自動で選ぶ」の枠は、同じ形の実績から一覧の並び順で埋めます。</p>
      </section>

      <section className={styles.section}>
        <PublishFields
          isPublished={values.status === 'published'}
          publishedAt={values.publishedAt}
          isPending={isPending}
          isBusy={Object.values(busy).some(Boolean)}
        />
        {fieldErrors.published_at && <p className={styles.fieldError}>{fieldErrors.published_at}</p>}
      </section>
    </form>
  );
}
