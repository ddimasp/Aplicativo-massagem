require('dotenv').config();

const express = require('express');
const bodyParser = require('body-parser');
const { Sequelize, DataTypes } = require('sequelize');
const path = require('path');

function getLocalDateStr(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

const app = express();
app.use(bodyParser.json());

const DB_DIALECT = process.env.DB_DIALECT || 'mysql';
const DB_NAME = process.env.DB_NAME || 'nomes';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || 'locmed123';
const DB_HOST = process.env.DB_HOST || 'localhost';

let sequelize;
let Pessoa;

function definePessoaModel(seqInstance) {
    Pessoa = seqInstance.define('pessoa', {
        nome: { type: DataTypes.STRING, allowNull: false },
        sobrenome: { type: DataTypes.STRING, allowNull: false },
        status: { type: DataTypes.BOOLEAN, defaultValue: false },
        dataAgendamento: { type: DataTypes.DATEONLY, allowNull: true }
    });
}

function inicializarSQLite() {
    sequelize = new Sequelize({
        dialect: 'sqlite',
        storage: path.join(__dirname, 'database.sqlite'),
        logging: false
    });
    definePessoaModel(sequelize);
}

async function inicializarBanco() {
    if (DB_DIALECT === 'mysql') {
        console.log(`Tentando conectar ao MySQL em ${DB_HOST} (banco: ${DB_NAME})...`);
        sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASS, {
            host: DB_HOST,
            dialect: 'mysql',
            logging: false,
            pool: { max: 5, min: 0, acquire: 4000, idle: 10000 }
        });
        try {
            await sequelize.authenticate();
            console.log('Conectado ao banco de dados MySQL com sucesso.');
            definePessoaModel(sequelize);
        } catch (error) {
            console.warn('Não foi possível conectar ao MySQL. Fallback para SQLite...', error.message);
            inicializarSQLite();
        }
    } else {
        console.log('Usando banco de dados SQLite conforme configuração.');
        inicializarSQLite();
    }

    await sequelize.sync({ alter: true });
    console.log('Tabelas sincronizadas com sucesso.');
}

// ─── ROTAS DA API ────────────────────────────────────────────────────────────
// Todas as rotas API vêm ANTES do express.static para não serem interceptadas

// Contagem geral da fila
app.get('/nomes/contagem-hoje', async (req, res) => {
    try {
        const naFila = await Pessoa.count({ where: { status: false } });
        const atendidos = await Pessoa.count({ where: { status: true } });
        res.json({ naFila, atendidos });
    } catch (error) {
        console.error('Erro ao contar registros:', error);
        res.status(500).json({ error: 'Erro ao contar registros' });
    }
});

// Carrossel: retorna os próximos 15 da fila
app.get('/nomes', async (req, res) => {
    try {
        const pessoasDisponiveis = await Pessoa.findAll({
            where: { status: false },
            order: [['createdAt', 'ASC']],
            limit: 15
        });
        res.json(pessoasDisponiveis);
    } catch (error) {
        console.error('Erro ao obter nomes:', error);
        res.status(500).json({ error: 'Erro ao carregar nomes' });
    }
});

// Adicionar pessoa à fila (sem limite de data)
app.post('/nomes', async (req, res) => {
    const { nome, sobrenome } = req.body;
    try {
        const nomeExistente = await Pessoa.findOne({
            where: { nome, sobrenome, status: false }
        });
        if (nomeExistente) {
            return res.status(400).json({ mensagem: 'Este nome já está na fila de espera!' });
        }
        const novaPessoa = await Pessoa.create({ nome, sobrenome });
        res.status(201).json(novaPessoa);
    } catch (error) {
        console.error('Erro ao adicionar nome:', error);
        res.status(500).json({ error: 'Erro ao salvar o nome' });
    }
});

// Excluir pessoa
app.delete('/nomes/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await Pessoa.destroy({ where: { id } });
        res.status(204).send();
    } catch (error) {
        console.error('Erro ao excluir pessoa:', error);
        res.status(500).json({ error: 'Erro ao excluir' });
    }
});

// IMPORTANTE: rotas PUT com caminho fixo ANTES das rotas com :id
// Reiniciar fila (marca todos como não atendidos)
app.put('/nomes/reiniciar', async (req, res) => {
    try {
        await Pessoa.update({ status: false }, { where: {} });
        res.status(200).json({ mensagem: 'Fila reiniciada com sucesso.' });
    } catch (error) {
        console.error('Erro ao reiniciar fila:', error);
        res.status(500).json({ error: 'Erro ao reiniciar' });
    }
});

// Gerar lista (carrossel: apenas retorna estado atual da fila)
app.put('/nomes/gerar-lista', async (req, res) => {
    try {
        const naFila = await Pessoa.count({ where: { status: false } });
        res.json({ adicionados: 0, mensagem: `${naFila} pessoa(s) aguardando na fila.` });
    } catch (error) {
        console.error('Erro ao consultar fila:', error);
        res.status(500).json({ error: 'Erro ao consultar fila.' });
    }
});

// Marcar como terminado
app.put('/nomes/:id/terminar', async (req, res) => {
    const { id } = req.params;
    try {
        await Pessoa.update({ status: true }, { where: { id } });
        res.status(200).json({ mensagem: 'Atendimento finalizado.' });
    } catch (error) {
        console.error('Erro ao terminar atendimento:', error);
        res.status(500).json({ error: 'Erro ao marcar como terminado' });
    }
});

// Marcar como ocupado → volta para o final da fila (carrossel)
app.put('/nomes/:id/ocupado', async (req, res) => {
    const { id } = req.params;
    try {
        const agora = new Date().toISOString().replace('T', ' ').substring(0, 19);
        await sequelize.query(
            'UPDATE pessoas SET createdAt = :agora WHERE id = :id',
            { replacements: { agora, id } }
        );
        res.status(200).json({ mensagem: 'Pessoa enviada para o final da fila.' });
    } catch (error) {
        console.error('Erro ao reagendar:', error);
        res.status(500).json({ error: 'Erro ao reagendar' });
    }
});

// Buscar atendidos (histórico)
app.get('/nomes-usados', async (req, res) => {
    const { pesquisa, data } = req.query;
    try {
        const whereClause = { status: true };
        if (data) whereClause.dataAgendamento = data;
        if (pesquisa && pesquisa.trim() !== '') {
            whereClause[Sequelize.Op.or] = [
                { nome: { [Sequelize.Op.like]: `%${pesquisa}%` } },
                { sobrenome: { [Sequelize.Op.like]: `%${pesquisa}%` } }
            ];
        }
        const pessoasUsadas = await Pessoa.findAll({
            where: whereClause,
            order: [['updatedAt', 'DESC']]
        });
        res.json(pessoasUsadas);
    } catch (error) {
        console.error('Erro ao buscar nomes:', error);
        res.status(500).json({ error: 'Erro ao buscar nomes usados.' });
    }
});

// ─── ARQUIVOS ESTÁTICOS E PÁGINAS ─────────────────────────────────────────────
// express.static DEPOIS das rotas API para não interceptar requisições da API
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/pesquisa', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'pesquisa.html'));
});

// ─── INICIAR SERVIDOR APENAS APÓS O BANCO ESTAR PRONTO ───────────────────────
inicializarBanco()
    .then(() => {
        app.listen(3000, () => {
            console.log('Servidor rodando na porta 3000');
        });
    })
    .catch(err => {
        console.error('Falha fatal ao inicializar o banco:', err);
        process.exit(1);
    });
