require("dotenv").config();
const { REST, Routes, SlashCommandBuilder, ChannelType } = require("discord.js");

const sessionCmd =
  new SlashCommandBuilder()
    .setName("session")
    .setDescription("Post a roleplay session announcement")
    // REQUIRED first
    .addStringOption(opt =>
      opt.setName("type")
        .setDescription("Choose a roleplay type (autocomplete dropdown)")
        .setRequired(true)
        .setAutocomplete(true)
    )
    .addUserOption(opt =>
      opt.setName("host").setDescription("Host user").setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("nbhcode").setDescription("Neighborhood code").setRequired(true)
    )
    // OPTIONAL
    .addRoleOption(opt =>
      opt.setName("ping").setDescription("Role to ping (bottom)").setRequired(false)
    )
    .addChannelOption(opt =>
      opt.setName("channel")
        .setDescription("Channel to send it in")
        .setRequired(false)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    );

const addTypeCmd =
  new SlashCommandBuilder()
    .setName("addtype")
    .setDescription("Add a new roleplay type")
    .addStringOption(opt =>
      opt.setName("key").setDescription("Unique key (short)").setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("title").setDescription("Big title line").setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("small").setDescription("Small text line").setRequired(true)
    );

const editTypeCmd =
  new SlashCommandBuilder()
    .setName("edittype")
    .setDescription("Edit an existing roleplay type")
    .addStringOption(opt =>
      opt.setName("key").setDescription("Key to edit").setRequired(true).setAutocomplete(true)
    )
    .addStringOption(opt =>
      opt.setName("title").setDescription("New title (optional)").setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName("small").setDescription("New small text (optional)").setRequired(false)
    );

const deleteTypeCmd =
  new SlashCommandBuilder()
    .setName("deletetype")
    .setDescription("Delete a roleplay type")
    .addStringOption(opt =>
      opt.setName("key").setDescription("Key to delete").setRequired(true).setAutocomplete(true)
    );

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log("Registering commands...");
    await rest.put(
      Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
      { body: [sessionCmd.toJSON(), addTypeCmd.toJSON(), editTypeCmd.toJSON(), deleteTypeCmd.toJSON()] }
    );
    console.log("✅ Commands registered!");
  } catch (err) {
    console.error(err);
  }
})();