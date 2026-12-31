import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { syncPush } from '../services/fcmService';

/** Abre no app já aberto o link do aviso tocado (public/sw-push.js) e mantém o token em dia. */
export function PushBridge() {
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => { syncPush(user?.uid); }, [user?.uid]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const onMessage = ({ data }) => {
      if (data?.type !== 'DEEP_LINK') return;
      const url = new URL(data.url, window.location.origin);
      if (url.origin === window.location.origin) navigate(url.pathname + url.search + url.hash);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [navigate]);

  return null;
}
