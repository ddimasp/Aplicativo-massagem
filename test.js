const http = require('http');
http.get('http://localhost:3000/nomes', res => {
  let data='';
  res.on('data', chunk=>data+=chunk);
  res.on('end',()=>console.log('Response:',data));
}).on('error',e=>console.error('Error',e.message));
