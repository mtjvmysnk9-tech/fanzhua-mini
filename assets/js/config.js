/* 后端地址按主机名分流，不写死任何第三方域名。
   GitHub Pages 静态镜像：apiBase 留空 = 纯本地，页面不会发出任何网络请求。
   qoder.zone 正式站点：走同源 Function（/functions/v1/app），联网只有两件事——
   ① 打开页面给对方记一次访问（只发 POST，不带任何内容） ② 你自己去用 AI 陪练时转发那几句话。 */
(function () {
  var host = (location.hostname || "").toLowerCase();
  var local = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
  var live = /(^|\.)qoder\.zone$/.test(host) || local;
  window.RUMI_CONFIG = {
    apiBase: live ? "/functions/v1/app" : "",
    timeoutMs: 8000,
    contact: ""
  };
})();
