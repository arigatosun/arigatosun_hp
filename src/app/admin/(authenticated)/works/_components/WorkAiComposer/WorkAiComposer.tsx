'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  CATCHCOPY_BY_AI_FIELD_ID,
  CATCHCOPY_BY_AI_VALUE,
  CREDIT_PLACEHOLDER_NOTE,
  FIGURE_CAPTION_PLACEHOLDER,
  FIGURE_STORY_PLACEHOLDER,
  HERO_DESCRIPTION_PLACEHOLDER,
  INTERVIEW_EXISTS,
  INTERVIEW_FIELD_ID,
  INTERVIEW_SLUG_FIELD_ID,
  LOGO_DESCRIPTION_PLACEHOLDER,
  PERMISSION_FIELD_ID,
  WORK_AI_INPUT_LEAD,
  WORK_AI_KINDS,
  WORK_AI_KIND_FIELD_ID,
  WORK_AI_KIND_NOTE,
  WORK_AI_KIND_PLACEHOLDER,
  type WorkAiInputField,
  type WorkAiInputSection,
} from '@/data/works-ai-input';
import { INTERVIEWS } from '@/data/interviews';
import {
  getStopReason,
  getVisibleSections,
  getWorkAiKind,
  isDetailKind,
  isFieldVisible,
  wantsArchive,
} from '@/lib/works/ai-compose-input';
import { EMPTY_CREDIT } from '@/lib/works/credit';
import { generateWorkDraft } from '../../../../_actions/works-ai-compose';
import CreditFields, { type CreditOptions } from '../CreditFields';
import WorkImageField from '../WorkImageField';
import AiCostNote from '../../../news/_components/AiCostNote';
import base from '../../../news/_components/AiComposer/AiComposer.module.scss';
import styles from './WorkAiComposer.module.scss';

interface WorkAiComposerProps {
  options: CreditOptions;
}

/** 依頼書の「例（薄字）」を、例だと分かる形でプレースホルダーに出す */
function examplePlaceholder(example: string | undefined): string | undefined {
  return example ? `例：${example}` : undefined;
}

