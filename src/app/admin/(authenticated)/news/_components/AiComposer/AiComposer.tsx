'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ARTICLE_KIND_FIELD_ID,
  IMAGE_CONSENT_OPTIONS,
  IMAGE_DESCRIPTION_PLACEHOLDER,
  NEWS_AI_ANSWER_SECTION,
  NEWS_AI_INPUT_LEAD,
  NEWS_AI_MATERIAL_SECTION,
  NEWS_AI_PRECHECK_SECTION,
  NEWS_ARTICLE_KINDS,
  getArticleKindLabel,
  getKindExtraFields,
  type ImageConsent,
  type NewsAiInputField,
  type NewsAiInputSection,
} from '@/data/news-ai-input';
import {
  getArticleKind,
  isFieldVisible,
  isPublishedSource,
  type NewsAiImage,
} from '@/lib/news/ai-compose-input';
import { generateNewsArticle } from '../../../../_actions/ai-compose';
import { uploadNewsImage } from '../../../../_actions/upload';
import AiCostNote from '../AiCostNote';
import styles from './AiComposer.module.scss';

/** 画像 URL から実寸を読み取る（公開側で縦横比の枠を確保するため） */
function getImageDimensions(src: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** 依頼書の「例（薄字）」を、例だと分かる形でプレースホルダーに出す */
function examplePlaceholder(example: string | undefined): string | undefined {
  return example ? `例：${example}` : undefined;
}

export default function AiComposer() {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [images, setImages] = useState<NewsAiImage[]>([]);
  const [thumbnailIndex, setThumbnailIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [generating, startGenerate] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [stopReason, setStopReason] = useState<string | null>(null);

  const kind = getArticleKind(values);
  const published = isPublishedSource(values);

  const setValue = (id: string, value: string) => setValues((prev) => ({ ...prev, [id]: value }));

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);
        const result = await uploadNewsImage(formData);
        if (!result.ok) {
          setUploadError(`${file.name}: ${result.error}`);
          continue;
        }
        const dims = await getImageDimensions(result.url);
        setImages((prev) => [
          ...prev,
          {
            url: result.url,
            width: dims?.width ?? null,
            height: dims?.height ?? null,
            description: '',
            consent: '人は写っていない',
          },
        ]);
      }
    } finally {
      setUploading(false);
    }
  };

  const updateImage = (index: number, patch: Partial<NewsAiImage>) =>
    setImages((prev) => prev.map((img, i) => (i === index ? { ...img, ...patch } : img)));

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setThumbnailIndex((prev) => (prev === null || prev === index ? null : prev > index ? prev - 1 : prev));
  };

  const handleGenerate = () => {
    setError(null);
    setStopReason(null);
    startGenerate(async () => {
      const res = await generateNewsArticle({ values, images, thumbnailIndex });
      if (res.ok) {
        router.push(`/admin/news/${res.newsId}/questions`);
        return;
      }
      if (res.stopped) setStopReason(res.reason);
      else setError(res.error);
    });
  };

  const renderField = (field: NewsAiInputField) => {
    if (!isFieldVisible(field, values)) return null;
    const id = `ai-${field.id}`;
    const value = values[field.id] ?? '';
    return (
      <div key={field.id} className={styles.field}>
        <label htmlFor={id} className={styles.label}>
          {field.label}
        </label>
        {field.hint && <span className={styles.hint}>{field.hint}</span>}
        {field.type === 'select' ? (
          <select id={id} className={styles.input} value={value} onChange={(e) => setValue(field.id, e.target.value)}>
            <option value="">{field.placeholder ? `選んでください（例：${field.placeholder}）` : '選んでください'}</option>
            {field.options?.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : field.type === 'textarea' ? (
          <textarea
            id={id}
            className={styles.textarea}
            rows={field.rows ?? 3}
            value={value}
            placeholder={examplePlaceholder(field.placeholder)}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        ) : (
          <input
            id={id}
            type={field.type === 'url' ? 'url' : 'text'}
            className={styles.input}
            value={value}
            placeholder={examplePlaceholder(field.placeholder)}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        )}
      </div>
    );
  };

  const renderSection = (section: NewsAiInputSection) => {
    const fields = section.fields.filter((f) => isFieldVisible(f, values));
    if (fields.length === 0) return null;
    return (
      <fieldset key={section.id} className={styles.section}>
        <legend className={styles.sectionTitle}>{section.title}</legend>
        {section.note && <p className={styles.note}>{section.note}</p>}
        {fields.map(renderField)}
      </fieldset>
    );
  };

  return (
    <div className={styles.root}>
      <p className={styles.lead}>{NEWS_AI_INPUT_LEAD}</p>

      {renderSection(NEWS_AI_PRECHECK_SECTION)}

      <fieldset className={styles.section}>
        <legend className={styles.sectionTitle}>記事の種類</legend>
        <div className={styles.field}>
          <label htmlFor="ai-articleKind" className={styles.label}>
            記事の種類
          </label>
          <select
            id="ai-articleKind"
            className={styles.input}
            value={values[ARTICLE_KIND_FIELD_ID] ?? ''}
            onChange={(e) => setValue(ARTICLE_KIND_FIELD_ID, e.target.value)}
          >
            <option value="">選んでください（例：告知（開催前））</option>
            {NEWS_ARTICLE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
      </fieldset>

      {renderSection(NEWS_AI_MATERIAL_SECTION)}
      {renderSection(NEWS_AI_ANSWER_SECTION)}

      {kind && !published && (
        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>種類ごとの追加（{getArticleKindLabel(kind)}）</legend>
          {getKindExtraFields(kind).map(renderField)}
        </fieldset>
      )}

      <fieldset className={styles.section}>
        <legend className={styles.sectionTitle}>画像</legend>
        <p className={styles.note}>
          1枚ずつ、何の画像か一言書いてください。人が写っている画像は、本人の了解が「済」でないと記事に使いません。
        </p>
        {images.map((img, i) => (
          <div key={img.url} className={styles.imageItem}>
            {/* eslint-disable-next-line @next/next/no-img-element -- 管理画面の小さなプレビュー */}
            <img src={img.url} alt="" className={styles.imageThumb} />
            <div className={styles.imageFields}>
              <span className={styles.imageNo}>画像{i + 1}</span>
              <input
                type="text"
                className={styles.input}
                aria-label={`画像${i + 1}の説明`}
                value={img.description}
                placeholder={examplePlaceholder(IMAGE_DESCRIPTION_PLACEHOLDER)}
                onChange={(e) => updateImage(i, { description: e.target.value })}
              />
              <div className={styles.imageRow}>
                <select
                  className={styles.input}
                  aria-label={`画像${i + 1}の本人の了解`}
                  value={img.consent}
                  onChange={(e) => updateImage(i, { consent: e.target.value as ImageConsent })}
                >
                  {IMAGE_CONSENT_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o === '人は写っていない' ? o : `人が写っている（本人の了解：${o}）`}
                    </option>
                  ))}
                </select>
                <label className={styles.radio}>
                  <input
                    type="radio"
                    name="ai-thumbnail"
                    checked={thumbnailIndex === i}
                    onChange={() => setThumbnailIndex(i)}
                  />
                  サムネイルにする
                </label>
                <button type="button" className={styles.linkButton} onClick={() => removeImage(i)}>
                  外す
                </button>
              </div>
            </div>
          </div>
        ))}
        <label className={styles.uploadButton} aria-disabled={uploading}>
          {uploading ? 'アップロード中…' : '画像を追加する'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            hidden
            disabled={uploading}
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
        <span className={styles.hint}>
          サムネイルを選ばなければ1枚目を使います。jpg / png / webp / gif、1枚5MBまで。
        </span>
        {uploadError && (
          <p className={styles.error} role="alert">
            {uploadError}
          </p>
        )}
      </fieldset>

      {stopReason && (
        <p className={styles.stopNotice} role="alert">
          {stopReason}
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onClick={handleGenerate}
          disabled={generating || uploading}
        >
          {generating ? 'AIが生成中…（1〜2分かかります）' : 'AIで生成する'}
        </button>
        <span className={styles.hint}>生成した記事は「下書き」として保存され、足りない項目に答える画面に移ります。</span>
      </div>
      <AiCostNote kind="generate" />
    </div>
  );
}
