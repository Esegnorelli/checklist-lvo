import { ehUuid, formatarDataHoraBRT, resumoOperacao } from './lvo.js';

const CHAVE = 'lvo:admin';
const $ = (id) => document.getElementById(id);

let itens = [];

function mostrarErro(mensagem) {
  $('erro').textContent = mensagem;
}

function faturamento(operacao) {
  const item = resumoOperacao(operacao || {}).find((linha) => linha.id === 'fatUltimo');
  return item ? item.valor : '—';
}

function nota(valor) {
  return Number.isInteger(valor) ? String(valor) : '—';
}

function renderLista() {
  const filtro = $('filtro').value.toLocaleLowerCase('pt-BR');
  const visiveis = itens.filter((item) => {
    const nome = typeof item.restaurante === 'string' ? item.restaurante : '';
    if (!filtro) return true;
    return nome.toLocaleLowerCase('pt-BR').includes(filtro);
  });

  const corpo = $('lista');
  corpo.replaceChildren();
  $('vazio').hidden = visiveis.length > 0;

  for (const item of visiveis) {
    const tr = document.createElement('tr');
    const celulas = [
      ['Data/hora', formatarDataHoraBRT(item.created_at) || '—'],
      ['Restaurante', item.restaurante ? item.restaurante : '—'],
      ['Faturamento do último mês', faturamento(item.operacao)],
      ['L', nota(item.notas?.L)],
      ['V', nota(item.notas?.V)],
      ['O', nota(item.notas?.O)],
    ];
    for (const [rotulo, texto] of celulas) {
      const td = document.createElement('td');
      td.dataset.rotulo = rotulo;
      td.textContent = texto;
      tr.append(td);
    }
    const tdLink = document.createElement('td');
    tdLink.dataset.rotulo = 'Resultado';
    if (ehUuid(item.id)) {
      const a = document.createElement('a');
      a.href = `/?r=${item.id.toLowerCase()}`;
      a.textContent = 'Abrir';
      tdLink.append(a);
    } else {
      tdLink.textContent = '—';
    }
    tr.append(tdLink);
    corpo.append(tr);
  }
}

async function consultar(senha) {
  const res = await fetch('/api/admin/diagnosticos', {
    headers: { Authorization: `Bearer ${senha}` },
  });
  if (res.status === 401) return { ok: false, status: 401 };
  if (!res.ok) return { ok: false, status: res.status };
  const dados = await res.json();
  return { ok: true, itens: Array.isArray(dados.itens) ? dados.itens : [] };
}

function abrirPainel() {
  $('form-senha').hidden = true;
  $('painel').hidden = false;
  renderLista();
}

function pedirSenha() {
  sessionStorage.removeItem(CHAVE);
  itens = [];
  $('painel').hidden = true;
  $('form-senha').hidden = false;
  $('lista').replaceChildren();
  $('senha').value = '';
}

$('form-senha').addEventListener('submit', async (e) => {
  e.preventDefault();
  const senha = $('senha').value;
  mostrarErro('');
  try {
    sessionStorage.setItem(CHAVE, senha);
    const resultado = await consultar(senha);
    if (!resultado.ok) {
      pedirSenha();
      mostrarErro(resultado.status === 401 ? 'Senha incorreta.' : 'Não foi possível carregar o histórico.');
      return;
    }
    itens = resultado.itens;
    abrirPainel();
  } catch {
    mostrarErro('Não foi possível carregar o histórico.');
  }
});

$('filtro').addEventListener('input', renderLista);

$('btn-sair').addEventListener('click', () => {
  pedirSenha();
  mostrarErro('');
});

const salva = sessionStorage.getItem(CHAVE);
if (salva) {
  consultar(salva).then((resultado) => {
    if (!resultado.ok) {
      pedirSenha();
      if (resultado.status === 401) mostrarErro('Senha incorreta.');
      return;
    }
    itens = resultado.itens;
    abrirPainel();
  }).catch(() => {
    pedirSenha();
    mostrarErro('Não foi possível carregar o histórico.');
  });
}
