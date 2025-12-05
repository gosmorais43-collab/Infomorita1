// backend.js
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(cors());
app.use(express.json());

// === Configurar o Supabase ===
const SUPABASE_URL = 'https://caadqubmelbbdnzdmqpf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_LcLLXnNaNUkhgIxv9Uh3Gg_bhoWkHAG';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// === CHAVES DE CRIPTOGRAFIA (Mude para algo seguro!) ===
const ENCRYPT_KEY = Buffer.from('quyweqwhe8912773y7haDajgdagduadE'); // 32 chars!
const ENCRYPT_IV  = Buffer.from('Projetotccautoma'); // 16 chars!

function encrypt(text) {
  const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPT_KEY, ENCRYPT_IV);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return encrypted;
}

function decrypt(encryptedHex) {
  const decipher = crypto.createDecipheriv('aes-256-cbc', ENCRYPT_KEY, ENCRYPT_IV);
  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

// === ROTA DE CADASTRO ===
app.post('/registrar', async (req, res) => {
  try {
    const alunoData = req.body;

    // Hashear a senha
    const senhaHasheada = await bcrypt.hash(alunoData.senha, 10);
    // Criptografar o CPF
    const cpfCriptografado = alunoData.cpf ? encrypt(alunoData.cpf) : null;

    // Montar objeto para banco
    const dadosParaDb = {
      ...alunoData,
      senha: senhaHasheada,
      cpf: cpfCriptografado,
    };

    // Remover campos não existentes na tabela (ajuste se necessário)
    delete dadosParaDb.id;

    // Inserir no Supabase ('alunos')
    const { data, error } = await supabase
      .from('alunos')
      .insert([dadosParaDb]);

    if (error) {
      console.error(error);
      throw new Error('Não foi possível salvar no banco.');
    }

    res.json({ sucesso: true });
  } catch (err) {
    console.error('Erro ao cadastrar aluno →', err);
    res.status(500).json({ sucesso: false, erro: err.message });
  }
});

// === ROTA DE LOGIN DE ALUNO (exemplo) ===
app.post('/login', async (req, res) => {
  try {
    const { rm, senha } = req.body;

    // Buscar o aluno pelo RM
    const { data, error } = await supabase
      .from('alunos')
      .select('*')
      .eq('rm', rm)
      .single();

    if (error || !data) return res.status(401).json({ sucesso: false, erro: 'RM não encontrado' });

    // Verificar senha com bcrypt
    const senhaCorreta = await bcrypt.compare(senha, data.senha);
    if (!senhaCorreta) return res.status(401).json({ sucesso: false, erro: 'Senha incorreta' });

    // Descriptografar CPF se tiver (opcional)
    let cpfDescriptografado = data.cpf ? decrypt(data.cpf) : null;

    // Não enviar hash da senha nem cpf criptografado no retorno!
    const resposta = {
      id: data.id,
      nome_completo: data.nome_completo,
      rm: data.rm,
      email: data.email,
      cpf: cpfDescriptografado,
      // ... restantes dos campos que desejar,
    };

    res.json({ sucesso: true, aluno: resposta });
  } catch (err) {
    console.error('Erro no login:', err);
    res.status(500).json({ sucesso: false, erro: err.message });
  }
});

app.listen(3000, () => console.log('🚀 Backend ouvindo na porta 3000'));