import React, { createContext, useState, useContext, useEffect } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, googleProvider, db, firebaseDisabledReason } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { applyViewAs, readViewAs } from '@/core/lib/viewAs';
import { savePublicProfile } from '@/core/services/publicProfileService';
import { createAuditLog } from '@/core/services/auditService';
import { publishMyMemberships } from '@/modules/organizations/services/clubStaffService';
import { isAdopterProfileComplete, isBasicProfileComplete } from '@/modules/onboarding/domain/profileCompletion';

const AuthContext = createContext(null);
const PLATFORM_OWNER_EMAIL = 'fsalamoni@gmail.com';

function isPlatformOwnerEmail(email) {
  return String(email || '').toLowerCase() === PLATFORM_OWNER_EMAIL;
}

/** Atualiza o que os outros veem. Se falhar, a próxima entrada tenta de novo. */
const publish = (uid, profile) => savePublicProfile(uid, profile)
  .catch((error) => logger.warn('Perfil público não atualizado:', error));

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    if (!auth || !db) {
      setUser(null);
      setUserProfile(null);
      setIsAuthenticated(false);
      setIsLoadingAuth(false);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          setUser(firebaseUser);
          setIsAuthenticated(true);

          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);

          if (userDoc.exists()) {
            const existingProfile = userDoc.data();
            const autoAdminUpdates = isPlatformOwnerEmail(firebaseUser.email)
              ? { role: 'platform_admin' }
              : {};
            await setDoc(
              userDocRef,
              { ...autoAdminUpdates, last_login: serverTimestamp(), updated_at: serverTimestamp() },
              { merge: true },
            );
            const mergedProfile = { uid: firebaseUser.uid, ...existingProfile, ...autoAdminUpdates };
            mergedProfile.profile_completed = isAdopterProfileComplete(mergedProfile);
            setUserProfile(mergedProfile);
            publish(firebaseUser.uid, mergedProfile);
            publishMyMemberships(firebaseUser.uid)
              .catch((error) => logger.warn('Cartão público da equipe não atualizado:', error));
          } else {
            const isOwner = isPlatformOwnerEmail(firebaseUser.email);
            const newProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              // BUG ALTO (2026-07-20): fallback para email se displayName vazio.
              // Evita loop infinito de onboarding quando Google não retorna nome.
              full_name: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : ''),
              platform_name: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : ''),
              phone: '',
              photo_url: firebaseUser.photoURL || '',
              // Localização
              city: '',
              state: '',
              // Perfilamento comportamental (onboarding obrigatório)
              profile_completed: false,
              housing_type: '',
              has_yard: false,
              daily_walks: '',
              has_children: false,
              children_ages: '',
              has_elderly: false,
              other_pets: [],
              budget_level: '',
              // Preferências de privacidade
              phone_public: false,
              email_public: false,
              // Papel na plataforma
              role: isOwner ? 'platform_admin' : 'user',
              created_at: serverTimestamp(),
              updated_at: serverTimestamp(),
              last_login: serverTimestamp(),
            };
            await setDoc(userDocRef, newProfile);
            setUserProfile(newProfile);
            publish(firebaseUser.uid, newProfile);
            logger.info('Novo perfil de usuário criado:', firebaseUser.uid);
          }
        } else {
          setUser(null);
          setUserProfile(null);
          setIsAuthenticated(false);
        }
      } catch (error) {
        logger.error('Erro na mudança de estado de autenticação:', error);
        setAuthError({ type: 'profile_error', message: error.message, code: error.code });
      } finally {
        setIsLoadingAuth(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    if (!auth || !googleProvider) {
      const error = {
        type: 'signin_error',
        message: firebaseDisabledReason || 'Login indisponível neste ambiente.',
        code: 'auth/configuration-missing',
      };
      setAuthError(error);
      throw new Error(error.message);
    }
    try {
      setAuthError(null);
      const result = await signInWithPopup(auth, googleProvider);
      return result;
    } catch (error) {
      let userMessage = 'Não foi possível entrar com o Google. Tente de novo.';
      if (error.code === 'auth/popup-closed-by-user') userMessage = 'Login cancelado. Tente novamente.';
      else if (error.code === 'auth/popup-blocked') userMessage = 'Pop-up bloqueado pelo navegador.';
      else if (error.code === 'auth/network-request-failed') userMessage = 'Erro de conexão. Verifique sua internet.';
      else if (error.code === 'auth/unauthorized-domain') userMessage = 'Domínio não autorizado.';
      setAuthError({ type: 'signin_error', message: userMessage, code: error.code });
      throw error;
    }
  };

  const signOut = async () => {
    // Num aparelho compartilhado, quem entrar depois não pode receber estes avisos.
    // A rede não pode prender a saída: no máximo 4 segundos.
    await Promise.race([
      import('@/modules/notifications/services/fcmService').then((m) => m.disablePush(user?.uid)).catch(() => {}),
      new Promise((resolve) => { setTimeout(resolve, 4000); }),
    ]);
    await firebaseSignOut(auth);
    setUser(null);
    setUserProfile(null);
    setIsAuthenticated(false);
  };

  const updateUserProfile = async (updates) => {
    if (!user) throw new Error('Nenhum usuário logado');
    const nextProfile = { ...userProfile, ...updates };
    const normalizedUpdates = {
      ...updates,
      profile_completed: isAdopterProfileComplete(nextProfile),
    };
    const userDocRef = doc(db, 'users', user.uid);
    await setDoc(
      userDocRef,
      { ...normalizedUpdates, updated_at: serverTimestamp() },
      { merge: true },
    );
    publish(user.uid, nextProfile);
    await createAuditLog({
      action: 'user_profile_updated',
      actor: user,
      details: { changed_fields: Object.keys(normalizedUpdates) },
    });
    setUserProfile({ ...nextProfile, profile_completed: normalizedUpdates.profile_completed });
  };

  const value = applyViewAs({
    user,
    userProfile,
    isAuthenticated,
    isLoadingAuth,
    authError,
    isAuthAvailable: Boolean(auth && googleProvider && db),
    authUnavailableReason: firebaseDisabledReason,
    signInWithGoogle,
    signOut,
    updateUserProfile,
    isPlatformAdmin: isPlatformOwnerEmail(user?.email) && userProfile?.role === 'platform_admin',
    // Básico (nome e cidade). `userProfile.profile_completed` é o de adotante.
    isProfileComplete: isBasicProfileComplete(userProfile),
    // TASK-178: banimento temporário expira sozinho — banned_until no
    // passado deixa de bloquear (o doc é saneado no próximo unban/admin).
    isBanned: userProfile?.banned === true
      && (!userProfile?.banned_until || new Date(userProfile.banned_until) > new Date()),
  }, readViewAs());

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
};
