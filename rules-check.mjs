// Run with firebase emulators:exec --only firestore --project demo-squadstash "node rules-check.mjs"
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
  serverTimestamp,
  setLogLevel,
} from 'firebase/firestore';
import assert from 'node:assert/strict';
if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error('Firestore emulator required');
setLogLevel('silent');
const env = await initializeTestEnvironment({
  projectId: 'demo-squadstash',
  firestore: { rules: readFileSync('firestore.rules', 'utf8') },
});
try {
  const user = (uid) => env.authenticatedContext(uid).firestore();
  const admin = user('creator'),
    member = user('member'),
    other = user('other');
  const group = 'groups/ABCDE2345678';
  const meta = {
    name: 'Test',
    goal: 'Test',
    owner: 'creator',
    schedule: Array.from({ length: 31 }, (_, i) => 2 * i + 2),
  };
  await assertFails(setDoc(doc(member, group), meta));
  await assertFails(setDoc(doc(admin, group), { ...meta, schedule: Array(31).fill(2) }));
  await assertSucceeds(setDoc(doc(admin, group), meta));
  await assertFails(getDocs(collection(other, 'groups')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), group)));
  const people = group + '/members/';
  const join = (db, id) => setDoc(doc(db, people + id), { name: id, joined: serverTimestamp() });
  await assertFails(join(other, 'member'));
  await assertSucceeds(join(admin, 'creator'));
  await assertSucceeds(join(member, 'member'));
  await assertFails(getDocs(collection(other, group + '/members')));
  await assertFails(updateDoc(doc(member, group), { owner: 'member' }));
  await assertSucceeds(join(other, 'other'));
  const proof = group + '/proofs/member';
  const entry = group + '/entries/member_dec_24';
  function submit(db, day = 24, uid = 'member', test = true) {
    const id = uid + (test ? '_dec_' : '_jan_') + day;
    const batch = writeBatch(db);
    batch.set(doc(db, group + '/entries/' + id), {
      uid,
      day,
      test,
      status: 'pending',
      at: serverTimestamp(),
    });
    batch.set(doc(db, group + '/proofs/' + uid), { id, image: 'practice' });
    return batch.commit();
  }
  function review(db, status) {
    const batch = writeBatch(db);
    batch.update(doc(db, entry), { status, at: serverTimestamp() });
    batch.delete(doc(db, proof));
    return batch.commit();
  }
  await assertFails(submit(other, 24, 'member'));
  await assertFails(submit(member, 1, 'member', false));
  await assertSucceeds(submit(member));
  await assertFails(submit(member, 25));
  await assertFails(getDoc(doc(other, proof)));
  await assertSucceeds(getDoc(doc(admin, proof)));
  await assertFails(review(member, 'approved'));
  await assertFails(updateDoc(doc(admin, entry), { status: 'approved', at: serverTimestamp() }));
  await assertSucceeds(review(admin, 'rejected'));
  await assertSucceeds(submit(member));
  await assertSucceeds(review(admin, 'approved'));
  assert.equal((await getDoc(doc(member, proof))).exists(), false);
  await assertFails(submit(member));
  assert.equal((await getDoc(doc(other, entry))).get('status'), 'approved');
  console.log('Firestore permissions, retry, proof removal and final approval passed');
} finally {
  await env.cleanup();
}
