import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
    getFirestore, collection, doc, addDoc, setDoc, updateDoc, deleteDoc,
    onSnapshot, increment, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

import { firebaseConfig } from './config.js';
import { state } from './state.js';

let db = null;
let auth = null;
export let currentUser = null;

export async function initFirebase() {
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);

    if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
    } else {
        await signInAnonymously(auth);
    }
    currentUser = auth.currentUser;
    return currentUser;
}

export const getProfilesCol = (roomCode) => collection(db, 'rooms', roomCode, 'members');
export const getLogsCol = (roomCode) => collection(db, 'rooms', roomCode, 'logs');
export const getRoomMetaDoc = (roomCode) => doc(db, 'rooms', roomCode, 'members', '_room_meta');

export function unsubscribeAll() {
    if (state.unsubProfiles) { state.unsubProfiles(); state.unsubProfiles = null; }
    if (state.unsubLogs) { state.unsubLogs(); state.unsubLogs = null; }
    if (state.unsubRoomMeta) { state.unsubRoomMeta(); state.unsubRoomMeta = null; }
}

export function subscribeToRoom(roomCode, callbacks) {
    if (!currentUser || !db) return;
    unsubscribeAll();

    state.unsubRoomMeta = onSnapshot(
        getRoomMetaDoc(roomCode),
        (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                if (data.emoji) {
                    state.roomEmoji = data.emoji;
                    localStorage.setItem('cc_room_emoji', state.roomEmoji);
                }
                state.adminId = data.adminId || null;
                state.goalTarget = Number(data.goalTarget) || 0;
                state.goalLabel = data.goalLabel || '';
            }
            callbacks.onMeta?.();
        },
        (err) => console.warn("Meta stanza non disponibile:", err)
    );

    state.unsubProfiles = onSnapshot(
        getProfilesCol(roomCode),
        (snapshot) => {
            state.profiles = snapshot.docs
                .filter(d => d.id !== '_room_meta')
                .map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) => (b.count || 0) - (a.count || 0));
            callbacks.onProfiles?.();
        },
        (err) => {
            console.error("Errore lettura profili:", err);
            callbacks.onError?.("Errore di sincronizzazione profili");
        }
    );

    state.unsubLogs = onSnapshot(
        getLogsCol(roomCode),
        (snapshot) => {
            state.logs = snapshot.docs
                .map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
            callbacks.onLogs?.();
        },
        (err) => console.error("Errore lettura log:", err)
    );
}

export async function createProfile(name, emoji) {
    const isFirstMember = state.profiles.length === 0;
    const docRef = await addDoc(getProfilesCol(state.roomCode), {
        name,
        emoji,
        count: 0,
        createdAt: serverTimestamp()
    });
    if (isFirstMember && !state.adminId) {
        await setDoc(getRoomMetaDoc(state.roomCode), {
            name: '_room_meta',
            count: 0,
            adminId: docRef.id
        }, { merge: true });
    }
    return docRef.id;
}

export async function updateProfile(profileId, name, emoji) {
    await updateDoc(doc(db, 'rooms', state.roomCode, 'members', profileId), { name, emoji });
}

export async function deleteMemberDoc(memberId) {
    await deleteDoc(doc(db, 'rooms', state.roomCode, 'members', memberId));
}

export async function setRoomMeta(payload) {
    await setDoc(getRoomMetaDoc(state.roomCode), { name: '_room_meta', count: 0, ...payload }, { merge: true });
}

export async function addIncrement(myProfile, note) {
    await updateDoc(doc(db, 'rooms', state.roomCode, 'members', state.profileId), { count: increment(1) });
    await addDoc(getLogsCol(state.roomCode), {
        memberId: state.profileId,
        memberName: myProfile.name,
        emoji: myProfile.emoji,
        note: note || '',
        timestamp: Date.now()
    });
}

export async function deleteLogAndDecrement(logId) {
    await deleteDoc(doc(db, 'rooms', state.roomCode, 'logs', logId));
    await updateDoc(doc(db, 'rooms', state.roomCode, 'members', state.profileId), { count: increment(-1) });
}

export async function addLogReaction(logId, emoji) {
    await updateDoc(doc(db, 'rooms', state.roomCode, 'logs', logId), { [`reactions.${emoji}`]: increment(1) });
}
