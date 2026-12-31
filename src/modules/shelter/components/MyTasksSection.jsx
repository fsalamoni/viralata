/**
 * @fileoverview MyTasksSection: tarefas abertas em que a pessoa é responsável,
 * em todos os abrigos. Tudo se resolve aqui: quem é da equipe sem acesso ao
 * painel também conclui a tarefa.
 */
import { useMemo, useState } from 'react';
import { CheckSquare } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { personName } from '@/core/utils/person';
import { useClubs } from '@/modules/organizations/hooks/useClubs';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { isOpenTask, sortTasks } from '@/modules/shelter/domain/operational/tasks';
import { useMoveTask, useMyShelterTasks } from '@/modules/shelter/hooks/useShelterTasks';
import TaskCard from './tasks/TaskCard';
import TaskDialog from './tasks/TaskDialog';

function MyTask({ task, place, actor, onOpen }) {
  const move = useMoveTask(task.shelter_club_id, actor);
  return <TaskCard task={task} place={place} onOpen={onOpen} onMove={move} />;
}

export function MyTasksSection({ userUid }) {
  const { user, userProfile } = useAuth();
  const query = useMyShelterTasks(userUid);
  const { data: clubs = [] } = useClubs();
  const names = useMemo(() => new Map(clubs.map((c) => [c.id, c.name])), [clubs]);
  const [openId, setOpenId] = useState(null);

  const actor = { uid: userUid, name: personName(user, userProfile) };
  const tasks = sortTasks((query.data || []).filter(isOpenTask));
  const opened = tasks.find((t) => t.id === openId);

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-foreground">Minhas tarefas</h2>
      <QueryState queries={[query]} what="suas tarefas">
        {() => (tasks.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="Nenhuma tarefa com você"
            description="Quando um abrigo colocar você como responsável por uma tarefa, ela aparece aqui."
          />
        ) : (
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li key={t.id}>
                <MyTask task={t} place={names.get(t.shelter_club_id) || 'Abrigo'} actor={actor} onOpen={() => setOpenId(t.id)} />
              </li>
            ))}
          </ul>
        ))}
      </QueryState>
      {opened && <TaskDialog task={opened} clubId={opened.shelter_club_id} actor={actor} onClose={() => setOpenId(null)} />}
    </section>
  );
}

export default MyTasksSection;
