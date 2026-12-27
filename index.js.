
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const joinHistory = new Map();
const spamHistory = new Map();

const JOIN_LIMIT = 7;
const JOIN_WINDOW = 15000;

const SPAM_LIMIT = 5;
const SPAM_WINDOW = 8000;

function alertAdmin(guild, text) {
  const channel = guild.systemChannel;
  if (channel) channel.send(text).catch(() => {});
}

client.once("ready", () => {
  console.log(`Guardian online como ${client.user.tag}`);
  client.user.setActivity("Protegendo servidores 🛡️");
});

// DETECÇÃO DE ENTRADAS EM MASSA
client.on("guildMemberAdd", member => {
  const guildId = member.guild.id;
  const now = Date.now();

  if (!joinHistory.has(guildId)) {
    joinHistory.set(guildId, []);
  }

  const history = joinHistory.get(guildId);
  history.push(now);

  const recent = history.filter(
    time => now - time < JOIN_WINDOW
  );

  joinHistory.set(guildId, recent);

  if (recent.length === JOIN_LIMIT) {
    alertAdmin(
      member.guild,
      "🚨 **ALERTA ANTI-RAID**\n" +
      "Detectamos muitas entradas em pouco tempo. " +
      "A equipe deve verificar a atividade do servidor."
    );
  }
});

// PROTEÇÃO CONTRA SPAM E FLOOD
client.on("messageCreate", async message => {
  if (!message.guild || message.author.bot) return;

  if (
    message.member?.permissions.has(
      PermissionsBitField.Flags.ManageMessages
    )
  ) return;

  const userId = message.author.id;
  const now = Date.now();

  if (!spamHistory.has(userId)) {
    spamHistory.set(userId, []);
  }

  const history = spamHistory.get(userId);
  history.push(now);

  const recent = history.filter(
    time => now - time < SPAM_WINDOW
  );

  spamHistory.set(userId, recent);

  if (recent.length >= SPAM_LIMIT) {
    try {
      await message.delete();

      if (message.member?.moderatable) {
        await message.member.timeout(
          60 * 1000,
          "Spam detectado pelo Guardian"
        );
      }

      alertAdmin(
        message.guild,
        `⚠️ <@${userId}> foi sinalizado por spam.`
      );

      spamHistory.delete(userId);
    } catch (error) {
      console.error("Erro na proteção anti-spam:", error);
    }
  }
});

// PROTEÇÃO CONTRA EXCESSO DE LINKS
client.on("messageCreate", async message => {
  if (!message.guild || message.author.bot) return;

  const links = message.content.match(/https?:\/\/\S+/gi);

  if (links && links.length >= 3) {
    try {
      await message.delete();

      alertAdmin(
        message.guild,
        `🔗 <@${message.author.id}> enviou muitos links.`
      );
    } catch (error) {
      console.error("Erro ao verificar links:", error);
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
