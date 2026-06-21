const sqlite3 = require('sqlite3').verbose();

function createDatabase(dbFile) {
    return new sqlite3.Database(dbFile, (err) => {
        if (err) {
            console.error('无法打开数据库: ', err.message);
        } else {
            console.log('成功连接到 SQLite 数据库。');
        }
    });
}

function dbAllAsync(db, sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows || []);
        });
    });
}

function dbRunAsync(db, sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve(this);
        });
    });
}

module.exports = {
    createDatabase,
    dbAllAsync,
    dbRunAsync
};
