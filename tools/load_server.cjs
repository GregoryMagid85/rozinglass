/* Loads the editor's server (functions/api/[[path]].js) for the tests, with some of its inner functions exported.
   Its own import is given as data too, so the tests run in plain Node without a build. */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const at = (...p) => join(__dirname, '..', 'functions', ...p);
const asModule = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
module.exports = names => {
  const lib = asModule(readFileSync(at('lib', 'shabbat.js'), 'utf8'));
  const code = readFileSync(at('api', '[[path]].js'), 'utf8').replace("'../lib/shabbat.js'", JSON.stringify(lib));
  return import(asModule(code + '\nexport { ' + names.join(', ') + ' };'));
};
