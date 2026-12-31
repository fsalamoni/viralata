/** Loja do abrigo: configuração, produtos, pedidos, perguntas, avaliações e o Mercado. */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as svc from '../services/shelterStoreService';

const key = {
  settings: (clubId) => ['store-settings', clubId],
  products: (clubId) => ['store-products', clubId],
  orders: (clubId) => ['store-orders', clubId],
  allQuestions: (clubId) => ['store-all-questions', clubId],
  questions: (clubId, productId) => ['store-questions', clubId, productId],
  reviews: (clubId, productId) => ['store-reviews', clubId, productId],
};

export const storeSettingsQuery = (clubId) => ({
  queryKey: key.settings(clubId),
  queryFn: () => svc.getStoreSettings(clubId),
  enabled: Boolean(clubId),
  staleTime: 30_000,
});
export const useStoreSettings = (clubId) => useQuery(storeSettingsQuery(clubId));

/** Todos, inclusive rascunhos e pausados: só para a equipe. */
export const useStoreProducts = (clubId) => useQuery({
  queryKey: key.products(clubId), queryFn: () => svc.listProducts(clubId), enabled: Boolean(clubId), staleTime: 15_000,
});

/** Só os que estão à venda. */
export const usePublicStoreProducts = (clubId) => useQuery({
  queryKey: [...key.products(clubId), 'public'], queryFn: () => svc.listPublicProducts(clubId), enabled: Boolean(clubId), staleTime: 30_000,
});

/** Produto com custo e fornecedores. */
export const useProductForEdit = (clubId, productId) => useQuery({
  queryKey: [...key.products(clubId), 'edit', productId], queryFn: () => svc.getProductForEdit(clubId, productId), enabled: Boolean(productId), staleTime: 0,
});

export const useStoreOrders = (clubId) => useQuery({
  queryKey: key.orders(clubId), queryFn: () => svc.listOrders(clubId), enabled: Boolean(clubId), staleTime: 15_000,
});

export const useStoreQuestions = (clubId) => useQuery({
  queryKey: key.allQuestions(clubId), queryFn: () => svc.listStoreQuestions(clubId), enabled: Boolean(clubId), staleTime: 60_000,
});

export const useProductQuestions = (clubId, productId) => useQuery({
  queryKey: key.questions(clubId, productId), queryFn: () => svc.listQuestions(clubId, productId), enabled: Boolean(clubId && productId),
});

export const useProductReviews = (clubId, productId) => useQuery({
  queryKey: key.reviews(clubId, productId), queryFn: () => svc.listReviews(clubId, productId), enabled: Boolean(clubId && productId),
});

export const useMyReview = (clubId, productId, uid) => useQuery({
  queryKey: [...key.reviews(clubId, productId), uid], queryFn: () => svc.getMyReview(clubId, productId, uid), enabled: Boolean(uid),
});

export const useMyOrders = (uid) => useQuery({
  queryKey: ['my-orders', uid], queryFn: () => svc.listMyOrders(uid), enabled: Boolean(uid), staleTime: 15_000,
});

export const useMarket = (enabled) => useQuery({
  queryKey: ['store-market'], queryFn: () => svc.listMarket(), enabled, staleTime: 60_000,
});

function useStoreMutation(mutationFn, ...queryKeys) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryKeys.forEach((queryKey) => qc.invalidateQueries({ queryKey })),
  });
}

/** O que a equipe faz na loja. */
export function useStoreMutations(clubId) {
  return {
    saveSettings: useStoreMutation(({ actor, payload }) => svc.saveStoreSettings(clubId, actor, payload), key.settings(clubId)),
    saveProduct: useStoreMutation(({ id, actor, payload }) => (id
      ? svc.updateProduct(clubId, id, actor, payload)
      : svc.createProduct(clubId, actor, payload)), key.products(clubId)),
    setProductStatus: useStoreMutation(({ id, actor, status }) => svc.setProductStatus(clubId, id, actor, status), key.products(clubId)),
    deleteProduct: useStoreMutation(({ id, actor }) => svc.deleteProduct(clubId, id, actor), key.products(clubId)),
    // Confirmar ou cancelar um pedido mexe no estoque.
    setOrderStatus: useStoreMutation(({ id, actor, status, shippingCents }) => svc.setOrderStatus(clubId, id, actor, status, shippingCents), key.orders(clubId), key.products(clubId)),
    setFulfillment: useStoreMutation(({ id, actor, fulfillment, markShipped }) => (
      svc.setOrderFulfillment(clubId, id, actor, fulfillment, { markShipped })), key.orders(clubId)),
    answerQuestion: useStoreMutation(({ question, actor, answer }) => svc.answerQuestion(clubId, question, actor, { answer }), key.allQuestions(clubId)),
    deleteQuestion: useStoreMutation(({ question }) => svc.deleteQuestion(clubId, question.product_id, question.id), key.allQuestions(clubId)),
  };
}

export const useAskQuestion = (clubId, productId) => useStoreMutation(
  ({ actor, question }) => svc.askQuestion(clubId, productId, actor, { question }), key.questions(clubId, productId),
);

export const useSaveReview = (clubId, productId) => useStoreMutation(
  ({ orderId, actor, payload }) => svc.saveReview(clubId, productId, orderId, actor, payload), key.reviews(clubId, productId),
);

export const useCancelMyOrder = () => useStoreMutation(({ order, actor }) => svc.cancelMyOrder(order, actor), ['my-orders']);
