import { collection, doc } from 'firebase/firestore';
import { db } from '@/core/config/firebase';

/** Id novo que começa com o uid de quem cria, como as regras exigem (`startsWithOwnUid`). */
export const newOwnedId = (path, uid) => uid.slice(0, 8) + doc(collection(db, path)).id.slice(8);
