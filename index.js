
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  SlashCommandBuilder,
  REST,
  Routes,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  RoleSelectMenuBuilder
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const configs = new Map();
const histories = new Map();

const DEFAULT_CONFIG = {
  language: "pt",
  limit: 3,
  window: 200,
  mute: 10 * 60 * 1000,
  staffRole: null,
  ownerRole: null
};

function getConfig(guildId) {
  if (!configs.has(guildId)) {
    configs.set(guildId, { ...DEFAULT_CONFIG });
  }
  return configs.get(guildId);
}

function panelEmbed(config) {
  return new EmbedBuilder()
    .setColor("#2563eb")
    .setTitle("🛡️ GUARDIAN SECURITY PANEL")
    .setDescription(
      `🌐 Idioma: **${config.language === "pt" ? "Português 🇧🇷" : "English 🇺🇸"}**\n` +
      `💬 Mensagens repetidas: **${config.limit}**\n` +
      `⏱️ Intervalo: **${config.window} ms**\n` +
      `🔇 Silenciamento: **${config.mute / 60000} minutos**\n` +
      `👮 Staff: ${config.staffRole ? `<@&${config.staffRole}>` : "Não configurado"}\n` +
      `👑 Donos: ${config.ownerRole ? `<@&${config.ownerRole}>` : "Não configurado"}`
    )
    .setFooter({ text: "Guardian • Configurações de segurança" });
}

function panelRows() {
  return [
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("guardian_language")
        .setPlaceholder("🌐 Escolher idioma")
        .addOptions(
          { label: "Português (Brasil)", value: "pt", emoji: "🇧🇷" },
          { label: "English", value: "en", emoji: "🇺🇸" }
        )
    ),
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("guardian_limit")
        .setPlaceholder("💬 Mensagens para detectar")
        .addOptions(
          ...Array.from({ length: 9 }, (_, i) => ({
            label: `${i + 2} mensagens`,
            value: String(i + 2)
          }))
        )
    ),
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("guardian_mute")
        .setPlaceholder("🔇 Duração do silenciamento")
        .addOptions(
          { label: "10 minutos", value: "10" },
          ...Array.from({ length: 10 }, (_, i) => ({
            label: `${i + 1} hora${i ? "s" : ""}`,
            value: String((i + 1) * 60)
          }))
        )
    ),
    new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId("guardian_staff")
        .setPlaceholder("👮 Escolher cargo da Staff")
        .setMaxValues(1)
    ),
    new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId("guardian_owners")
        .setPlaceholder("👑 Escolher cargo dos Donos")
        .setMaxValues(1)
    )
  ];
}

client.once("ready", async () => {
  console.log(`Guardian online como ${client.user.tag}`);

  const command = new SlashCommandBuilder()
    .setName("panel")
    .setDescription("Abre o painel de segurança do Guardian")
    .setDefaultMemberPermissions(
      PermissionsBitField.Flags.Administrator
    );

  const rest = new REST({ version: "10" })
    .setToken(process.env.DISCORD_TOKEN);

  for (const guild of client.guilds.cache.values()) {
    try {
      await rest.put(
        Routes.applicationGuildCommands(client.user.id, guild.id),
        { body: [command.toJSON()] }
      );
    } catch (error) {
      console.error("Erro ao registrar comando:", error);
    }
  }

  client.user.setActivity("Protegendo servidores 🛡️");
});

client.on("interactionCreate", async interaction => {
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName !== "panel") return;

    if (!interaction.memberPermissions?.has(
      PermissionsBitField.Flags.Administrator
    )) {
      return interaction.reply({
        content: "⛔ Apenas administradores podem abrir o painel.",
        ephemeral: true
      });
    }

    const config = getConfig(interaction.guildId);

    return interaction.reply({
      embeds: [panelEmbed(config)],
      components: panelRows(),
      ephemeral: true
    });
  }

  if (!interaction.customId?.startsWith("guardian_")) return;

  const config = getConfig(interaction.guildId);

  if (!interaction.memberPermissions?.has(
    PermissionsBitField.Flags.Administrator
  )) {
    return interaction.reply({
      content: "⛔ Apenas administradores podem alterar configurações.",
      ephemeral: true
    });
  }

  const id = interaction.customId;

  if (id === "guardian_language") {
    config.language = interaction.values[0];
  }

  if (id === "guardian_limit") {
    config.limit = Number(interaction.values[0]);
  }

  if (id === "guardian_mute") {
    config.mute = Number(interaction.values[0]) * 60000;
  }

  if (id === "guardian_staff") {
    config.staffRole = interaction.values[0];
  }

  if (id === "guardian_owners") {
    config.ownerRole = interaction.values[0];
  }

  await interaction.update({
    embeds: [panelEmbed(config)],
    components: panelRows()
  });
});

client.on("messageCreate", async message => {
  if (!message.guild || message.author.bot) return;

  if (message.member?.permissions.has(
    PermissionsBitField.Flags.ManageMessages
  )) return;

  const config = getConfig(message.guild.id);
  const content = message.content.trim().toLowerCase();

  if (!content) return;

  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();

  if (!histories.has(key)) histories.set(key, []);

  const history = histories.get(key);

  history.push({ content, time: now });

  const recent = history.filter(
    item => now - item.time <= config.window
  );

  histories.set(key, recent);

  const repeated = recent.filter(
    item => item.content === content
  );

  if (repeated.length < config.limit) return;

  histories.delete(key);

  try {
    if (!message.member?.moderatable) return;

    await message.member.timeout(
      config.mute,
      "Spam repetitivo detectado pelo Guardian"
    );

    const mentions = [
      config.staffRole ? `<@&${config.staffRole}>` : null,
      config.ownerRole ? `<@&${config.ownerRole}>` : null
    ].filter(Boolean);

    const alert = new EmbedBuilder()
      .setColor("#ef4444")
      .setTitle("🚨 ALERTA ANTI-SPAM")
      .setDescription(
        `**Usuário:** ${message.author}\n` +
        `**Servidor:** ${message.guild.name}\n` +
        `**Motivo:** Mensagens repetidas\n` +
        `**Quantidade:** ${config.limit}\n` +
        `**Silenciamento:** ${config.mute / 60000} minutos`
      )
      .setTimestamp();

    await message.channel.send({
      content: mentions.join(" ") || "🚨 Equipe, verifiquem o alerta!",
      embeds: [alert],
      allowedMentions: {
        roles: [config.staffRole, config.ownerRole].filter(Boolean)
      }
    });

  } catch (error) {
    console.error("Erro no anti-spam:", error);
  }
});

client.login(process.env.DISCORD_TOKEN);
