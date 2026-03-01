require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Client, GatewayIntentBits, PermissionFlagsBits, AttachmentBuilder } = require("discord.js");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const TYPES_PATH = path.join(__dirname, "types.json");
const BANNER_PATH = path.join(__dirname, "banner.jpg");

// Role that is allowed to use /session and /addtype /edittype /deletetype
const ALLOWED_ROLE_ID = process.env.ALLOWED_ROLE_ID;

function readTypes() {
  try {
    const raw = fs.readFileSync(TYPES_PATH, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
function writeTypes(types) {
  fs.writeFileSync(TYPES_PATH, JSON.stringify(types, null, 2), "utf8");
}
function norm(s) {
  return String(s || "").trim().toLowerCase();
}
function findIndexByKey(types, key) {
  return types.findIndex(t => norm(t.key) === norm(key));
}

function isAllowed(interaction) {
  if (!ALLOWED_ROLE_ID) return false; // force you to set it
  const member = interaction.member; // GuildMember
  const roles = member?.roles;
  // roles can be a collection or array depending on context, so handle both:
  if (!roles) return false;
  if (typeof roles.cache?.has === "function") return roles.cache.has(ALLOWED_ROLE_ID);
  if (Array.isArray(roles)) return roles.includes(ALLOWED_ROLE_ID);
  return false;
}

async function deny(interaction) {
  return interaction.reply({
    content: "🚫 You don’t have permission to use this command.",
    ephemeral: true,
  });
}

client.once("ready", () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

client.on("interactionCreate", async (interaction) => {
  // Autocomplete for "type" and "key"
  if (interaction.isAutocomplete()) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== "type" && focused.name !== "key") return;

    const q = norm(focused.value);
    const types = readTypes();

    const matches = types
      .filter(t => norm(t.key).includes(q) || norm(t.title).includes(q))
      .slice(0, 25)
      .map(t => ({ name: `${t.key} — ${t.title}`.slice(0, 100), value: t.key }));

    return interaction.respond(matches);
  }

  if (!interaction.isChatInputCommand()) return;

  // Lock ALL these commands
  if (["session", "addtype", "edittype", "deletetype"].includes(interaction.commandName)) {
    if (!isAllowed(interaction)) return deny(interaction);
  }

  // ADD TYPE
  if (interaction.commandName === "addtype") {
    const key = interaction.options.getString("key", true).trim();
    const title = interaction.options.getString("title", true).trim();
    const small = interaction.options.getString("small", true).trim();

    const types = readTypes();
    if (findIndexByKey(types, key) !== -1) {
      return interaction.reply({ content: `That key already exists: **${key}**`, ephemeral: true });
    }

    types.push({ key, title, small });
    writeTypes(types);
    return interaction.reply({ content: `✅ Added type **${key}**`, ephemeral: true });
  }

  // EDIT TYPE
  if (interaction.commandName === "edittype") {
    const key = interaction.options.getString("key", true).trim();
    const newTitle = interaction.options.getString("title");
    const newSmall = interaction.options.getString("small");

    const types = readTypes();
    const idx = findIndexByKey(types, key);
    if (idx === -1) {
      return interaction.reply({ content: `I can’t find **${key}**`, ephemeral: true });
    }

    if (!newTitle && !newSmall) {
      return interaction.reply({ content: "Provide `title` and/or `small` to change.", ephemeral: true });
    }

    if (newTitle) types[idx].title = newTitle.trim();
    if (newSmall) types[idx].small = newSmall.trim();

    writeTypes(types);
    return interaction.reply({ content: `✅ Updated **${key}**`, ephemeral: true });
  }

  // DELETE TYPE
  if (interaction.commandName === "deletetype") {
    const key = interaction.options.getString("key", true).trim();

    const types = readTypes();
    const idx = findIndexByKey(types, key);
    if (idx === -1) {
      return interaction.reply({ content: `I can’t find **${key}**`, ephemeral: true });
    }

    types.splice(idx, 1);
    writeTypes(types);
    return interaction.reply({ content: `🗑️ Deleted **${key}**`, ephemeral: true });
  }

  // SESSION
  if (interaction.commandName === "session") {
    const typeKey = interaction.options.getString("type", true);
    const host = interaction.options.getUser("host", true);
    const nbhcode = interaction.options.getString("nbhcode", true);
    const pingRole = interaction.options.getRole("ping");
    const chosenChannel = interaction.options.getChannel("channel");
    const targetChannel = chosenChannel ?? interaction.channel;

    const me = interaction.guild?.members.me;
    if (!me) return interaction.reply({ content: "Guild not found.", ephemeral: true });

    const perms = targetChannel.permissionsFor(me);
    if (!perms?.has(PermissionFlagsBits.SendMessages)) {
      return interaction.reply({ content: "I can’t send messages in that channel.", ephemeral: true });
    }
    if (!perms.has(PermissionFlagsBits.AttachFiles)) {
      return interaction.reply({ content: "I need **Attach Files** permission in that channel.", ephemeral: true });
    }

    const types = readTypes();
    const idx = findIndexByKey(types, typeKey);
    if (idx === -1) {
      return interaction.reply({ content: `Unknown type: **${typeKey}** (pick from dropdown)`, ephemeral: true });
    }
    const t = types[idx];

    if (!fs.existsSync(BANNER_PATH)) {
      return interaction.reply({
        content: "Missing **banner.jpg** in the bot folder. Put it in `~/session-bot/` and name it `banner.jpg`.",
        ephemeral: true
      });
    }

    // Larger title using markdown heading
    const body =
`# ${t.title}
${t.small}

🕒 **START TIME:** NOW
⭐ **HOST:** ${host}
🏘️ **NBH CODE:** \`${nbhcode}\``;

    // Ping at the very bottom
    const canPing = pingRole && me.permissions.has(PermissionFlagsBits.MentionEveryone);
    const pingText = pingRole
      ? (canPing ? `<@&${pingRole.id}>` : "⚠️ (Can’t ping roles here)")
      : "";

    const banner = new AttachmentBuilder(BANNER_PATH, { name: "banner.jpg" });

    await targetChannel.send({
      content: `${body}\n\n${pingText}`.trim(),
      files: [banner],
      allowedMentions: pingRole ? { roles: [pingRole.id] } : { parse: [] },
    });

    return interaction.reply({ content: `✅ Posted in ${targetChannel}`, ephemeral: true });
  }
});

client.login(process.env.TOKEN);
