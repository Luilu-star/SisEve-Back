let dbReady = false;
module.exports = {
  setDbReady: (ready) => { dbReady = Boolean(ready); },
  isDbReady: () => dbReady
};
