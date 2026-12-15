'use client';

import type { AiQuestion } from '@/lib/news/ai-review';
import { reviseWorkDraft, type WorkAiTarget } from '../../../../_actions/works-ai-compose';
import AiAnswerStep from '../../../news/_components/AiAnswerStep';

interface WorkAiAnswerStepProps {
  target: WorkAiTarget;
  questions: AiQuestion[];
}

/** 担当者の画面（実績をAIで生成したあと）。ニュースと同じ流れで、足りない項目だけに答えてもらう */
export default function WorkAiAnswerStep({ target, questions }: WorkAiAnswerStepProps) {
  return (
    <AiAnswerStep
      newsId={target.id}
      questions={questions}
      revise={(answers) => reviseWorkDraft(target, answers)}
      noun="ページ"
      links={[
        target.type === 'work'
          ? { href: '/admin/works', label: '実績一覧へ' }
          : { href: '/admin/works/archive', label: 'ロゴアーカイブ一覧へ' },
        { href: '/admin/works/ai', label: 'もう1件AIで作成する' },
      ]}
    />
  );
}
