'use client';

import { useId, useState } from 'react';
import type { WorkCredit } from '@/lib/works/credit';
import styles from './CreditFields.module.scss';

export interface CreditOptions {
  scope: string[];
  role: string[];
  member: string[];
}

interface CreditFieldsProps {
  /** hidden input の name。値は WorkCredit の JSON */
  name: string;
  defaultValue: WorkCredit;
  options: CreditOptions;
}

/**
 * CREDIT（CLIENT / 体制 / SCOPE / TERM）の入力欄。
 * 役割・メンバーは選択肢から選ぶ（社外の協力者だけ手入力できる）。SCOPE は選んだ順に並ぶ。
 */
export default function CreditFields({ name, defaultValue, options }: CreditFieldsProps) {
  const [credit, setCredit] = useState<WorkCredit>(defaultValue);
  const roleListId = useId();
  const memberListId = useId();
  const extraScopes = credit.scope.filter((s) => !options.scope.includes(s));

  const setRoles = (roles: WorkCredit['roles']) => setCredit((prev) => ({ ...prev, roles }));
  const setTerms = (terms: WorkCredit['terms']) => setCredit((prev) => ({ ...prev, terms }));

  const toggleScope = (label: string, checked: boolean) => {
    setCredit((prev) => ({
      ...prev,
      scope: checked ? [...prev.scope.filter((s) => s !== label), label] : prev.scope.filter((s) => s !== label),
    }));
  };

  return (
    <div className={styles.root}>
      <datalist id={roleListId}>
        {options.role.map((label) => (
          <option key={label} value={label} />
        ))}
      </datalist>
      <datalist id={memberListId}>
        {options.member.map((label) => (
          <option key={label} value={label} />
        ))}
      </datalist>

      <label className={styles.block}>
        <span className={styles.heading}>CLIENT</span>
        <input
          type="text"
          value={credit.client}
          onChange={(e) => setCredit((prev) => ({ ...prev, client: e.target.value }))}
          placeholder="例：頂立輸入代行会社"
          className={styles.input}
        />
      </label>

      <div className={styles.block}>
        <span className={styles.heading}>体制（役割とメンバー）</span>
        {credit.roles.map((role, r) => (
          <div key={r} className={styles.roleRow}>
            <input
              type="text"
              value={role.role}
              list={roleListId}
              placeholder="役割を選ぶ"
              onChange={(e) =>
                setRoles(credit.roles.map((x, i) => (i === r ? { ...x, role: e.target.value } : x)))
              }
              className={`${styles.input} ${styles.roleInput}`}
            />
            <div className={styles.members}>
              {role.members.map((member, m) => (
                <span key={m} className={styles.member}>
                  <input
                    type="text"
                    value={member}
                    list={memberListId}
                    placeholder="メンバーを選ぶ"
                    onChange={(e) =>
                      setRoles(
                        credit.roles.map((x, i) =>
                          i === r ? { ...x, members: x.members.map((y, j) => (j === m ? e.target.value : y)) } : x,
                        ),
                      )
                    }
                    className={styles.input}
                  />
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="このメンバーを外す"
                    onClick={() =>
                      setRoles(
                        credit.roles.map((x, i) =>
                          i === r ? { ...x, members: x.members.filter((_, j) => j !== m) } : x,
                        ),
                      )
                    }
                  >
                    ×
                  </button>
                </span>
              ))}
              <button
                type="button"
                className={styles.smallButton}
                onClick={() =>
                  setRoles(credit.roles.map((x, i) => (i === r ? { ...x, members: [...x.members, ''] } : x)))
                }
              >
                + メンバー
              </button>
            </div>
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => setRoles(credit.roles.filter((_, i) => i !== r))}
            >
              この役割を削除
            </button>
          </div>
        ))}
        <button
          type="button"
          className={styles.addButton}
          onClick={() => setRoles([...credit.roles, { role: '', members: [''] }])}
        >
          + 役割を追加
        </button>
        <p className={styles.hint}>
          候補から選びます。社外の協力者だけ手入力してください。候補は「CREDIT の選択肢」で増やせます。
        </p>
      </div>

      <fieldset className={styles.block}>
        <legend className={styles.heading}>SCOPE（担当範囲）</legend>
        <div className={styles.scopes}>
          {[...options.scope, ...extraScopes].map((label) => (
            <label key={label} className={styles.scope}>
              <input
                type="checkbox"
                checked={credit.scope.includes(label)}
                onChange={(e) => toggleScope(label, e.target.checked)}
              />
              {label}
              {!options.scope.includes(label) && <span className={styles.extra}>（選択肢にない）</span>}
            </label>
          ))}
        </div>
        <p className={styles.hint}>
          選んだ順に「 / 」区切りで表示されます：{credit.scope.join(' / ') || '（未選択）'}
        </p>
      </fieldset>

      <div className={styles.block}>
        <span className={styles.heading}>TERM（期間）</span>
        {credit.terms.map((term, t) => (
          <div key={t} className={styles.termRow}>
            <input
              type="text"
              value={term.name}
              placeholder="段階の名前（1つだけなら空欄）"
              onChange={(e) => setTerms(credit.terms.map((x, i) => (i === t ? { ...x, name: e.target.value } : x)))}
              className={styles.input}
            />
            <input
              type="text"
              value={term.period}
              placeholder="例：2025.12 ~ 2026.4"
              onChange={(e) =>
                setTerms(credit.terms.map((x, i) => (i === t ? { ...x, period: e.target.value } : x)))
              }
              className={styles.input}
            />
            <button
              type="button"
              className={styles.smallButton}
              onClick={() => setTerms(credit.terms.filter((_, i) => i !== t))}
            >
              削除
            </button>
          </div>
        ))}
        <button
          type="button"
          className={styles.addButton}
          onClick={() => setTerms([...credit.terms, { name: '', period: '' }])}
        >
          + 期間を追加
        </button>
        <p className={styles.hint}>段階が分かれるときは行を分け、それぞれ名前を付けます（例：NEST BIWAKO / NEST AMANO HASHIDATE）。</p>
      </div>

      <input type="hidden" name={name} value={JSON.stringify(credit)} />
    </div>
  );
}
