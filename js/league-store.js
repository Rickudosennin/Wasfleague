import {addLineup, readLineups} from './player-results.js?v=2';
import {schedule, score, teams} from './league-engine.js';
import {playoffAction, playoffBracket, qualifyingSeeds} from './playoff-engine.js';

const adminUid = '9fa9U61y88eK5c6Py1vfdv4I1J32';
const config = {
  apiKey: 'AIzaSyAM9TljkT4eDO7UEJK3dbwFHtULhnqgxjs',
  authDomain: 'wasf-league.firebaseapp.com',
  projectId: 'wasf-league',
  storageBucket: 'wasf-league.firebasestorage.app',
  messagingSenderId: '1094931732973',
  appId: '1:1094931732973:web:fd1f1173fa9b196aee6fe4',
};
export function watchPlayerResults(onChange, onError) {
  return watchCollection('matches', (id, data) => {
    if (!matchIds.has(id)) return;
    const rounds = readRegularRounds(id, data);
    return {rounds, lineups: readLineups(data, rounds)};
  }, onChange, onError);
}

export function watchPlayoffPlayerResults(onChange, onError) {
  return watchMatchDocument('playoffs', data => {
    const {seeds, rounds, revision} = readPlayoffs(data);
    return {seeds, rounds, revision, lineups: rounds.map((sets, index) => readLineups(data?.['stage' + index], sets))};
  }, onChange, onError);
}

const teamIds = new Set(teams.map(team => team.id));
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

function readRounds(data, limit = 8) {
  const rounds = data?.rounds;
  return Array.isArray(rounds) && rounds.length <= limit &&
    rounds.every(side => side === 0 || side === 1) ? rounds : [];
}

// Os placares no Firestore mantêm a ordem original das equipes de cada ID.
const reversedFixtures = new Set([1, 3, 4, 5, 8, 9, 10, 12, 14, 16, 21]);

// Confrontos com mando invertido no calendário de nove equipes.
const changedHomeIds = new Set([3,5,7,9,10,11,15,16,17,21,24,26,28,30,31,32,36,37,38,42,44,47,49,51,54,56]);

function regularRoundSides(id, rounds) {
  const turnId = id > 21 ? id - 21 : id;
  const reversed = id <= 42 && reversedFixtures.has(turnId);
  return reversed !== changedHomeIds.has(id) ? rounds.map(side => 1 - side) : rounds;
}

function readRegularRounds(id, data) {
  return regularRoundSides(id, readRounds(data));
}

export function watchResults(onChange, onError) {
  return watchCollection('matches', (id, data) => matchIds.has(id) ? readRegularRounds(id, data) : undefined,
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
    links: Object.fromEntries(casterNetworks.map(key => [key, ''])),
    reserves: [],
    players: Array.from({length: 4}, (_, index) => ({
      name: 'Player ' + (index + 1), photo: '', tekkenId: '', x: 0, y: 0, scale: 100, captain: index === 1, viceCaptain: false,
      links: Object.fromEntries(casterNetworks.map(key => [key, ''])),
    })),
  };
}

function readTeam(id, data) {
  const defaults = freshTeam(id);
  const name = (value, fallback) => typeof value === 'string' ? value.slice(0, 80) : fallback;
  const position = (value, min, max, fallback) =>
    Number.isFinite(value) && value >= min && value <= max ? value : fallback;
  const players = Array.isArray(data.players) ? data.players : [];
  const reserves = (Array.isArray(data.reserves) ? data.reserves : []).slice(0, 6)
    .map(value => ({name: name(value?.name, '').trim(), role: name(value?.role, '').trim().slice(0, 40) || 'Reserva'}))
    .filter(value => value.name);
  return {
    name: name(data.name, defaults.name),
    color: /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : defaults.color,
    logo: image(data.logo),
    links: Object.fromEntries(casterNetworks.map(key => [key, readLink(data.links?.[key])])),
    reserves,
    players: defaults.players.map((player, index) => {
      const value = players[index] ?? {};
      return {
        name: name(value.name, player.name), photo: image(value.photo),
        tekkenId: typeof value.tekkenId === 'string' && /^[A-Za-z0-9]{1,20}$/.test(value.tekkenId.trim()) ? value.tekkenId.trim() : '',
        x: position(value.x, -40, 40, 0), y: position(value.y, -40, 40, 0),
        scale: position(value.scale, 60, 150, 100),
        captain: typeof value.captain === 'boolean' ? value.captain : player.captain,
        viceCaptain: value.viceCaptain === true && !(typeof value.captain === 'boolean' ? value.captain : player.captain),
        links: Object.fromEntries(casterNetworks.map(key => [key, readLink(value.links?.[key])])),
      };
    }),
  };
}

