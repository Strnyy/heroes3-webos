const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

const cli = process.env.WEBOS_CLI_DIR ||
    path.join(process.env.APPDATA, 'npm', 'node_modules', '@webos-tools', 'cli');
const filename = path.join(cli, 'lib', 'install.js');
const original = fs.readFileSync(filename, 'utf8');
const defaultDirectory = "const appId = 'com.ares.defaultName'";
if (!original.includes(defaultDirectory)) throw new Error('Unsupported webOS CLI version.');
const patched = new Module(filename, module);
patched.filename = filename;
patched.paths = Module._nodeModulePaths(path.dirname(filename));
Module._cache[filename] = patched;
patched._compile(original.replace(defaultDirectory, "config.tempDirForIpk = '/tmp/heroes3-ipk';\n            " + defaultDirectory), filename);
require(path.join(cli, 'bin', 'ares-install.js'));
