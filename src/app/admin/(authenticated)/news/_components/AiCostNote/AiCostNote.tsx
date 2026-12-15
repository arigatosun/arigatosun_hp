import { AI_COST_NOTES, type AiCostKind } from '@/data/ai-usage-cost';
import styles from './AiCostNote.module.scss';

type Props =
  | {
      /** 目安の文を出す */
      kind: AiCostKind;
    }
  | {
      /** 実際にかかった利用料などの文をそのまま出す */
      text: string;
    };

/** AIを呼ぶボタンの近くに、利用料がかかることと1回の目安（または実際の金額）を出す */
export default function AiCostNote(props: Props) {
  return <p className={styles.root}>{'text' in props ? props.text : AI_COST_NOTES[props.kind]}</p>;
}
