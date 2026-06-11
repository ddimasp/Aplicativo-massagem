let debounceTimer;

// Helper para exibir Toasts elegantes
function showToast(message) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = message;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2800);
}

// Formatar a hora
function formatarHora(isoString) {
    if (!isoString) return '--:--';
    const data = new Date(isoString);
    return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Formatar a data (dia/mês/ano)
function formatarData(isoString) {
    if (!isoString) return '--/--/----';
    const data = new Date(isoString);
    return data.toLocaleDateString('pt-BR');
}

// Obter iniciais do nome completo
function obterIniciais(nomeCompleto) {
    const partes = nomeCompleto.trim().split(' ').filter(p => p.length > 0);
    if (partes.length === 0) return '??';
    if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

// Executar a pesquisa de nomes
async function realizarPesquisa() {
    const campoPesquisa = document.getElementById('campo-pesquisa').value.trim();
    const container = document.getElementById('lista-pesquisa');
    const badgeContador = document.getElementById('badge-contador-resultados');

    if (!campoPesquisa) {
        container.innerHTML = `
            <div class="empty-state">
                ⌨️ Digite o nome da pessoa na barra acima para pesquisar.
            </div>
        `;
        badgeContador.textContent = 'Encontrados: 0';
        return;
    }

    try {
        const response = await fetch(`/nomes-usados?pesquisa=${encodeURIComponent(campoPesquisa)}`);

        if (!response.ok) {
            throw new Error('Erro ao buscar dados do servidor');
        }

        const nomesEncontrados = await response.json();
        container.innerHTML = '';
        badgeContador.textContent = `Encontrados: ${nomesEncontrados.length}`;

        if (nomesEncontrados.length > 0) {
            const colors = ['azul', 'verde', 'roxo', 'coral', 'pink'];
            nomesEncontrados.forEach((pessoa, index) => {
                const item = document.createElement('div');
                item.className = 'queue-item';

                const nomeCompleto = `${pessoa.nome} ${pessoa.sobrenome}`;
                const iniciais = obterIniciais(nomeCompleto);
                const dataAtendimento = formatarData(pessoa.dataAgendamento || pessoa.updatedAt);
                const horaAtendimento = formatarHora(pessoa.updatedAt);
                const cor = colors[index % colors.length];

                item.innerHTML = `
                    <div class="avatar ${cor}">${iniciais}</div>
                    <div class="item-info">
                        <div class="item-name">${nomeCompleto}</div>
                        <div class="item-meta">
                            <span class="tag-fila verde-tag">Atendido</span>
                            <span class="item-time">🕐 ${horaAtendimento} — 📅 ${dataAtendimento}</span>
                        </div>
                    </div>
                `;
                container.appendChild(item);
            });
        } else {
            container.innerHTML = `
                <div class="empty-state">
                    🔍 Nenhum resultado encontrado para "<strong>${campoPesquisa}</strong>".
                </div>
            `;
        }

    } catch (error) {
        console.error('Erro na busca:', error);
        showToast('Erro ao realizar pesquisa no banco de dados.');
        container.innerHTML = `
            <div class="empty-state" style="color: #A32D2D;">
                ⚠️ Falha ao conectar com o banco de dados de pesquisa.
            </div>
        `;
    }
}

// Configurar evento de pesquisa instantânea com debounce
document.addEventListener('DOMContentLoaded', () => {
    const inputPesquisa = document.getElementById('campo-pesquisa');

    if (inputPesquisa) {
        inputPesquisa.addEventListener('input', () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                realizarPesquisa();
            }, 300);
        });

        // Foca o input de pesquisa ao carregar
        inputPesquisa.focus();
    }
});