import {schedule, score} from './league-engine.js';

const adminUid = '9fa9U61y88eK5c6Py1vfdv4I1J32';
const config = {
  apiKey: 'AIzaSyAM9TLjkT4eDO7UEJK3dbwFHtULhnqgxjs',
  authDomain: 'wasf-league.firebaseapp.com',
  projectId: 'wasf-league',
  storageBucket: 'wasf-league.firebasestorage.app',
  messagingSenderId: '1094931732973',
  appId: '1:1094931732973:web:fd1f1173fa9b196aee6fe4',
};
const matchIds = new Set(schedule().map(match => match.id));
let services;
function connect() {
  services ??= Promise.all([
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js'),
  ]).then(([{initializeApp}, authSdk, store]) => {
    const app = initializeApp(config, 'wasf-league');
    return {authSdk, auth: authSdk.getAuth(app), store, db: store.getFirestore(app)};
  });
  return services;
}

export async function watchAdmin(onChange, onError) {
  try {
    const {authSdk, auth} = await connect();
    authSdk.onAuthStateChanged(auth, user => onChange(user?.uid === adminUid), onError);
  } catch (error) {
    onError(error);
  }
}

export async function signIn(email, password) {
  const {authSdk, auth} = await connect();
  const credential = await authSdk.signInWithEmailAndPassword(auth, email, password);
  if (credential.user.uid !== adminUid) {
    await authSdk.signOut(auth);
    throw new Error('Conta sem acesso administrativo.');
  }
}

export async function signOut() {
  const {authSdk, auth} = await connect();
  await authSdk.signOut(auth);
}

async function watchCollection(name, decode, onChange, onError) {
  try {
    const {store, db} = await connect();
    store.onSnapshot(store.collection(db, name), {includeMetadataChanges: true}, snapshot => {
      if (snapshot.metadata.hasPendingWrites) return;
      const documents = {};
      for (const document of snapshot.docs) {
        const id = Number(document.id);
        if (String(id) !== document.id) continue;
        const value = decode(id, document.data());
        if (value !== undefined) documents[id] = value;
      }
      onChange(documents, !snapshot.metadata.fromCache);
    }, onError);
  } catch (error) {
    onError(error);
  }
}

function readRounds(data) {
  const rounds = data?.rounds;
  return Array.isArray(rounds) && rounds.length <= 8 &&
    rounds.every(side => side === 0 || side === 1) ? rounds : [];
}

export function watchResults(onChange, onError) {
  return watchCollection('matches', (id, data) => matchIds.has(id) ? readRounds(data) : undefined,
    onChange, onError);
}

const imagePattern = /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/=]+$/i;
function image(value) {
  return typeof value === 'string' && value.length <= 160000 && imagePattern.test(value) ? value : '';
}

export function freshTeam(id) {
  return {
    name: 'Equipe ' + String.fromCharCode(64 + id),
    color: '#d52b42',
    logo: '',
    players: Array.from({length: 4}, (_, index) => ({
      name: 'Player ' + (index + 1), photo: '', x: 0, y: 0, scale: 100, captain: index === 1,
    })),
  };
}

function readTeam(id, data) {
  const defaults = freshTeam(id);
  const name = (value, fallback) => typeof value === 'string' ? value.slice(0, 80) : fallback;
  const position = (value, min, max, fallback) =>
    Number.isFinite(value) && value >= min && value <= max ? value : fallback;
  const players = Array.isArray(data.players) ? data.players : [];
  return {
    name: name(data.name, defaults.name),
    color: /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : defaults.color,
    logo: image(data.logo),
    players: defaults.players.map((player, index) => {
      const value = players[index] ?? {};
      return {
        name: name(value.name, player.name), photo: image(value.photo),
        x: position(value.x, -40, 40, 0), y: position(value.y, -40, 40, 0),
        scale: position(value.scale, 60, 150, 100),
        captain: typeof value.captain === 'boolean' ? value.captain : player.captain,
      };
    }),
  };
}

export function watchTeams(onChange, onError) {
  return watchCollection('teams', (id, data) => id >= 1 && id <= 7 ? {
    team: readTeam(id, data), revision: data.revision ?? null,
  } : undefined, onChange, onError);
}

async function editDocument(collection, id, update) {
  const {auth, store, db} = await connect();
  if (auth.currentUser?.uid !== adminUid) throw new Error('Entre com a conta ADM.');
  const reference = store.doc(db, collection, String(id));
  await store.runTransaction(db, async transaction => {
    const snapshot = await transaction.get(reference);
    if (auth.currentUser?.uid !== adminUid) throw new Error('Sessão ADM encerrada.');
    transaction.set(reference, update(snapshot.data()));
  });
}

export function saveRound(id, expected, side) {
  if (!matchIds.has(id)) throw new Error('Partida inválida.');
  return editDocument('matches', id, data => {
    const rounds = readRounds(data);
    if (JSON.stringify(rounds) !== JSON.stringify(expected)) {
      throw new Error('O placar mudou. Confira o resultado antes de tentar novamente.');
    }
    if (side === null) return {rounds: rounds.slice(0, -1)};
    if ((side !== 0 && side !== 1) || score(rounds).winner !== null) {
      throw new Error('Resultado inválido para esta partida.');
    }
    return {rounds: [...rounds, side]};
  });
}

export function saveTeam(id, expectedRevision, draft) {
  if (!Number.isInteger(id) || id < 1 || id > 7) throw new Error('Equipe inválida.');
  const team = readTeam(id, draft);
  const revision = crypto.randomUUID();
  return editDocument('teams', id, data => {
    if ((data?.revision ?? null) !== expectedRevision) {
      throw new Error('A equipe foi alterada em outra sessão. Reabra o editor antes de salvar.');
    }
    return {...team, revision};
  });
}
