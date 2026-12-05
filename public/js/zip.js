/**
 * ============================================================================
 * zip.js — Gerador de arquivos .zip mínimo (sem compressão), sem bibliotecas
 * ============================================================================
 *
 * Um arquivo .docx do Word é, por dentro, um .zip com alguns arquivos XML.
 * Para gerar o .docx OFFLINE e sem depender de bibliotecas externas, criamos
 * aqui um "zipador" simples no modo STORE (sem compressão), que o Word, o
 * LibreOffice e o Google Docs abrem normalmente.
 *
 * Formato seguido: especificação PKWARE APPNOTE (cabeçalho local, diretório
 * central e registro de fim de diretório).
 */

/** Tabela pré-calculada para o CRC-32 (soma de verificação exigida pelo zip). */
const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabela[n] = c >>> 0;
  }
  return tabela;
})();

/** Calcula o CRC-32 de um conjunto de bytes. */
function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = TABELA_CRC[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Cria um zip a partir de uma lista de arquivos.
 * @param {{nome: string, conteudo: string}[]} arquivos  conteúdo em texto (UTF-8)
 * @returns {Uint8Array} bytes do arquivo .zip
 */
export function criarZip(arquivos) {
  const codificador = new TextEncoder();
  const partesLocais = [];
  const partesCentrais = [];
  let deslocamento = 0;

  arquivos.forEach(({ nome, conteudo }) => {
    const nomeBytes = codificador.encode(nome);
    const dados = typeof conteudo === 'string' ? codificador.encode(conteudo) : conteudo;
    const crc = crc32(dados);

    // Cabeçalho local (30 bytes + nome)
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); // assinatura
    local.setUint16(4, 20, true); // versão necessária
    local.setUint16(6, 0x0800, true); // flag: nomes em UTF-8
    local.setUint16(8, 0, true); // método 0 = STORE
    local.setUint16(10, 0, true); // hora
    local.setUint16(12, 0x21, true); // data (1980-01-01)
    local.setUint32(14, crc, true);
    local.setUint32(18, dados.length, true);
    local.setUint32(22, dados.length, true);
    local.setUint16(26, nomeBytes.length, true);
    local.setUint16(28, 0, true);
    partesLocais.push(new Uint8Array(local.buffer), nomeBytes, dados);

    // Entrada do diretório central (46 bytes + nome)
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(10, 0, true);
    central.setUint16(12, 0, true);
    central.setUint16(14, 0x21, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, dados.length, true);
    central.setUint32(24, dados.length, true);
    central.setUint16(28, nomeBytes.length, true);
    central.setUint32(42, deslocamento, true);
    partesCentrais.push(new Uint8Array(central.buffer), nomeBytes);

    deslocamento += 30 + nomeBytes.length + dados.length;
  });

  const tamanhoCentral = partesCentrais.reduce((s, p) => s + p.length, 0);
  const fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true);
  fim.setUint16(8, arquivos.length, true);
  fim.setUint16(10, arquivos.length, true);
  fim.setUint32(12, tamanhoCentral, true);
  fim.setUint32(16, deslocamento, true);

  const todas = [...partesLocais, ...partesCentrais, new Uint8Array(fim.buffer)];
  const total = todas.reduce((s, p) => s + p.length, 0);
  const saida = new Uint8Array(total);
  let pos = 0;
  todas.forEach((p) => {
    saida.set(p, pos);
    pos += p.length;
  });
  return saida;
}
