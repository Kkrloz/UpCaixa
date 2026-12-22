// Entrypoint apenas para desenvolvimento/local. Em produção (Vercel) o app é
// importado diretamente de src/app.js e as variáveis vêm do ambiente.
try {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile();
  }
} catch (e) {
  // .env ausente ou Node sem suporte: segue com as variáveis do ambiente.
}

const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`UpCaixa rodando em http://localhost:${PORT}`);
});
