const { User } = require('./db/db');
const { findUsersBd, findUser } = require('./db/helpers');
const { getAuthorMsg } = require('./helpers/helpers');

const TEXT_MSG_1 = 'Эти(-от) пользователи(-ль)';

class CommandDispatcher {
  async enabelUser(msgUserNames, ctx) {
    if (!msgUserNames) {
      this.showErrorMsg('Отправьте теги кого хотите активировать.', ctx);
      return;
    }

    const { notFindUsersDb, findUsersDb } = await findUsersBd(msgUserNames);

    const alreadyActivated = findUsersDb
      .filter((el) => el.isActive)
      .map((el) => el.name);

    const needToActivate = findUsersDb
      .map((el) => {
        if (!alreadyActivated.includes(el.name)) return el;
      })
      .filter((el) => el !== undefined);

    if (!!needToActivate.length) {
      needToActivate.forEach((name) => {
        User.update(
          name.id,
          { name: name.name, isActive: 1, idGitLab: name.idGitLab },
          (err, result) => {
            if (err) console.error(err);
          }
        );
      });
    }

    await this.messageBot({
      messageId: ctx.msg.message_id,
      success: needToActivate.map((el) => el.name),
      warning: alreadyActivated,
      failure: notFindUsersDb,
      textSuccess: `${TEXT_MSG_1} стали  активными`,
      textWarning: `${TEXT_MSG_1} уже активны`,
      textFailure: `${TEXT_MSG_1} не существуют в базе`,
      ctx: ctx,
    });
  }

  async disabledUser(msgUserNames, ctx) {
    if (!msgUserNames) {
      this.showErrorMsg('Отправьте теги кого хотите деактивировать.', ctx);
      return;
    }
    const { notFindUsersDb, findUsersDb } = await findUsersBd(msgUserNames);

    const alreadyActivated = findUsersDb
      .filter((el) => !el.isActive)
      .map((el) => el.name);

    const disabledUsers = findUsersDb
      .filter((el) => el.isActive)
      .map((el) => el.name);

    const needsToDeactivated = findUsersDb
      .map((el) => {
        if (disabledUsers.includes(el.name)) return el;
      })
      .filter((el) => el !== undefined);

    if (!!needsToDeactivated.length) {
      needsToDeactivated.forEach((name) => {
        User.update(
          name.id,
          { name: name.name, isActive: 0, idGitLab: name.idGitLab },
          (err, result) => {
            if (err) console.error(err);
          }
        );
      });
    }

    await this.messageBot({
      messageId: ctx.msg.message_id,
      success: needsToDeactivated.map((el) => el.name),
      warning: alreadyActivated,
      failure: notFindUsersDb,
      textSuccess: `${TEXT_MSG_1} стали  неактивными`,
      textWarning: `${TEXT_MSG_1} уже неактивны`,
      textFailure: `${TEXT_MSG_1} не существуют в базе`,
      ctx: ctx,
    });
  }

  async setUser(msgUserNames, ctx) {
    if (!msgUserNames) {
      this.showErrorMsg('Отправьте теги кого хотите добавить в базу.', ctx);
      return;
    }
    const { notFindUsersDb, namesBd } = await findUsersBd(msgUserNames);

    notFindUsersDb.forEach((name) => {
      User.create({ name, idGitLab: 0 }, (err, res) => {
        if (err) return;
      });
    });

    // todo тут написать проврку на пустой масив  newNames и namesBd
    await this.messageBot({
      messageId: ctx.msg.message_id,
      success: notFindUsersDb,
      warning: [],
      failure: namesBd,
      textSuccess: `${TEXT_MSG_1} были добавлены в базу`,
      textFailure: `${TEXT_MSG_1} уже существуют в базе`,
      ctx: ctx,
    });
  }

  async deleteUser(msgUserNames, ctx) {
    if (!msgUserNames) {
      this.showErrorMsg('Отправьте теги кого хотите удалить с базы.', ctx);
      return;
    }
    const { notFindUsersDb, findUsersDb, namesBd } = await findUsersBd(
      msgUserNames
    );

    if (!!findUsersDb.length) {
      findUsersDb.forEach((user) => {
        User.delete(user.id, (err, res) => {
          if (err) console.error('Delete bd', err);
        });
      });
    }

    // todo тут написать проврку на пустой масив  newNames и namesBd
    await this.messageBot({
      messageId: ctx.msg.message_id,
      success: namesBd,
      warning: [],
      failure: notFindUsersDb,
      textSuccess: `${TEXT_MSG_1} удалены из базы`,
      textFailure: `${TEXT_MSG_1} не существуют в базе`,
      ctx: ctx,
    });
  }

  async setIdGitLab(msgNameId, ctx) {
    const [name, id] = msgNameId;
    const user = await findUser(name);

    if (!!user) {
      User.updateGitLabId(user.id, id, (err, result) => {
        if (err) console.error(err);
      });
    }
    // todo придумать что-то с тектотом"
    await this.messageBot({
      messageId: ctx.msg.message_id,
      success: user ? [name] : [],
      warning: [],
      failure: !user ? [`${name}`] : [],
      textSuccess: `Этому пользователю был добавлен id Git lab: ${id} тег`,
      textFailure: `${TEXT_MSG_1} не существуют в базе`,
      ctx: ctx,
    });
  }

  async updatePreset(msgUserNames, ctx) {
    const authorMsg = await findUser(`@${ctx.message.from.username}`);

    const { notFindUsersDb, findUsersDb, namesBd } = await findUsersBd(
      msgUserNames
    );

    if (!!namesBd.length) {
      User.updatePreset(
        authorMsg.id,
        JSON.stringify(namesBd),
        (err, result) => {
          if (err) console.error(err);
        }
      );
    }

    await this.messageBot({
      messageId: ctx.msg.message_id,
      success: namesBd,
      warning: notFindUsersDb,
      failure: [' '],
      textSuccess: `Вы обновили свой пресет`,
      textWarning: `${TEXT_MSG_1} не существуют в базе`,
      textFailure: 'Отправьте теги кого хотите добавить в пресет',
      ctx: ctx,
    });
  }

  async showErrorMsg(msgError, ctx) {
    await ctx.reply(`❌ ${msgError}`, {
      reply_parameters: { message_id: ctx.msg.message_id },
    });
  }

  // todo перписать
  async messageBot({
    messageId,
    success,
    warning,
    failure,
    ctx,
    textSuccess = '',
    textFailure = '',
    textWarning = '',
  }) {
    const isWarning = !!warning.length;
    const isSuccess = !!success.length;
    const isFailure = !!failure.length;

    const messageSuccessNameDb = isSuccess
      ? `✅ ${textSuccess}: ${success}`
      : '';

    const messageWarningNameDb = isWarning
      ? `⚠️ ${textWarning}: ${warning}`
      : '';

    const messageFailureNameDb = isFailure
      ? `❌ ${textFailure}: ${failure}`
      : '';

    await ctx.reply(
      `${messageSuccessNameDb}\n\n${messageWarningNameDb}\n\n${messageFailureNameDb}`,
      {
        reply_parameters: { message_id: messageId },
      }
    );
  }
}

module.exports.CommandDispatcher = CommandDispatcher;
