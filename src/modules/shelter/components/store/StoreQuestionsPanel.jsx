/** Perguntas de quem quer comprar: as sem resposta vêm primeiro. A resposta aparece no produto e avisa quem perguntou. */
import { useState } from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { Textarea } from '@/components/ui/textarea';
import { formatRelativeTime } from '@/core/utils/time';
import { useStoreMutations, useStoreQuestions } from '@/modules/shelter/hooks/useShelterStore';
import { QueryState, run } from '@/modules/shelter/components/operations/shared';

function Question({ question, clubId, actor }) {
  const { answerQuestion, deleteQuestion } = useStoreMutations(clubId);
  const confirm = useConfirm();
  const [editing, setEditing] = useState(!question.answer);
  const [answer, setAnswer] = useState(question.answer || '');
  const pending = answerQuestion.isPending || deleteQuestion.isPending;

  async function submit(e) {
    e.preventDefault();
    if (await run(answerQuestion, { question, actor, answer }, 'Resposta enviada.')) setEditing(false);
  }
  async function remove() {
    if (await confirm({ title: 'Apagar esta pergunta?', description: 'Ela some da página do produto.', confirmLabel: 'Apagar', destructive: true })) {
      run(deleteQuestion, { question }, 'Pergunta apagada.');
    }
  }

  return (
    <li className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div>
        <p className="text-xs text-muted-foreground">{question.product_name} · {question.author_name}, {formatRelativeTime(question.created_at)}</p>
        <p className="mt-1 text-sm font-semibold text-foreground">{question.question}</p>
        {!editing && <p className="mt-1 text-sm text-muted-foreground">{question.answer}</p>}
      </div>
      {editing ? (
        <form onSubmit={submit} className="space-y-2">
          <Textarea rows={2} required maxLength={2000} value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label={`Resposta para ${question.author_name}`} placeholder="Escreva a resposta. Todos que virem o produto vão ler." />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending}>Responder</Button>
            <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={remove}>Apagar pergunta</Button>
          </div>
        </form>
      ) : <Button size="sm" variant="ghost" className="-ml-3" onClick={() => setEditing(true)}>Mudar a resposta</Button>}
    </li>
  );
}

export default function StoreQuestionsPanel({ clubId, actor }) {
  const questions = useStoreQuestions(clubId);
  return (
    <QueryState queries={[questions]} what="as perguntas">
      {() => (questions.data.length
        ? <ul className="space-y-3">{questions.data.map((q) => <Question key={q.id} question={q} clubId={clubId} actor={actor} />)}</ul>
        : <EmptyState icon={MessageCircleQuestion} title="Nenhuma pergunta" description="Quando alguém perguntar sobre um produto, a pergunta aparece aqui." />)}
    </QueryState>
  );
}
