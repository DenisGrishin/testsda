const sqlite3 = require('sqlite3').verbose();
const dbName = 'late.sqlite';
const db = new sqlite3.Database(dbName);

db.serialize(() => {
  const sql = ` 
CREATE TABLE IF NOT EXISTS users
	(
  id integer primary key,
  name TEXT,
  isActive INTEGER DEFAULT 0 CHECK (isActive IN (0, 1)),
  idGitLab INTEGER,
  preset TEXT DEFAULT '[]'
  )`;

  db.run(sql);
});

class User {
  static all(cb) {
    db.all('SELECT * FROM users', cb);
  }

  static find(name, cb) {
    db.get('SELECT * FROM users WHERE name = ?', [name], cb);
  }

  static findByIdGitLabs(idGitLabs, cb) {
    const placeholders = idGitLabs.map(() => '?').join(',');
    const sql = `SELECT * FROM users WHERE idGitLab IN (${placeholders})`;

    db.all(sql, idGitLabs, cb);
  }
  static create(data, cb) {
    const sql = 'INSERT INTO users(name, idGitLab) VALUES (?, ?)';
    db.run(sql, [data.name, data.idGitLab], cb);
  }

  static update(id, data, cb) {
    if (!id) return cb(new Error('Please provide an id'));

    const sql = `
      UPDATE users
      SET name = ?, isActive = ?
      WHERE id = ? AND idGitLab = ?
    `;

    // Если isActive не передан, подставим null (или можешь сделать дефолт через 0)
    const values = [
      data.name,
      data.isActive ?? null,
      id,
      data.idGitLab ?? null,
    ];

    db.run(sql, values, function (err) {
      if (err) return cb(err);
      cb(null, { updated: this.changes });
    });
  }
  static updateGitLabId(id, newIdGitLab, cb) {
    const sql = `
    UPDATE users
    SET idGitLab = ?
    WHERE id = ?
  `;

    db.run(sql, [newIdGitLab, id], function (err) {
      if (err) return cb(err);
      cb(null, { updated: this.changes });
    });
  }
  static updatePreset(id, preset, cb) {
    const sql = `
    UPDATE users
    SET preset = ?
    WHERE id = ?
  `;

    db.run(sql, [preset, id], function (err) {
      if (err) return cb(err);
      cb(null, { updated: this.changes });
    });
  }

  static delete(id, cb) {
    if (!id) return cb(new Error('Please provide an id'));
    db.run('DELETE FROM users WHERE id = ?', id, cb);
  }
}

module.exports = db;
module.exports.User = User;
