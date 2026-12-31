yml = require('yaml-env-defaults');
FS = require("fs")
path= require("path")
// Read one yaml file synchronysly
const config = yml.readYamlEnvSync(path.resolve(__dirname, '../config/web_config.yml'));

// the e2e tests have a config of their own
const directory = path.resolve(__dirname, '..', process.env.DBINVENTORY_CONFIG_DIR || 'public/config')
FS.mkdirSync(directory, { recursive: true })
FS.writeFileSync(path.join(directory, 'config.json'), JSON.stringify(config, null,1))
