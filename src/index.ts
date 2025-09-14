require('dotenv').config();

const { Bot, GrammyError, HttpError } = require('grammy');
const { getAllUsers, findUsersByIdGitlab, findUser } = require('./db/helpers');

const { ApiGitLab } = require('./api/apiGitLab');
const { CommandDispatcher } = require('./CommandDispatcher');

const bot = new Bot(process.env.BOT_API_KEY);
const CommandDispatcherInstance = new CommandDispatcher();

let commandStr = '';
// TODO использовать значения как ключ в switch
const listCommand = {
  set: 'set_user',
  delete: 'delete_user',
  enable: 'enable_user',
  disabled: 'disabled_user',
  setIdGitLab: 'set_id_git_lab',
  updatePreset: 'update_preset',
  allUser: 'all_user',
  showPreset: 'show_preset',
};

bot.api.setMyCommands([
  { command: listCommand.set, description: 'Добавить пользователей в базу' },
  {
    command: listCommand.enable,
    description: 'Активировать пользователей',
  },
  {
    command: listCommand.disabled,
    description: 'Деактивировать пользователей',
  },
  {
    command: listCommand.delete,
    description: 'Удалить пользователей из базы',
  },
  {
    command: listCommand.allUser,
    description: 'Список всех пользователей',
  },
  {
    command: listCommand.updatePreset,
    description: 'Создать пресет',
  },
  {
    command: listCommand.setIdGitLab,
    description: 'Добавить пользователя id gitLab',
  },
  {
    command: listCommand.showPreset,
    description: 'Посмотреть свой пресет',
  },
]);

bot.command([listCommand.set], async (ctx) => {
  await ctx.reply(
    'Укажите теги идентификаторы пользователей, которых необходимо добавить в систему.',
    {
      reply_parameters: { message_id: ctx.msg.message_id },
    }
  );

  commandStr = listCommand.set;
});

bot.command([listCommand.enable], async (ctx) => {
  await ctx.reply(
    'Укажите теги пользователей, которых необходимо активировать.',
    {
      reply_parameters: { message_id: ctx.msg.message_id },
    }
  );
  commandStr = listCommand.enable;
});
bot.command([listCommand.disabled], async (ctx) => {
  await ctx.reply(
    'Укажите теги пользователей, которых необходимо деактивировать.',
    {
      reply_parameters: { message_id: ctx.msg.message_id },
    }
  );

  commandStr = listCommand.disabled;
});

bot.command([listCommand.delete], async (ctx) => {
  await ctx.reply('Укажите теги пользователей, которых необходимо удалить.', {
    reply_parameters: { message_id: ctx.msg.message_id },
  });

  commandStr = listCommand.delete;
});

bot.command([listCommand.allUser], async (ctx) => {
  const users = await getAllUsers();
  const listUser = users
    .map((user) => `${user.name} — ${user.isActive ? '✅' : '❌'}\n`)
    .join('');

  await ctx.reply(
    `Список всех пользоватлей:\n${
      !!listUser.length ? listUser : 'Спсиок пуст.'
    }`,
    {
      reply_parameters: { message_id: ctx.msg.message_id },
    }
  );
});

bot.command([listCommand.updatePreset], async (ctx) => {
  await ctx.reply('Укажите теги юзеров которых хотите добавить в пресет', {
    reply_parameters: { message_id: ctx.msg.message_id },
  });

  commandStr = listCommand.updatePreset;
});

bot.command([listCommand.setIdGitLab], async (ctx) => {
  await ctx.reply('Укажите id пользователя GitLab.', {
    reply_parameters: { message_id: ctx.msg.message_id },
  });

  commandStr = listCommand.setIdGitLab;
});

bot.command([listCommand.showPreset], async (ctx) => {
  const authorMsg = await findUser(`@${ctx.message.from.username}`);

  await ctx.reply(
    `${
      !!JSON.parse(authorMsg.preset).length
        ? `Ваш пресет: ${JSON.parse(authorMsg.preset).join(', ')}`
        : 'У вас нет пресета'
    }`,
    {
      reply_parameters: { message_id: ctx.msg.message_id },
    }
  );
});

// git.russpass.dev gitlab.com
// дергаем всех кто isActive
bot.hears(/!!https:\/\/git.russpass.dev/, async (ctx) => {
  try {
    const users = await getAllUsers();

    const text = ctx.message.text;
    const regexMRId = /merge_requests\/(\d+)/;
    const regexBranchId = /\bRUSSPASS-\d+\b/i;
    const idMR = text.match(regexMRId)[1];

    const formattedUsers = users
      .map((name) => {
        if (name.isActive) return `${name.name} `;
      })
      .filter((el) => el !== undefined)
      .join('');

    const MR = await ApiGitLab.getMR(idMR);

    const nameBranch = MR.source_branch;
    const taskNumber = nameBranch.match(regexBranchId)[0];

    await ctx.api.deleteMessage(ctx.chat.id, ctx.message.message_id);

    const msg = `МР от ${MR.author.name} @${ctx.message.from.username} 

${ctx.message.text}

Задача:
https://itpm.mos.ru/browse/${taskNumber}

Описание: ${MR.description} 

${formattedUsers}    
    `;

    await ctx.reply(msg, { disable_web_page_preview: true });
  } catch (err) {
    console.error('❌ Не удалось удалить сообщение:', err);
  }
});

