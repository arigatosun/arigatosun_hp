'use client';

import { useState } from 'react';
import styles from './RowsField.module.scss';

type Row = Record<string, string>;

interface RowsFieldProps {
  /** hidden input の name。値は行の配列の JSON */
  name: string;
  /** 1行の2つの欄（キー・見出し・例） */
  columns: [RowsFieldColumn, RowsFieldColumn];
  defaultValue?: Row[];
  addLabel: string;
  /** 欄の候補（datalist の id） */
  listId?: [string | undefined, string | undefined];
}

interface RowsFieldColumn {
  key: string;
  label: string;
  placeholder?: string;
  /** 狭い欄にする */
  narrow?: boolean;
}

/** 「名前＋値」の行を増やしたり消したりできる欄（関連URL・一覧カードの担当範囲など） */
export default function RowsField({ name, columns, defaultValue = [], addLabel, listId }: RowsFieldProps) {
  const [rows, setRows] = useState<Row[]>(defaultValue);

  const update = (index: number, key: string, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  };

  return (
    <div className={styles.root}>
      {rows.map((row, index) => (
        <div key={index} className={styles.row}>
          {columns.map((column, c) => (
            <label key={column.key} className={`${styles.cell} ${column.narrow ? styles.narrow : ''}`}>
              <span className={styles.cellLabel}>{column.label}</span>
              <input
                type="text"
                value={row[column.key] ?? ''}
                placeholder={column.placeholder}
                list={listId?.[c]}
                onChange={(e) => update(index, column.key, e.target.value)}
                className={styles.input}
              />
            </label>
          ))}
          <button
            type="button"
            className={styles.remove}
            onClick={() => setRows((prev) => prev.filter((_, i) => i !== index))}
          >
            削除
          </button>
        </div>
      ))}
      <button
        type="button"
        className={styles.add}
        onClick={() => setRows((prev) => [...prev, Object.fromEntries(columns.map((c) => [c.key, '']))])}
      >
        + {addLabel}
      </button>
      <input type="hidden" name={name} value={JSON.stringify(rows)} />
    </div>
  );
}
