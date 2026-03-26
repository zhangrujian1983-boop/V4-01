const generate = require('./generate');
const analyze = require('./analyze');
const diagnose = require('./diagnose');
const exam = require('./exam');

exports.main = async (event, context) => {
  // 解析请求路径
  const path = event.path || event.httpMethod && event.path || '/';
  
  // 构建标准req/res对象
  let body = {};
  try {
    body = typeof event.body === 'string' ? JSON.parse(event.body) : (event.body || {});
  } catch(e) {}

  const req = {
    method: event.httpMethod || 'POST',
    body,
    headers: event.headers || {}
  };

  let responseData = null;
  const res = {
    status: (code) => ({ json: (data) => { responseData = { code, data }; } }),
    json: (data) => { responseData = { code: 200, data }; }
  };

  // 路由分发
  try {
    if (path.includes('/generate')) {
      await generate.default(req, res);
    } else if (path.includes('/analyze')) {
      await analyze.default(req, res);
    } else if (path.includes('/diagnose')) {
      await diagnose.default(req, res);
    } else if (path.includes('/exam')) {
      await exam.default(req, res);
    } else {
      responseData = { code: 404, data: { error: 'Not found' } };
    }
  } catch(e) {
    responseData = { code: 500, data: { error: e.message } };
  }

  return {
    statusCode: responseData?.code || 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    },
    body: JSON.stringify(responseData?.data || {})
  };
};
