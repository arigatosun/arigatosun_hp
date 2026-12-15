import { AI_COST_NOTES, type AiCostKind } from '@/data/ai-usage-cost';
import styles from './AiCostNote.module.scss';

type Props = {
  kind: AiCostKind;
};

/** AIを呼ぶボタンの近くに、利用料がかかることと1回の目安を出す */
export default function AiCostNote({ kind }: Props) {
  return <p className={styles.root}>{AI_COST_NOTES[kind]}</p>;
}
