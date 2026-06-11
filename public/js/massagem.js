// ─────────────────────────────────────────────
//  Lógica original mantida + visual novo
// ─────────────────────────────────────────────

let nomes = [];
let nomesUsados = new Set();
let historico = [];
let historicoAberto = true;

const COLORS = ['azul', 'verde', 'roxo', 'coral', 'pink'];
let colorMap = {};
let colorIdx = 0;

// ── Utilitários ──────────────────────────────

function getInitials(name) {
  return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function getColor(id) {
  if (!colorMap[id]) colorMap[id] = COLORS[colorIdx++ % COLORS.length];
  return colorMap[id];
}

function getHora() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function getDataHora() {
  const now = new Date();
  return {
    hora: now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    data: now.toLocaleDateString('pt-BR')
  };
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

function showMsg(id, texto) {
  const el = document.getElementById(id);
  el.textContent = texto;
  el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 3000);
}

// ── Stats ────────────────────────────────────

function updateStats() {
  const aguardando = nomes.filter(p => !p.status).length;
  const atendidos = historico.length;
  document.getElementById('stat-aguardando').textContent = aguardando;
  document.getElementById('stat-atendidos').textContent = atendidos;
  const pct = Math.min(100, Math.round((atendidos / 15) * 100));
  document.getElementById('prog-atendidos').style.width = pct + '%';
  document.getElementById('badge-fila').textContent =
    `Fila: ${aguardando} | Vagas hoje: ${atendidos}/15`;
}

// ── Renderiza fila visual ────────────────────

function renderQueue(lista) {
  const el = document.getElementById('queueList');
  const dados = lista !== undefined ? lista : nomes;

  const aguardando = dados.filter(p => !p.status);

  if (!aguardando.length) {
    el.innerHTML = `<div class="empty-state">😶 Nenhuma pessoa na fila.</div>`;
    updateStats();
    return;
  }

  let posCount = 0;

  el.innerHTML = aguardando.map(p => {
    const cor = getColor(p.id);
    const terminado = p.status === true;
    const pos = !terminado ? ++posCount : null;
    const posLabel = terminado ? 'Finalizado' : `${pos}º da fila`;
    const tagClass = terminado ? 'cinza' : '';
    const itemClass = terminado ? 'terminado' : '';

    return `
      <div class="queue-item ${itemClass}" id="item-${p.id}">
        <div class="avatar ${cor}">${getInitials(p.nomeCompleto)}</div>
        <div class="item-info">
          <div class="item-name">${p.nomeCompleto}</div>
          <div class="item-meta">
            <span class="tag-fila ${tagClass}">${posLabel}</span>
          </div>
        </div>
        <div class="item-actions">
          ${!terminado ? `<button class="btn-terminar" onclick="marcarNomeVisual(${p.id})">✔ Terminar</button>` : ''}
          <button class="btn-excluir" onclick="excluirNomeVisual(${p.id})">🗑 Excluir</button>
        </div>
      </div>`;
  }).join('');

  updateStats();
}

function filtrarFila() {
  const filtro = document.getElementById('filterInput').value.toLowerCase();
  renderQueue(nomes.filter(p => p.nomeCompleto.toLowerCase().includes(filtro)));
}

// ── Histórico ────────────────────────────────

function renderHistorico() {
  const el = document.getElementById('historicoList');
  document.getElementById('badge-historico').textContent = historico.length;

  if (!historico.length) {
    el.innerHTML = `<div class="empty-state">Ninguém foi atendido ainda hoje.</div>`;
    return;
  }

  el.innerHTML = historico.map((p, i) => `
    <div class="historico-item">
      <div class="avatar ${getColor(p.id)}">${getInitials(p.nomeCompleto)}</div>
      <div class="item-info">
        <div class="item-name">${p.nomeCompleto}</div>
        <div class="item-meta">
          <span class="tag-fila verde-tag">Atendido</span>
          <span class="item-time">🕐 ${p.horaAtendimento} — 📅 ${p.dataAtendimento}</span>
        </div>
      </div>
      <div class="historico-num">#${historico.length - i}</div>
    </div>
  `).join('');
}

function toggleHistorico() {
  historicoAberto = !historicoAberto;
  document.getElementById('historicoList').style.display = historicoAberto ? 'flex' : 'none';
  document.getElementById('chevron-historico').textContent = historicoAberto ? '▲' : '▼';
}

// ── Lógica original (carregar / adicionar / etc.) ──

function carregarNomes() {
  fetch('/nomes')
    .then(r => r.json())
    .then(data => {
      // Mantém os horários de chegada já registrados
      const chegadas = {};
      nomes.forEach(n => { chegadas[n.id] = n._chegada; });

      nomes = data.map(pessoa => ({
        id: pessoa.id,
        nomeCompleto: `${pessoa.nome} ${pessoa.sobrenome}`,
        status: pessoa.status,
        _chegada: chegadas[pessoa.id] || getHora(),
      }));

      renderQueue();

      // Botão reiniciar — lógica original
      const todosTrue = nomes.every(p => p.status === true);
      document.getElementById('reiniciar').style.display = todosTrue ? 'inline-flex' : 'none';
    })
    .catch(() => {
      document.getElementById('queueList').innerHTML =
        `<div class="empty-state">⚠️ Erro ao conectar ao servidor.</div>`;
    });
}

function adicionarNome() {
  const input = document.getElementById('novo-nome');
  const novoNome = input.value.trim();
  if (!novoNome) return;

  const [nome, ...resto] = novoNome.split(' ');
  const sobrenome = resto.join(' ');
  const nomeCompleto = `${nome} ${sobrenome}`;

  if (nomes.some(p => p.nomeCompleto === nomeCompleto)) {
    showMsg('mensagem-exclusao', 'Este nome já foi adicionado!');
    input.value = '';
    return;
  }

  fetch('/nomes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome, sobrenome }),
  })
    .then(r => {
      if (!r.ok) return r.json().then(e => { throw new Error(e.mensagem); });
      return r.json();
    })
    .then(novaPessoa => {
      nomes.push({
        id: novaPessoa.id,
        nomeCompleto,
        status: false,
        _chegada: getHora(),
      });
      input.value = '';
      renderQueue();
      showMsg('mensagem-sucesso', 'Nome inserido com sucesso!');
      showToast(`${nomeCompleto} adicionado(a) à fila.`);
    })
    .catch(err => showMsg('mensagem-exclusao', err.message || 'Erro ao adicionar!'));
}