export function watchTeams(onChange, onError) {
  return watchCollection('teams', (id, data) => teamIds.has(id) ? {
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
    const value = await update(snapshot.data(), transaction, store, db);
    if (auth.currentUser?.uid !== adminUid) throw new Error('Sessão ADM encerrada.');
    transaction.set(reference, value);
  });
}

function setResults(rounds, lineups) {
  return lineups.some(Boolean) ? {rounds, lineups} : {rounds};
}

export function saveRound(id, expected, side, lineup) {
  if (!matchIds.has(id)) throw new Error('Partida inválida.');
  return editDocument('matches', id, async (data, transaction, store, db) => {
    const playoffs = await transaction.get(store.doc(db, 'matches', 'playoffs'));
    if (readPlayoffs(playoffs.data()).seeds.length) {
      throw new Error('Desfaça os resultados dos playoffs antes de alterar a fase regular.');
    }
    const rounds = readRegularRounds(id, data);
    if (JSON.stringify(rounds) !== JSON.stringify(expected)) {
      throw new Error('O placar mudou. Confira o resultado antes de tentar novamente.');
    }
    if (side === null) return setResults(regularRoundSides(id, rounds.slice(0, -1)),
      addLineup(data, rounds, side));
    if ((side !== 0 && side !== 1) || score(rounds).winner !== null) {
      throw new Error('Resultado inválido para esta partida.');
    }
    return setResults(regularRoundSides(id, [...rounds, side]),
      addLineup(data, rounds, side, lineup, side, Number(score(rounds).next.slice(-1))));
  });
}

export function saveTeam(id, expectedRevision, draft) {
  if (!teamIds.has(id)) throw new Error('Equipe inválida.');
  const team = readTeam(id, draft);
  const revision = crypto.randomUUID();
  return editDocument('teams', id, data => {
    if ((data?.revision ?? null) !== expectedRevision) {
      throw new Error('A equipe foi alterada em outra sessão. Reabra o editor antes de salvar.');
    }
    return {...team, revision};
  });
}


function readPlayoffs(data) {
  const ids = data?.seeds;
  const seeds = Array.isArray(ids) && ids.length === 4 && new Set(ids).size === 4 &&
    ids.every(id => teamIds.has(id)) ? ids : [];
  const rounds = [0, 1, 2].map(index => seeds.length ? readRounds(data?.['stage' + index], 11) : []);
  return {seeds, rounds, revision: data?.revision ?? null};
}

async function watchMatchDocument(id, decode, onChange, onError) {
  try {
    const {store, db} = await connect();
    const reference = store.doc(db, 'matches', id);
    store.onSnapshot(reference, {includeMetadataChanges: true}, snapshot => {
      if (snapshot.metadata.hasPendingWrites) return;
      onChange(decode(snapshot.data()), !snapshot.metadata.fromCache);
    }, onError);
  } catch (error) {
    onError(error);
  }
}

export function watchPlayoffs(onChange, onError) {
  return watchMatchDocument('playoffs', readPlayoffs, onChange, onError);
}

function broadcastMatch(value) {
  if (typeof value !== 'string') return null;
  return /^(?:playoff-[0-2]|[1-9]\d?)$/.test(value) &&
    (value.startsWith('playoff-') || matchIds.has(Number(value))) ? value : null;
}

export function watchBroadcastMatch(onChange, onError) {
  return watchMatchDocument('obs', data => broadcastMatch(data?.match), onChange, onError);
}

export function saveBroadcastMatch(value) {
  const match = broadcastMatch(value);
  if (!match) throw new Error('Confronto inválido.');
  return editDocument('matches', 'obs', data => ({...data, match}));
}

