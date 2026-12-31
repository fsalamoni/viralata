import { useEffect, useState } from 'react';
import {
  collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { useAuth } from '@/core/lib/FirebaseAuthContext';

/** O sino guarda os avisos mais recentes. Sem limite, cada abertura do app relia todos desde o começo. */
const MAX_NOTICES = 100;
const EMPTY = { notifications: [], isError: false };

const markAsRead = (id) => updateDoc(doc(db, 'notifications', id), { read: true, read_at: serverTimestamp() });

export function useNotifications() {
  const { user } = useAuth();
  const [state, setState] = useState(EMPTY);

  useEffect(() => {
    if (!user?.uid) {
      setState(EMPTY);
      return undefined;
    }
    return onSnapshot(
      query(collection(db, 'notifications'), where('user_id', '==', user.uid), orderBy('created_at', 'desc'), limit(MAX_NOTICES)),
      (snap) => setState({ notifications: snap.docs.map((d) => ({ id: d.id, ...d.data() })), isError: false }),
      (err) => {
        logger.error('Falha ao escutar notificações:', err);
        setState({ notifications: [], isError: true });
      },
    );
  }, [user?.uid]);

  const unread = state.notifications.filter((n) => !n.read);
  const markAllAsRead = () => {
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true, read_at: serverTimestamp() }));
    return batch.commit();
  };

  return { ...state, unreadCount: unread.length, markAsRead, markAllAsRead };
}

/** Quem abriu a página do aviso já viu: marca como lidos os avisos que levam a `link`. */
export function useReadNotices(link) {
  const { notifications } = useNotifications();
  const pending = notifications.filter((n) => !n.read && n.link === link).map((n) => n.id).join();
  useEffect(() => {
    if (pending) pending.split(',').forEach((id) => markAsRead(id).catch(() => {}));
  }, [pending]);
}
