import {schedule, score} from './league-engine.js';
import {watchAdmin, watchResults, signIn, signOut, saveRound} from './league-store.js';

const get = id => document.getElementById(id);
const form = get('login');
const match = get('match');
const status = get('status');
let authorized = false;
let ready = false;
let busy = false;
let results = {};

for (const game of schedule()) {
  match.add(new Option(game.date + ' · Equipe ' + game.home + ' × Equipe ' + game.away, game.id));
}

function render() {
  const rounds = results[match.value] ?? [];
  const state = score(rounds);
  get('score').textContent = state.points.join(' × ') + ' — ' + (state.next ?? 'Encerrado');
  const locked = !authorized || !ready || busy;
  get('home').disabled = get('away').disabled = locked || state.winner !== null;
  get('undo').disabled = locked || rounds.length === 0;
}

watchAdmin(isAdmin => {
  authorized = isAdmin;
  form.hidden = isAdmin;
  get('panel').hidden = !isAdmin;
  form.querySelector('button').disabled = false;
  render();
}, () => { status.textContent = 'Autenticação indisponível.'; });

watchResults((documents, connected) => {
  results = documents;
  ready = connected;
  render();
}, () => {
  ready = false;
  status.textContent = 'Não foi possível carregar os placares.';
  render();
});

form.onsubmit = async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  status.textContent = '';
  try {
    await signIn(form.elements.email.value, form.elements.password.value);
  } catch {
    status.textContent = 'Falha no acesso ADM. Confira a conta e a senha.';
  } finally {
    form.elements.password.value = '';
    button.disabled = false;
  }
};

get('logout').onclick = async () => {
  try {
    await signOut();
    status.textContent = '';
  } catch {
    status.textContent = 'Não foi possível encerrar a sessão.';
  }
};

async function record(side) {
  if (!authorized || !ready || busy) return;
  busy = true;
  status.textContent = 'Salvando…';
  render();
  try {
    await saveRound(Number(match.value), results[match.value] ?? [], side);
    status.textContent = 'Placar publicado.';
  } catch (error) {
    status.textContent = error.code ? 'Não foi possível publicar o placar.' : error.message;
  } finally {
    busy = false;
    render();
  }
}

match.onchange = render;
get('home').onclick = () => record(0);
get('away').onclick = () => record(1);
get('undo').onclick = () => record(null);
render();