// дергаем тех кого доавили в гит idAssignees idReviewers
bot.hears(/~https:\/\/git.russpass.dev/, async (ctx) => {
  try {
    const text = ctx.message.text;
    const regexMRId = /merge_requests\/(\d+)/;
    const regexBranchId = /\bRUSSPASS-\d+\b/i;
    const idMR = text.match(regexMRId)[1];

    const MR = await ApiGitLab.getMR(idMR);

    const idAssignees = MR.assignees[0]?.id ?? 0;
    const idReviewers = MR.reviewers[0]?.id ?? 0;
    const users = await findUsersByIdGitlab([idAssignees, idReviewers]);

    const formattedUsers = users
      .map((name) => {
        return name.name;
      })
      .join('');

    if (formattedUsers.length === 0) {
      await ctx.reply(
        `В базе нет id этих пачанов, Assignees - ${MR.assignees[0].name}, Reviewers - ${MR.reviewers[0].name} `,
        {
          disable_web_page_preview: true,
        }
      );
      return;
    }

    const nameBranch = MR.source_branch;
    const taskNumber = nameBranch.match(regexBranchId)[0];

    await ctx.api.deleteMessage(ctx.chat.id, ctx.message.message_id);

    const isError = !idAssignees || !idReviewers;

    const msgSuccessText = (text: string) =>
      `✅  ${text} был добавлен в Git Lab`;
    const msgWarningText = (text: string) =>
      `⚠️  ${text} не был добавлен в Git Lab`;

    const errorMsg = `
      ${
        !idAssignees ? msgWarningText('Assignees') : msgSuccessText('Assignees')
      }\n${
      !idReviewers ? msgWarningText('Reviewers') : msgSuccessText('Reviewers')
    }\n${
      formattedUsers.length ? '' : 'Пользовтель не найдет с таким id Git lab'
    }  
      `;

    const successMsg = `МР от ${MR.author.name} @${ctx.message.from.username}

${ctx.message.text}

Задача:
https://itpm.mos.ru/browse/${taskNumber}

Описание: ${MR.description} 

${formattedUsers}
    `;

    await ctx.reply(isError ? errorMsg : successMsg, {
      disable_web_page_preview: true,
    });
  } catch (err) {
    console.error('❌ Не удалось удалить сообщение:', err);
  }
});

// дергаем по пресету
bot.hears(/!https:\/\/git.russpass.dev/, async (ctx) => {
  try {
    const authorMsg = await findUser(`@${ctx.message.from.username}`);
    const text = ctx.message.text;
    const regexMRId = /merge_requests\/(\d+)/;
    const regexBranchId = /\bRUSSPASS-\d+\b/i;
    const idMR = text.match(regexMRId)[1];

    const MR = await ApiGitLab.getMR(idMR);

    const nameBranch = MR.source_branch;
    const taskNumber = nameBranch.match(regexBranchId)[0];

    await ctx.api.deleteMessage(ctx.chat.id, ctx.message.message_id);

    const successMsg = `МР от ${MR.author.name} @${ctx.message.from.username}

${ctx.message.text}

Задача:
https://itpm.mos.ru/browse/${taskNumber}

Описание: ${MR.description} 

${JSON.parse(authorMsg.preset).join(', ')}
    `;

    await ctx.reply(successMsg, {
      disable_web_page_preview: true,
    });
  } catch (err) {
    console.error('❌ Не удалось удалить сообщение:', err);
  }
});

bot.on('message', async (ctx) => {
  if (!commandStr) return;

  const msg = ctx.message.text;
  const msgNameId = ctx.message.text.split(' ').filter((el) => !!el);

  const matches = msg.match(/@\w+/g);

  switch (commandStr) {
    case listCommand.enable:
      CommandDispatcherInstance.enabelUser(matches, ctx);
      break;
    case listCommand.disabled:
      CommandDispatcherInstance.disabledUser(matches, ctx);
      break;
    case listCommand.set:
      CommandDispatcherInstance.setUser(matches, ctx);
      break;
    case listCommand.delete:
      CommandDispatcherInstance.deleteUser(matches, ctx);
      break;
    case listCommand.setIdGitLab:
      CommandDispatcherInstance.setIdGitLab(
        msgNameId,
        ctx,
        ctx.update.message.text
      );
      break;
    case listCommand.updatePreset:
      CommandDispatcherInstance.updatePreset(
        matches,
        ctx,
        ctx.update.message.text
      );
      break;
  }
  commandStr = '';
});

// Обработка ошибок согласно документации
bot.catch((err) => {
  const ctx = err.ctx;
  console.error(`Error while handling update ${ctx.update.update_id}:`);
  const e = err.error;

  if (e instanceof GrammyError) {
    console.error('Error in request:', e.description);
  } else if (e instanceof HttpError) {
    console.error('Could not contact Telegram:', e);
  } else {
    console.error('Unknown error:', e);
  }
});

// Функция запуска бота
async function startBot() {
  try {
    bot.start();
    console.log('Bot started');
  } catch (error) {
    console.error('Error in startBot:', error);
  }
}

startBot();
