'use client';

import { useActionState, useState } from 'react';
import { saveArchiveEntry, type WorkFormState } from '../../../../_actions/works';
import WorkImageField from '../WorkImageField';
import CreditFields, { type CreditOptions } from '../CreditFields';
import PublishFields from '../PublishFields';
import type { WorkCredit } from '@/lib/works/credit';
import styles from '../WorkForm/WorkForm.module.scss';

export interface ArchiveEntryFormValues {
  id?: string;
  heading: string;
  /** 段落を空行でつないだテキスト */
  body: string;
  images: string[];
  extended: boolean;
  cardAspect: string;
  credit: WorkCredit;
  status: string;
  publishedAt: string | null;
}

interface ArchiveEntryFormProps {
  values: ArchiveEntryFormValues;
  options: CreditOptions;
}

const initialState: WorkFormState = { idle: true };

/** ロゴアーカイブの1件の追加・編集フォーム */
export default function ArchiveEntryForm({ values, options }: ArchiveEntryFormProps) {
  const [state, formAction, isPending] = useActionState(saveArchiveEntry, initialState);
  const [isUploading, setIsUploading] = useState(false);
  const fieldErrors = 'fieldErrors' in state ? (state.fieldErrors ?? {}) : {};
  const globalError = 'error' in state ? state.error : null;

  return (
    <form
      action={formAction}
      className={styles.root}
      aria-busy={isPending}
      onKeyDown={(e) => {
        // 1行入力で Enter を押して意図せず保存しないようにする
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
        <h2 className={styles.sectionTitle}>内容</h2>
        <div className={styles.field}>
          <label htmlFor="heading" className={styles.label}>
            見出し <span className={styles.required}>必須</span>
          </label>
          <textarea
            id="heading"
            name="heading"
            defaultValue={values.heading}
            className={styles.input}
            rows={2}
            placeholder={'例：■ゴルフショップ「 IMANISHI GOLF CLUB 」のロゴ・VI設計'}
          />
          <p className={styles.hint}>「■業種「名前」のロゴ・VI設計」の形。改行した位置でページでも改行します。</p>
          {fieldErrors.heading && <p className={styles.fieldError}>{fieldErrors.heading}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="body" className={styles.label}>
            説明
          </label>
          <textarea id="body" name="body" defaultValue={values.body} className={styles.input} rows={8} />
          <p className={styles.hint}>空行で段落を分けます。</p>
        </div>
        <div className={styles.field}>
          <span className={styles.label}>画像（スライダー）</span>
          <WorkImageField name="images" multiple defaultValues={values.images} onBusyChange={setIsUploading} />
          <p className={styles.hint}>左から順にスライダーに並びます。スマホでは1枚目だけを出します。</p>
          {fieldErrors.images && <p className={styles.fieldError}>{fieldErrors.images}</p>}
        </div>
        <div className={styles.twoCols}>
          <label className={styles.check}>
            <input type="checkbox" name="extended" defaultChecked={values.extended} />
            スマホで横に広いカードにする（横長のロゴ向け）
          </label>
          <div className={styles.field}>
            <label htmlFor="card_aspect" className={styles.label}>
              スマホのカードの縦横比（任意）
            </label>
            <input
              id="card_aspect"
              name="card_aspect"
              defaultValue={values.cardAspect}
              className={styles.input}
              placeholder="例：390 / 242（空欄なら標準）"
            />
            {fieldErrors.card_aspect && <p className={styles.fieldError}>{fieldErrors.card_aspect}</p>}
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>CREDIT</h2>
        <CreditFields name="credit" defaultValue={values.credit} options={options} />
      </section>

      <section className={styles.section}>
        <PublishFields
          isPublished={values.status === 'published'}
          publishedAt={values.publishedAt}
          isPending={isPending}
          isBusy={isUploading}
        />
        {fieldErrors.published_at && <p className={styles.fieldError}>{fieldErrors.published_at}</p>}
      </section>
    </form>
  );
}
