// The Node launcher is offline too; an unexpected failure must not connect to PG.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Node --require preload is CommonJS.
const net=require('node:net');
net.Socket.prototype.connect=function(){throw Error('Network forbidden in worker fixture');};
