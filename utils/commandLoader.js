/**
 * Command Loader - Separate module to avoid circular dependencies
 */

const fs = require('fs');
const path = require('path');

// index.js normally initializes this global first, but the loader is also used
// independently by tests and tooling.
if (!global.__CORE__) global.__CORE__ = path.join(__dirname, '..');
if (!global.__ROOT__) global.__ROOT__ = global.__CORE__;

// Load all commands
const loadCommands = () => {
  const commands = new Map();
  const commandsPath = path.join(__dirname, '..', 'commands');
  if (!fs.existsSync(commandsPath)) {
    console.log('Commands directory not found');
    return commands;
  }
  const categories = fs.readdirSync(commandsPath);
  categories.forEach(category => {
    const categoryPath = path.join(commandsPath, category);
    if (fs.statSync(categoryPath).isDirectory()) {
      const files = fs.readdirSync(categoryPath).filter(f => f.endsWith('.js'));
      files.forEach(file => {
        try {
          const exported = require(path.join(categoryPath, file));
          const cmds = Array.isArray(exported) ? exported : [exported];
          cmds.forEach(command => {
            if (command && command.name) {
              commands.set(command.name, command);
              if (command.aliases) {
                command.aliases.forEach(alias => {
                  commands.set(alias, command);
                });
              }
            }
          });
        } catch (error) {
          console.error(`Error loading command ${file}:`, error.message);
        }
      });
    }
  });
  return commands;
};
module.exports = {
  loadCommands
};
