/**
 * Firestore em memória para testes: `memoryDb({ 'clubs/c1': {...} })`.
 * Cobre o que as rotinas usam: doc, collection, collectionGroup, where, select,
 * orderBy (sem ordenar), get, set, update, bulkWriter e create (que recusa id
 * repetido com o código 6, como o real).
 */
'use strict';

const OPS = { '==': (a, b) => a === b, '>=': (a, b) => a >= b, '<': (a, b) => a < b };

function memoryDb(docs = {}) {
  const store = new Map(Object.entries(docs));
  const doc = (path) => ({
    id: path.split('/').pop(),
    path,
    collection: (name) => collection(`${path}/${name}`),
    get: async () => snap(path),
    set: async (data) => { store.set(path, data); },
    update: async (data) => { store.set(path, { ...store.get(path), ...data }); },
    create: async (data) => {
      if (store.has(path)) throw Object.assign(new Error('ALREADY_EXISTS'), { code: 6 });
      store.set(path, data);
    },
  });
  const snap = (path) => ({
    id: path.split('/').pop(), ref: doc(path), exists: store.has(path), data: () => store.get(path),
  });
  const query = (matches, filters = []) => ({
    where: (field, op, value) => query(matches, [...filters, [field, op, value]]),
    select: () => query(matches, filters),
    orderBy: () => query(matches, filters),
    limit: () => query(matches, filters),
    get: async () => ({
      docs: [...store.keys()].filter(matches).map(snap)
        .filter((s) => filters.every(([f, op, v]) => s.data()[f] != null && OPS[op](s.data()[f], v))),
    }),
  });
  const collection = (path) => ({
    ...query((p) => p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes('/')),
    doc: (id) => doc(`${path}/${id}`),
  });
  return {
    store,
    doc,
    collection,
    bulkWriter: () => ({ update: (ref, data) => ref.update(data), close: async () => {} }),
    collectionGroup: (name) => query((p) => p.split('/').at(-2) === name),
    list: (name) => [...store].filter(([p]) => p.startsWith(`${name}/`)).map(([, d]) => d),
  };
}

module.exports = { memoryDb };
