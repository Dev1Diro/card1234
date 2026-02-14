// deploy-commands.js
require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('카드번호')
    .setDescription('카드번호(16자리)를 등록합니다.')
    .addStringOption(opt => opt.setName('번호').setDescription('16자리 카드번호').setRequired(true)),
  new SlashCommandBuilder()
    .setName('카드충전')
    .setDescription('카드에 금액을 충전합니다.')
    .addStringOption(opt => opt.setName('번호').setDescription('16자리 카드번호').setRequired(true))
    .addIntegerOption(opt => opt.setName('금액').setDescription('충전금액(정수)').setRequired(true)),
  new SlashCommandBuilder()
    .setName('카드사용')
    .setDescription('카드에서 금액을 사용합니다.')
    .addStringOption(opt => opt.setName('번호').setDescription('16자리 카드번호').setRequired(true))
    .addIntegerOption(opt => opt.setName('금액').setDescription('사용금액(정수)').setRequired(true)),
  new SlashCommandBuilder()
    .setName('카드로그')
    .setDescription('카드 거래 로그를 확인합니다. (최근 20개)')
    .addStringOption(opt => opt.setName('번호').setDescription('16자리 카드번호').setRequired(false))
].map(c => c.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('Registering commands...');
    if (process.env.GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID), { body: commands });
      console.log('Registered guild commands.');
    } else {
      await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
      console.log('Registered global commands (may take up to 1 hour).');
    }
  } catch (err) {
    console.error(err);
  }
})();