// Wrapper visual para marcarNome original
function marcarNomeVisual(id) {
  const itemEl = document.getElementById(`item-${id}`);
  fetch(`/nomes/${id}/terminar`, { method: 'PUT' })
    .then(() => {
      if (itemEl) {
        itemEl.classList.add('fade-out');
      }
      setTimeout(() => {
        const pessoa = nomes.find(n => n.id === id);
        if (pessoa) {
          pessoa.status = true;
          const { hora, data } = getDataHora();
          historico.unshift({ ...pessoa, horaAtendimento: hora, dataAtendimento: data });
        }
        renderQueue();
        renderHistorico();
        showToast('Atendimento finalizado.');

        // Verifica reiniciar
        const todosTrue = nomes.every(p => p.status === true);
        document.getElementById('reiniciar').style.display = todosTrue ? 'inline-flex' : 'none';
      }, 400);
    })
    .catch(() => showToast('Erro ao finalizar atendimento.'));
}

// Wrapper visual para excluirNome original
function excluirNomeVisual(id) {
  const itemEl = document.getElementById(`item-${id}`);
  fetch(`/nomes/${id}`, { method: 'DELETE' })
    .then(() => {
      if (itemEl) {
        itemEl.classList.add('fade-out');
      }
      setTimeout(() => {
        nomes = nomes.filter(n => n.id !== id);
        renderQueue();
        showMsg('mensagem-apaga', 'Nome excluído com sucesso!');
        showToast('Pessoa removida da fila.');
      }, 400);
    })
    .catch(() => showMsg('mensagem-apaga', 'Erro ao excluir!'));
}

function reiniciar() {
  fetch('/nomes/reiniciar', { method: 'PUT' })
    .then(() => {
      historico = [];
      colorMap = {};
      colorIdx = 0;
      carregarNomes();
      renderHistorico();
      showToast('Lista reiniciada.');
    })
    .catch(() => showToast('Erro ao reiniciar.'));
}

function getColorHex(corName) {
  const hexMap = {
    azul: '#1549C8',
    verde: '#0F6E56',
    roxo: '#534AB7',
    coral: '#993C1D',
    pink: '#993556'
  };
  return hexMap[corName] || '#1549C8';
}

