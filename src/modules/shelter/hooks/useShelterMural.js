/** O que a equipe faz no mural. Listar, curtir e comentar ficam em `useClubFeed`. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import {
  createMuralPost, deleteMuralPost, setCommentHidden, setPostPinned, setPostStatus, updateMuralPost,
} from '@/modules/shelter/services/shelterMuralService';

export function useMuralActions(clubId) {
  const { user, userProfile } = useAuth();
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: ['club-posts', clubId] });
  return {
    save: useMutation({
      mutationFn: ({ post, input }) => (post ? updateMuralPost(post, input, user) : createMuralPost(clubId, input, user, userProfile)),
      onSuccess,
    }),
    setStatus: useMutation({ mutationFn: ({ post, status }) => setPostStatus(post, status, user), onSuccess }),
    setPinned: useMutation({ mutationFn: ({ post, pinned }) => setPostPinned(post, pinned, user), onSuccess }),
    remove: useMutation({ mutationFn: (post) => deleteMuralPost(post, user), onSuccess }),
    hideComment: useMutation({ mutationFn: ({ postId, commentId, hidden }) => setCommentHidden(postId, commentId, hidden, user), onSuccess }),
  };
}