function readJson(formData: FormData, name: string): unknown {
  const raw = formData.get(name);
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * 実績「AIで作成」の担当者の入力画面。
 * 画像（WorkImageField）と CREDIT（CreditFields）は hidden input に値を持つので、生成時にフォームから読む。
 */
export default function WorkAiComposer({ options }: WorkAiComposerProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const nextFigureKey = useRef(1);
  const [values, setValues] = useState<Record<string, string>>({});
  const [figures, setFigures] = useState<{ key: number; story: string; caption: string }[]>([]);
  const [heroDescription, setHeroDescription] = useState('');
  const [logoDescription, setLogoDescription] = useState('');
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [generating, startGenerate] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [stopReason, setStopReason] = useState<string | null>(null);

  const kind = getWorkAiKind(values);
  const isDetail = isDetailKind(kind);
  const { head, tail } = getVisibleSections(values);
  const blocked = getStopReason(values);
  const uploading = Object.values(busy).some(Boolean);

  const setValue = (id: string, value: string) => setValues((prev) => ({ ...prev, [id]: value }));
  const busyHandler = (key: string) => (value: boolean) =>
    setBusy((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));

  const handleGenerate = () => {
    const form = formRef.current;
    if (!form) return;
    const formData = new FormData(form);
    const input = {
      values,
      credit: readJson(formData, 'credit'),
      hero: {
        pc: readJson(formData, 'hero_pc'),
        sp: readJson(formData, 'hero_sp'),
        description: heroDescription,
      },
      figures: figures.map((f) => ({
        pc: readJson(formData, `figure_pc_${f.key}`),
        sp: readJson(formData, `figure_sp_${f.key}`),
        story: f.story,
        caption: f.caption,
      })),
      logos: readJson(formData, 'logos') ?? [],
      logoDescription,
    };
    setError(null);
    setStopReason(null);
    startGenerate(async () => {
      const res = await generateWorkDraft(input);
      if (res.ok) {
        router.push(res.next);
        return;
      }
      if (res.stopped) setStopReason(res.reason);
      else setError(res.error);
    });
  };

  const renderField = (field: WorkAiInputField) => {
    if (!isFieldVisible(field, values)) return null;
    const id = `work-ai-${field.id}`;
    const value = values[field.id] ?? '';
    return (
      <div key={field.id} className={base.field}>
        <label htmlFor={id} className={base.label}>
          {field.label}
        </label>
        {field.hint && <span className={base.hint}>{field.hint}</span>}
        {field.type === 'select' ? (
          <select id={id} className={base.input} value={value} onChange={(e) => setValue(field.id, e.target.value)}>
            <option value="">
              {field.placeholder ? `選んでください（例：${field.placeholder}）` : '選んでください'}
            </option>
            {field.options?.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : field.type === 'textarea' ? (
          <textarea
            id={id}
            className={base.textarea}
            rows={field.rows ?? 3}
            value={value}
            placeholder={examplePlaceholder(field.placeholder)}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        ) : (
          <input
            id={id}
            type="text"
            className={base.input}
            value={value}
            maxLength={field.maxLength}
            placeholder={examplePlaceholder(field.placeholder)}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        )}
        {field.id === PERMISSION_FIELD_ID && blocked && (
          <span className={base.error} role="alert">
            掲載許可が「未」のときは生成できません。
          </span>
        )}
      </div>
    );
  };

  const renderSection = (section: WorkAiInputSection) => {
    const fields = section.fields.filter((f) => isFieldVisible(f, values));
    if (fields.length === 0) return null;
    return (
      <fieldset key={section.id} className={base.section}>
        <legend className={base.sectionTitle}>{section.title}</legend>
        {section.note && <p className={base.note}>{section.note}</p>}
        {fields.map(renderField)}
        {section.id === 'common' && (
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={values[CATCHCOPY_BY_AI_FIELD_ID] === CATCHCOPY_BY_AI_VALUE}
              onChange={(e) => setValue(CATCHCOPY_BY_AI_FIELD_ID, e.target.checked ? CATCHCOPY_BY_AI_VALUE : '')}
            />
            キャッチコピーは{CATCHCOPY_BY_AI_VALUE}（3案）
          </label>
        )}
        {section.id === 'commonTail' && values[INTERVIEW_FIELD_ID] === INTERVIEW_EXISTS && (
          <div className={base.field}>
            <label htmlFor="work-ai-interviewSlug" className={base.label}>
              インタビュー
            </label>
            <select
              id="work-ai-interviewSlug"
              className={base.input}
              value={values[INTERVIEW_SLUG_FIELD_ID] ?? ''}
              onChange={(e) => setValue(INTERVIEW_SLUG_FIELD_ID, e.target.value)}
            >
              <option value="">選んでください</option>
              {INTERVIEWS.map((i) => (
                <option key={i.slug} value={i.slug}>
                  {i.client}（/interview/{i.slug}）
                </option>
              ))}
            </select>
          </div>
        )}
        {section.id === 'archive' && (
          <div className={base.field}>
            <span className={base.label}>ロゴ画像</span>
            <WorkImageField name="logos" multiple onBusyChange={busyHandler('logos')} />
            <input
              type="text"
              className={base.input}
              aria-label="ロゴ画像の説明"
              value={logoDescription}
              placeholder={examplePlaceholder(LOGO_DESCRIPTION_PLACEHOLDER)}
              onChange={(e) => setLogoDescription(e.target.value)}
            />
          </div>
        )}
      </fieldset>
    );
  };

  return (
    // 画像・CREDIT の部品が hidden input に値を持つので form で囲む（送信はしない）
    <form ref={formRef} className={base.root} onSubmit={(e) => e.preventDefault()}>
      <p className={base.lead}>{WORK_AI_INPUT_LEAD}</p>

      <fieldset className={base.section}>
        <legend className={base.sectionTitle}>実績の形</legend>
        <p className={base.note}>{WORK_AI_KIND_NOTE}</p>
        <div className={base.field}>
          <label htmlFor="work-ai-kind" className={base.label}>
            実績の形
          </label>
          <select
            id="work-ai-kind"
            className={base.input}
            value={values[WORK_AI_KIND_FIELD_ID] ?? ''}
            onChange={(e) => setValue(WORK_AI_KIND_FIELD_ID, e.target.value)}
          >
            <option value="">選んでください（例：{WORK_AI_KIND_PLACEHOLDER}）</option>
            {WORK_AI_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
      </fieldset>

      {head.map(renderSection)}

      {/* 部品の状態（アップロードした画像・CREDIT）を形の切り替えで失わないよう、隠すだけにする */}
      {/* hidden は class の display に負けるので、class なしの div で囲む */}
      <div hidden={!isDetail}>
        <div className={base.root}>
          <fieldset className={base.section}>
            <legend className={base.sectionTitle}>メイン画像</legend>
            <p className={base.note}>PC用とスマホ用の2枚。スマホ用がなければPC用を使います。</p>
            <div className={styles.pair}>
              <div className={base.field}>
                <span className={base.label}>PC用</span>
                <WorkImageField name="hero_pc" onBusyChange={busyHandler('hero_pc')} />
              </div>
              <div className={base.field}>
                <span className={base.label}>スマホ用</span>
                <WorkImageField name="hero_sp" onBusyChange={busyHandler('hero_sp')} />
              </div>
            </div>
            <input
              type="text"
              className={base.input}
              aria-label="メイン画像の説明"
              value={heroDescription}
              placeholder={examplePlaceholder(HERO_DESCRIPTION_PLACEHOLDER)}
              onChange={(e) => setHeroDescription(e.target.value)}
            />
          </fieldset>

          <fieldset className={base.section}>
            <legend className={base.sectionTitle}>図・写真</legend>
            <p className={base.note}>
              1枚ずつ、どの話の画像かとキャプションを書いてください。PC用とスマホ用があれば両方入れます（本文の画像は切り取らずに表示します）。
            </p>
            {figures.map((f, i) => (
              <div key={f.key} className={styles.figure}>
                <div className={styles.figureHead}>
                  <span className={base.imageNo}>画像{i + 1}</span>
                  <button
                    type="button"
                    className={base.linkButton}
                    onClick={() => setFigures((prev) => prev.filter((x) => x.key !== f.key))}
                  >
                    外す
                  </button>
                </div>
                <div className={styles.pair}>
                  <div className={base.field}>
                    <span className={base.label}>PC用</span>
                    <WorkImageField name={`figure_pc_${f.key}`} onBusyChange={busyHandler(`figure_pc_${f.key}`)} />
                  </div>
                  <div className={base.field}>
                    <span className={base.label}>スマホ用（あれば）</span>
                    <WorkImageField name={`figure_sp_${f.key}`} onBusyChange={busyHandler(`figure_sp_${f.key}`)} />
                  </div>
                </div>
                <input
                  type="text"
                  className={base.input}
                  aria-label={`画像${i + 1}がどの話の画像か`}
                  value={f.story}
                  placeholder={examplePlaceholder(FIGURE_STORY_PLACEHOLDER)}
                  onChange={(e) =>
                    setFigures((prev) => prev.map((x) => (x.key === f.key ? { ...x, story: e.target.value } : x)))
                  }
                />
                <input
                  type="text"
                  className={base.input}
                  aria-label={`画像${i + 1}のキャプション`}
                  value={f.caption}
                  placeholder={examplePlaceholder(FIGURE_CAPTION_PLACEHOLDER)}
                  onChange={(e) =>
                    setFigures((prev) => prev.map((x) => (x.key === f.key ? { ...x, caption: e.target.value } : x)))
                  }
                />
              </div>
            ))}
            <button
              type="button"
              className={base.uploadButton}
              onClick={() => {
                const key = nextFigureKey.current++;
                setFigures((prev) => [...prev, { key, story: '', caption: '' }]);
              }}
            >
              図・写真を1枚追加する
            </button>
          </fieldset>
        </div>
      </div>

      <div hidden={!kind}>
        <fieldset className={base.section}>
          <legend className={base.sectionTitle}>CREDIT（CLIENT・体制・SCOPE・TERM）</legend>
          <p className={base.note}>
            役割とメンバーは一覧から選んでください（社外の協力者だけ手入力）。CLIENT は英字表記で。TERM
            は段階が分かれるときは行を分け、それぞれ名前を付けます。
            {CREDIT_PLACEHOLDER_NOTE}
          </p>
          <CreditFields name="credit" defaultValue={EMPTY_CREDIT} options={options} />
        </fieldset>
      </div>

      {tail.map(renderSection)}

      {stopReason && (
        <p className={base.stopNotice} role="alert">
          {stopReason}
        </p>
      )}
      {error && (
        <p className={base.error} role="alert">
          {error}
        </p>
      )}

      <div className={base.actions}>
        <button
          type="button"
          className={base.primary}
          onClick={handleGenerate}
          disabled={!kind || Boolean(blocked) || generating || uploading}
        >
          {generating ? 'AIが生成中…（1〜2分かかります）' : 'AIで生成する'}
        </button>
        <span className={base.hint}>
          生成したページは「下書き」として保存され、足りない項目に答える画面に移ります。
          {wantsArchive(values) && isDetail && 'ロゴアーカイブの1件も下書きで作ります。'}
        </span>
      </div>
      <AiCostNote kind="generate" />
    </form>
  );
}