// Exportar — geração de PDF "Lista da Massagem"
function exportarParaPDF() {
  try {
    // Verifica se a biblioteca html2pdf foi carregada
    if (typeof html2pdf === 'undefined') {
      showToast('Erro: biblioteca de PDF não carregada. Recarregue a página.');
      console.error('html2pdf não está definido. O CDN pode estar inacessível.');
      return;
    }

    const nomesAtivos = nomes.filter(p => !p.status);

    if (nomesAtivos.length === 0) {
      showToast('Nenhum colaborador na fila para exportar!');
      return;
    }

    const now = new Date();
    const dia = String(now.getDate()).padStart(2, '0');
    const mes = String(now.getMonth() + 1).padStart(2, '0');
    const ano = now.getFullYear();
    const dataFormatada = `${dia}-${mes}-${ano}`;
    const dataHoje = `${dia}/${mes}/${ano}`;

    const totalFila = nomesAtivos.length;

    // Resolve o caminho absoluto da logo para evitar falhas no html2canvas
    const logoUrl = new URL('img/logo-transparente.png', window.location.href).href;

    const usuariosHtml = nomesAtivos.map(p => {
      const corName = getColor(p.id);
      const corHex = getColorHex(corName);
      const iniciais = getInitials(p.nomeCompleto);
      return `
        <div style="background: #fff; border: 0.5px solid rgba(0,0,0,0.08); border-radius: 6px; padding: 5px 10px; display: flex; align-items: center; gap: 8px; margin-bottom: 4px; box-shadow: 0 1px 2px rgba(0,0,0,0.01); min-height: 42px; box-sizing: border-box; width: 100%;">
          <div style="width: 30px; height: 30px; border-radius: 50%; color: white; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 600; flex-shrink: 0; background: ${corHex};">${iniciais}</div>
          <div style="flex: 1; min-width: 0; display: flex; align-items: center; justify-content: space-between;">
            <div style="flex: 1; min-width: 0; margin-right: 12px;">
              <div style="font-size: 12px; font-weight: 600; color: #1a1a2e; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.nomeCompleto}</div>
            </div>
            <div style="display: flex; gap: 15px; font-size: 10px; color: #444; flex-shrink: 0; align-items: flex-end;">
              <div style="display: flex; align-items: flex-end;">Setor: <span style="display: inline-block; border-bottom: 0.5px solid #888; width: 110px; height: 12px; margin-left: 4px;"></span></div>
              <div style="display: flex; align-items: flex-end;">Assinatura: <span style="display: inline-block; border-bottom: 0.5px solid #888; width: 150px; height: 12px; margin-left: 4px;"></span></div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Gera a string HTML completa para o PDF
    // O html2pdf.js consegue processar strings de HTML diretamente.
    // Ela será renderizada num container temporário criado pela própria biblioteca e depois limpo,
    // garantindo que não apareça na tela do usuário.
    const htmlString = `
      <div style="width: 794px; padding: 40px 50px; background: #EEF2F8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; box-sizing: border-box; min-height: 1123px;">
        <!-- Navbar -->
        <div style="background: #ffffff; border-bottom: 0.5px solid rgba(0,0,0,0.08); padding: 8px 16px; display: flex; align-items: center; justify-content: space-between; border-radius: 10px; box-shadow: 0 1px 4px rgba(0,0,0,0.04); margin-bottom: 12px; box-sizing: border-box; width: 100%;">
          <div>
            <img src="${logoUrl}" alt="Locmed Hospitalar" style="height: 38px; object-fit: contain;">
          </div>
          <div style="font-size: 12px; font-weight: 600; color: #1A2E6C;">Locmed Hospitalar</div>
        </div>

        <!-- Hero -->
        <div style="text-align: center; margin-bottom: 12px;">
          <h1 style="font-size: 20px; font-weight: 700; color: #1A2E6C; margin-bottom: 2px;">🌿 Lista da Massagem</h1>
          <p style="font-size: 11px; color: #888; margin: 0;">Atendimentos do dia: ${dataHoje}</p>
        </div>

        <!-- Lista -->
        <div style="background: #fff; border-radius: 12px; border: 0.5px solid rgba(0,0,0,0.08); padding: 12px 16px; box-shadow: 0 1px 4px rgba(0,0,0,0.03); box-sizing: border-box; width: 100%; display: flex; flex-direction: column;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; border-bottom: 1px solid #f0f0f0; padding-bottom: 6px;">
            <div style="font-size: 14px; font-weight: 600; color: #1A2E6C; display: flex; align-items: center; gap: 6px;">📋 Fila de Atendimento</div>
            <span style="background: #1549C8; color: white; font-size: 11px; font-weight: 500; padding: 2px 10px; border-radius: 15px;">Total: ${totalFila}</span>
          </div>

          <div style="display: flex; flex-direction: column; gap: 4px; width: 100%;">
            ${usuariosHtml}
          </div>
        </div>
      </div>
    `;

    showToast('Gerando PDF...');

    // Aguarda 300ms antes de disparar o html2pdf para dar tempo do navegador processar as strings
    setTimeout(() => {
      const nomeArquivo = `lista_da_massagem_${dataFormatada}.pdf`;
      const opt = {
        margin: 0,
        filename: nomeArquivo,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          logging: false,
          scrollX: 0,
          scrollY: 0,
          windowWidth: 794,
          windowHeight: 1123
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

const tempDiv = document.createElement('div');
      tempDiv.style.display = 'none';
      tempDiv.innerHTML = htmlString;
      document.body.appendChild(tempDiv);
      html2pdf().set(opt).from(tempDiv).save(nomeArquivo)
        .then(() => {
          showToast('PDF exportado com sucesso!');
        })
        .catch((err) => {
          console.error('Erro ao gerar PDF:', err);
          showToast('Erro ao exportar PDF!');
        })
        .finally(() => {
          document.body.removeChild(tempDiv);
        });
    }, 300);
  } catch (err) {
    console.error('Erro inesperado ao exportar:', err);
    showToast('Erro inesperado ao exportar PDF!');
  }
}

// ── Eventos ──────────────────────────────────

document.getElementById('adicionar-nome').addEventListener('click', adicionarNome);
document.getElementById('gerar-nomes').addEventListener('click', carregarNomes);
document.getElementById('reiniciar').addEventListener('click', reiniciar);
document.getElementById('exportar-nomes').addEventListener('click', exportarParaPDF);
document.getElementById('novo-nome').addEventListener('keydown', e => {
  if (e.key === 'Enter') adicionarNome();
});

carregarNomes();
