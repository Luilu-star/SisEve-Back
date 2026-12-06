const repo = require('../repositories/suporte.repository');

exports.abrirChamado = async (usuarioId, dados) => {
  return await repo.criarChamado({ usuarioId, ...dados });
};

exports.listarMeus = async (usuarioId) => {
  return await repo.listarMeus(usuarioId);
};
