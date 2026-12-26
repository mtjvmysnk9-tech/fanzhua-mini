-- 反刍打断 · 访问计数表（app.visits）
-- 一行 = 一次页面打开：随机行号 + 北京日期 + 服务器时间。
-- 没有设备代号、没有 IP、没有文字、没有分数；不读请求体，所以别的什么都进不来。
-- 只使用迁移 API 支持的子集：CREATE TABLE app.<t> / 普通 CREATE INDEX。
-- 访问权全部由 Function 持有（迁移计划 accessPolicies 为空数组），匿名与登录角色都拿不到表权限。

CREATE TABLE app.visits (
  id uuid PRIMARY KEY,
  day text NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE INDEX visits_day_idx ON app.visits (day);
CREATE INDEX visits_created_at_idx ON app.visits (created_at);
