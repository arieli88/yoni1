// Prints the BOARD value for index.html: node scramble-board.js <web app address> <KEY>
const text = process.argv.slice(2).join(' ');
console.log(Buffer.from(Buffer.from(text).map((b, i) => b ^ (i * 31 + 87) & 255)).toString('base64'));
