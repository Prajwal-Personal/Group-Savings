import {
  collection,
  doc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import {app,auth} from './firebase'
import type { Contribution, GroupData, FeedEvent, GroupMember } from '../types';
import { generateRandomDailySchedule, getJan2027DateLabel } from './gameLogic';
import { createSampleReceiptDataUrl } from './groupSync';


const db = getFirestore(app);
const root = (code: string) => doc(db, 'groups', code);
const account = (uid: string) => collection(db, 'users', uid, 'groups');
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function inviteCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => alphabet[n % 32]).join('');
}
export function indiaTime() {
  const now = new Date();
  return new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
}
export function myGroups(
  uid: string,
  show: (groups: { code: string; name: string }[]) => void,
  fail: () => void,
) {
  return onSnapshot(
    account(uid),
    async (snapshot) => {
      try {
        const groups = await Promise.all(
          snapshot.docs.map(async (d) => ({
            code: d.id,
            name: (await getDocFromServer(root(d.id))).get('name') as string,
          })),
        );
        if (auth.currentUser?.uid === uid) show(groups);
      } catch {
        fail();
      }
    },
    fail,
  );
}

export async function enter(
  uid: string,
  name: string,
  code: string,
  create?: { name: string; goal: string },
) {
  if (create) code = inviteCode();
  else code = code.replace(/[\s-]/g, '').toUpperCase();
  if (!/^[A-Z2-9]{12}$/.test(code))
    throw Error(
      'Use the new 12-character invite. Older browser-only groups need a new code from their creator.',
    );
  const group = root(code);
  const profile = doc(group, 'members', uid);
  if (!create) {
    if (!(await getDocFromServer(group)).exists())
      throw Error('Group not found. Check the code with your group admin.');
    if ((await getDocFromServer(profile)).exists()) return code;
  }
  const batch = writeBatch(db);
  if (create) batch.set(group, { ...create, owner: uid, schedule: generateRandomDailySchedule() });
  batch.set(profile, { name, joined: serverTimestamp() });
  batch.set(doc(account(uid), code), { joined: serverTimestamp() });
  await batch.commit();
  return code;
}

