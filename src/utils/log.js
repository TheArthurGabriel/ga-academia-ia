const pino = require('pino');

const transport = process.env.NODE_ENV === 'production'
  ? undefined
  : { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } };

const log = pino({ level: process.env.LOG_LEVEL || 'info' }, transport);

module.exports = { log };