export function savePlayoffRound(index, expectedRevision, expectedSeeds, side, lineup) {
  return editDocument('matches', 'playoffs', async (data, transaction, store, db) => {
    const state = readPlayoffs(data);
    if (state.revision !== expectedRevision) {
      throw new Error('A chave mudou. Confira os confrontos antes de tentar novamente.');
    }
    let seeds = state.seeds;
    if (!seeds.length) {
      const snapshots = await Promise.all(schedule().map(async match => {
        const snapshot = await transaction.get(store.doc(db, 'matches', String(match.id)));
        return [match.id, readRegularRounds(match.id, snapshot.data())];
      }));
      seeds = qualifyingSeeds(Object.fromEntries(snapshots));
    }
    if (seeds.join() !== expectedSeeds.join()) {
      throw new Error('A classificação mudou. Confira os classificados.');
    }
    const bracket = playoffBracket(seeds, state.rounds);
    const stage = bracket[index];
    state.rounds[index] = playoffAction(bracket, index, side);
    const stageData = state.rounds.map((rounds, stageIndex) => {
      const previous = data?.['stage' + stageIndex];
      if (index !== stageIndex) return setResults(rounds, readLineups(previous, rounds));
      const winner = rounds.at(-1);
      return setResults(rounds, addLineup(previous, stage.results, side, lineup, winner,
        Number(stage.state.next?.slice(-1))));
    });
    return {
      seeds: state.rounds.some(rounds => rounds.length) ? seeds : [],
      revision: crypto.randomUUID(),
      stage0: stageData[0],
      stage1: stageData[1],
      stage2: stageData[2],
    };
  });
}

const casterSlots = 3;
const casterNetworks = ['twitch', 'youtube', 'instagram', 'tiktok', 'x'];
function readLink(value) {
  if (typeof value !== 'string' || value.length > 200) return '';
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

export function freshCasters() {
  return Array.from({length: casterSlots}, () => ({
    name: '', photo: '', links: Object.fromEntries(casterNetworks.map(key => [key, ''])),
  }));
}

function readCasters(data) {
  const list = Array.isArray(data?.casters) ? data.casters : [];
  return {
    casters: freshCasters().map((caster, index) => {
      const value = list[index] ?? {};
      return {
        name: typeof value.name === 'string' ? value.name.trim().slice(0, 80) : '',
        photo: image(value.photo),
        links: Object.fromEntries(casterNetworks.map(key => [key, readLink(value.links?.[key])])),
      };
    }),
    revision: data?.revision ?? null,
  };
}

export function watchCasters(onChange, onError) {
  return watchMatchDocument('casters', readCasters, onChange, onError);
}

export function saveCasters(expectedRevision, draft) {
  const {casters} = readCasters({casters: draft});
  return editDocument('matches', 'casters', data => {
    if ((data?.revision ?? null) !== expectedRevision) {
      throw new Error('Os casters foram alterados em outra sessão. Recarregue antes de salvar.');
    }
    return {casters, revision: crypto.randomUUID()};
  });
}

function casterSettings(value) {
  return {
    profiles: [0, 1, 2].map(index => typeof value?.profiles?.[index] === 'string' ? value.profiles[index].trim().replace(/^@+/, '').slice(0, 40) : ''),
    cameraPayload: typeof value?.cameraPayload === 'string' ? value.cameraPayload.slice(0, 16000) : '',
    count: value?.count === 2 ? 2 : 3,
    names: [0, 1, 2].map(index => typeof value?.names?.[index] === 'string' ? value.names[index].trim().slice(0, 60) : ''),
  };
}

export function watchBroadcastCasters(onChange, onError) {
  return watchMatchDocument('obs', data => data?.casters ? casterSettings(data.casters) : null, onChange, onError);
}

export function saveBroadcastCasters(value) {
  const casters = casterSettings(value);
  return editDocument('matches', 'obs', data => ({...data, casters}));
}

export function watchPublicVisibility(onChange,onError){return watchMatchDocument('public-visibility',data=>data?.open===true,onChange,onError);}
export function savePublicVisibility(open){return editDocument('matches','public-visibility',()=>({open:open===true}));}

const publicPageKeys=["index","teams","casters","standings","schedule","playoffs","player","rules"];
function readPublicPages(data){return Object.fromEntries(publicPageKeys.map(k=>[k,typeof data?.pages?.[k]==='boolean'?data.pages[k]:k==='rules'||data?.open===true]));}
export function watchPublicPages(onChange,onError){return watchMatchDocument('public-visibility',readPublicPages,onChange,onError);}
export function savePublicPages(pages){return editDocument('matches','public-visibility',()=>({pages:readPublicPages({pages})}));}
