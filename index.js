// index.js
require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const storage = require('./storage');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const CARD_REGEX = /^\d{16}$/;

function maskCard(card) {
  return card.slice(0,4) + '********' + card.slice(12);
}

function validateCard(card) { return CARD_REGEX.test(card); }
function validateAmount(n) { return Number.isInteger(n) && n > 0; }

client.once('ready', async () => {
  console.log(`Logged in as ${client.user.tag}`);
  await storage.ensureFiles();
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const name = interaction.commandName;
  try {
    if (name === '카드번호') {
      const card = interaction.options.getString('번호').trim();
      if (!validateCard(card)) return interaction.reply({ content: '카드번호는 숫자 16자리여야 합니다.', ephemeral: true });
      const created = await storage.createCard(card);
      if (created) return interaction.reply({ content: `카드번호 **${maskCard(card)}** 가 등록되었습니다. (초기 잔액 0원)` });
      return interaction.reply({ content: `이미 등록된 카드입니다: **${maskCard(card)}**`, ephemeral: true });
    }

    if (name === '카드충전') {
      const card = interaction.options.getString('번호').trim();
      const amount = interaction.options.getInteger('금액');
      if (!validateCard(card)) return interaction.reply({ content: '카드번호는 숫자 16자리여야 합니다.', ephemeral: true });
      if (!validateAmount(amount)) return interaction.reply({ content: '금액은 1 이상의 정수여야 합니다.', ephemeral: true });
      const newBal = await storage.addBalance(card, amount);
      return interaction.reply({ content: `카드 **${maskCard(card)}** 에 ${amount}원이 충전되었습니다. 현재 잔액: ${newBal}원` });
    }

    if (name === '카드사용') {
      const card = interaction.options.getString('번호').trim();
      const amount = interaction.options.getInteger('금액');
      if (!validateCard(card)) return interaction.reply({ content: '카드번호는 숫자 16자리여야 합니다.', ephemeral: true });
      if (!validateAmount(amount)) return interaction.reply({ content: '금액은 1 이상의 정수여야 합니다.', ephemeral: true });
      const res = await storage.useBalance(card, amount);
      if (!res.ok) {
        if (res.reason === 'not_found') return interaction.reply({ content: '해당 카드가 등록되어 있지 않습니다. 먼저 /카드번호 로 등록하세요.', ephemeral: true });
        if (res.reason === 'insufficient') return interaction.reply({ content: `잔액이 부족합니다. 현재 잔액: ${res.balance}원`, ephemeral: true });
      }
      return interaction.reply({ content: `카드 **${maskCard(card)}** 에서 ${amount}원이 사용되었습니다. 남은 잔액: ${res.balance}원` });
    }

    if (name === '카드로그') {
      const card = interaction.options.getString('번호');
      const logs = await storage.getLogs(card ? card.trim() : null, 20);
      if (logs.length === 0) return interaction.reply({ content: '조회할 로그가 없습니다.', ephemeral: true });
      const lines = logs.map(l => `${l.ts} | ${l.type} | ${maskCard(l.card)} | ${l.amount}원 | 잔액:${l.balance}원`);
      // 메시지 길이 제한 고려
      const chunk = lines.join('\n').slice(0, 1900);
      return interaction.reply({ content: `최근 거래 내역:\n\`\`\`\n${chunk}\n\`\`\`` });
    }

  } catch (err) {
    console.error(err);
    return interaction.reply({ content: '오류가 발생했습니다. 관리자에게 문의하세요.', ephemeral: true });
  }
});

client.login(process.env.DISCORD_TOKEN);