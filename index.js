const net = require('net');
const express = require('express');
const cors = require('cors');
const app = express();
app.use(express.json());
app.use(cors());

const IP_LEITOR = '192.168.0.10';
const PORTA_LEITOR = 5000;
const PORTA_API = 8082;

const TEMPO_ANTI_REPETICAO_MS = 5000;

const tagsLidas = new Map();

const client = new net.Socket();

client.connect(PORTA_LEITOR, IP_LEITOR, () => {
    console.log('Conectado ao leitor RFID');
});

client.on('data', (data) => {
    const hex = data.toString('hex').toUpperCase();

    const idx = hex.indexOf('E280');
    if (idx === -1) return;

    const epc = hex.substring(idx, idx + 24);
    const agora = Date.now();

    const tag = tagsLidas.get(epc);

    if (tag) {
        if ((agora - tag.lastSeen) < TEMPO_ANTI_REPETICAO_MS) {
            return; 
        }

        tag.lastSeen = agora;
        tag.reads += 1;
    } else {
        tagsLidas.set(epc, {
            epc,
            firstSeen: agora,
            lastSeen: agora,
            reads: 1
        });
    }

    console.log('TAG OK:', epc);
});

client.on('error', (err) => {
    console.error('Erro TCP:', err.message);
});

client.on('close', () => {
    console.log('TCP encerrado');
});

app.get('/reader', (req, res) => {
    res.json({
        total: tagsLidas.size,
        tags: Array.from(tagsLidas.values())
    });
});

app.post('/clear_reader', (req, res) => {
    tagsLidas.clear();

    res.json({
        success: true,
        message: 'Leituras limpas'
    });
});

app.listen(PORTA_API, () => {
    console.log(`API rodando em http://localhost:${PORTA_API}`);
});
