'use strict';
// 极简 HTTP 客户端：基于 Node 内置 fetch，无第三方依赖。
// 所有请求 redirect:'manual'，这样 302（页面鉴权跳转）可被断言。

async function http(method, url, { token, cookie, body, headers } = {}) {
  const h = Object.assign({}, headers);
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (cookie) h['Cookie'] = cookie;

  const res = await fetch(url, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });

  const text = await res.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = text; }

  return { status: res.status, headers: res.headers, body: parsed, text };
}

// 绑定 baseUrl 的便捷客户端
function makeClient(baseUrl) {
  return {
    baseUrl,
    raw: (method, p, opt) => http(method, baseUrl + p, opt),
    get: (p, opt) => http('GET', baseUrl + p, opt),
    post: (p, body, opt) => http('POST', baseUrl + p, Object.assign({}, opt, { body })),
    put: (p, body, opt) => http('PUT', baseUrl + p, Object.assign({}, opt, { body })),
    patch: (p, body, opt) => http('PATCH', baseUrl + p, Object.assign({}, opt, { body })),
    del: (p, opt) => http('DELETE', baseUrl + p, opt),
  };
}

module.exports = { http, makeClient };