type Row = QueryDocumentSnapshot<DocumentData>;
const millis = (d: Row, key = 'at') => Number(d.get(key)?.toMillis() ?? 0);
const avatars = ['⚡', '🦊', '🐻', '🦉', '🐯', '🐼', '🦁', '🐙'];
const colors = ['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

// Only public group state goes into the shared listeners. Proofs have separate access rules.
export function watchGroup(
  code: string,
  uid: string,
  show: (g: GroupData, live: boolean) => void,
  fail: () => void,
) {
  const group = root(code);
  let closed = false;
  const stops: Unsubscribe[] = [];
  const rows = new Map<string, Row[]>();
  const offline = new Set<string>();
  let ownProof: DocumentData | undefined;
  const error = () => {
    if (!closed) fail();
  };
  async function connect() {
    const metadata = (await getDocFromServer(group)).data();
    if (closed) return;
    if (!metadata) return error();
    const owner = metadata.owner as string;
    const admin = owner === uid;
    function publish() {
      if (closed || rows.size < 4) return;
      const feed: (FeedEvent & { time: number })[] = [];
      function event(
        id: string,
        type: FeedEvent['type'],
        actorName: string,
        message: string,
        time: number,
      ) {
        feed.push({
          id,
          type,
          actorName,
          message,
          time,
          timestamp: new Date(time).toLocaleString('en-IN', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          }),
        });
      }
      const members: GroupMember[] = [...rows.get('members')!]
        .sort((a, b) => millis(a, 'joined') - millis(b, 'joined'))
        .map((d, i) => {
          event(
            d.id,
            'join',
            d.get('name'),
            d.id === owner ? 'created the group.' : 'joined the squad.',
            millis(d, 'joined'),
          );
          return {
            uid: d.id,
            name: d.get('name'),
            avatar: avatars[i % avatars.length],
            color: colors[i % colors.length],
            streak: 0,
            missedDay: false,
            nudgedToday: false,
            cheeredToday: false,
            shieldDays: [],
          };
        });
      if (!members.some((m) => m.uid === uid)) return;
      const name = (id: string) => members.find((m) => m.uid === id)?.name ?? 'Member';
      let shields = 2;
      for (const action of rows.get('actions')!) {
        const { kind, actor, target, day } = action.data();
        const m = members.find((m) => m.uid === target);
        if (!m) continue;
        if (kind === 'shield') {
          shields--;
          m.shieldDays!.push(day);
        } else m.lastNudgeDay = Math.max(day, m.lastNudgeDay ?? 0);
        event(
          action.id,
          kind,
          name(actor),
          (kind === 'shield' ? 'protected ' : 'nudged ') + m.name + ' for Jan ' + day + '.',
          millis(action),
        );
      }
      const contributions: Contribution[] = rows.get('entries')!.map((d) => {
        const { uid: memberUid, day, test, status } = d.data();
        const dateLabel = test ? 'Dec ' + day + ', 2026' : getJan2027DateLabel(day);
        const amount = test ? day : metadata!.schedule[day - 1];
        const memberName = name(memberUid);
        const proof = admin
          ? rows
              .get('proofs')!
              .find((p) => p.id === memberUid)
              ?.data()
          : ownProof;
        const image = status === 'pending' && proof?.id === d.id ? proof?.image : '';
        const proofScreenshot =
          image === 'practice'
            ? createSampleReceiptDataUrl(memberName, amount, dateLabel)
            : image?.startsWith('data:image/jpeg;base64,')
              ? image
              : '';
        const pending = status === 'pending';
        event(
          d.id,
          pending ? 'submit' : status === 'approved' ? 'approve' : 'reject',
          pending ? memberName : name(owner),
          (pending ? 'submitted' : status + ' ' + memberName + '’s') +
            ' ₹' +
            amount +
            ' for ' +
            dateLabel +
            '.',
          millis(d),
        );
        return {
          id: d.id,
          dayKey: test ? 'test-2026-12-' + day : 'jan-' + day,
          isTestRun: test,
          dayIndex: day,
          dateLabel,
          memberName,
          memberUid,
          amount,
          status,
          proofScreenshot,
          createdAt: new Date(millis(d)).toISOString(),
        };
      });
      show(
        {
          code,
          name: metadata!.name,
          goalName: metadata!.goal,
          goalPreset: 'goa',
          adminUid: owner,
          dailySchedule: metadata!.schedule,
          groupStreak: 0,
          shieldsRemaining: shields,
          maxShields: 2,
          members,
          contributions,
          feed: feed.sort((a, b) => b.time - a.time).slice(0, 25),
        },
        offline.size === 0,
      );
    }
    for (const key of ['members', 'actions', 'entries', 'proofs']) {
      const update = (data: Row[], cache: boolean) => {
        rows.set(key, data);
        if (cache) offline.add(key);
        else offline.delete(key);
        publish();
      };
      if (key === 'proofs' && !admin) {
        stops.push(
          onSnapshot(
            doc(group, key, uid),
            { includeMetadataChanges: true },
            (snap) => {
              if (snap.metadata.hasPendingWrites) return;
              ownProof = snap.data();
              update([], snap.metadata.fromCache);
            },
            error,
          ),
        );
      } else
        stops.push(
          onSnapshot(
            collection(group, key),
            { includeMetadataChanges: true },
            (snap) => {
              if (snap.metadata.hasPendingWrites) return;
              update(snap.docs, snap.metadata.fromCache);
            },
            error,
          ),
        );
    }
  }
  connect().catch(error);
  return () => {
    closed = true;
    stops.forEach((stop) => stop());
  };
}

export async function submitProof(code: string, uid: string, day: number, test: boolean, proof: string) {
  const group = root(code);
  const id = uid + (test ? '_dec_' : '_jan_') + day;
  const image = test && proof.startsWith('data:image/svg') ? 'practice' : proof;
  const batch = writeBatch(db);
  batch.set(doc(group, 'entries', id), { uid, day, test, status: 'pending', at: serverTimestamp() });
  batch.set(doc(group, 'proofs', uid), { id, image });
  await batch.commit();
}
export async function decide(code: string, item: Contribution, approve: boolean) {
  const group = root(code);
  const entry = doc(group, 'entries', item.id);
  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(entry);
    if (
      current.get('status') !== 'pending' ||
      new Date(current.get('at').toMillis()).toISOString() !== item.createdAt
    )
      throw Error('Review changed');
    transaction.update(entry, { status: approve ? 'approved' : 'rejected', at: serverTimestamp() });
    transaction.delete(doc(group, 'proofs', item.memberUid));
  });
}
export function reactToMember(
  g: GroupData,
  actor: string,
  target: string,
  kind: 'nudge' | 'shield',
  day: number,
) {
  const id = kind === 'shield' ? 'shield' + g.shieldsRemaining : 'nudge_' + target + '_' + day;
  return setDoc(doc(root(g.code), 'actions', id), { kind, actor, target, day, at: serverTimestamp() });
}
